import { hilog } from '@kit.PerformanceAnalysisKit';
import { isComplexGenerationRequest } from '../common/shared/ai/complexRequest';
import { isCoursewareRequest } from '../common/shared/ai/coursewareIntent';
import { CodeParser } from '../common/shared/ai/codeParser';
import {
  buildBuilderPrompt,
  buildContinuationBuilderPrompt,
  buildDesignerCssPatchPrompt,
  buildDesignerPrompt,
  buildPlannerPrompt,
  buildScriptBuilderPrompt,
  summarizeCssForBuilder
} from '../common/shared/generation/agentPrompts';
import {
  collectPrototypeQualityIssues,
  evaluatePerPageCssCoverage,
  findFileContent,
  findSharedStylesheetContent,
  PrototypeQualityIssue
} from '../common/shared/generation/assetQuality';
import { mergeParsedFiles, normalizeSharedAssetPaths } from '../common/shared/generation/generationMerge';
import {
  buildManifestFromFiles,
  collectMissingManifestPages,
  extractRequestedPageCount,
  PageManifest,
  PageManifestEntry,
  parsePageManifestXml,
  savePageManifest
} from '../common/shared/generation/pageManifest';
import { AIConfig } from '../model/AIConfigTypes';
import { ChatMessage, ParsedFileEntry, StepStatus } from '../model/ChatTypes';
import { AIService } from './AIService';
import { ContextMemoryService } from './ContextMemoryService';

const TAG: string = 'GenerationOrchestrator';
const DOMAIN: number = 0x0000;
const BUILDER_BATCH_SIZE: number = 2;
const BUILDER_WAVE_PARALLEL: number = 2;
const MAX_CONTINUATION_ROUNDS: number = 2;

export type OrchestratorPhase = 'plan' | 'style' | 'pages' | 'script' | 'review' | 'assemble';

export class OrchestratorStepEvent {
  phase: OrchestratorPhase = 'plan';
  detail: string = '';
  status: StepStatus = 'running';
  pageDone: number = 0;
  pageTotal: number = 0;
  currentPaths: string[] = [];
  completedPaths: string[] = [];
}

export interface OrchestratorStepCallbacks {
  onStep: (event: OrchestratorStepEvent) => void;
}

export class OrchestratorRunResult {
  files: ParsedFileEntry[] = [];
  manifest: PageManifest = new PageManifest();
}

/** 是否走多智能体编排管线 */
export function shouldUseOrchestrator(userMessage: string): boolean {
  if (isCoursewareRequest(userMessage)) {
    return true;
  }
  if (isComplexGenerationRequest(userMessage)) {
    return true;
  }
  if (extractRequestedPageCount(userMessage) >= 3) {
    return true;
  }
  return false;
}

export class GenerationOrchestratorService {
  static async run(
    projectRoot: string,
    projectName: string,
    userMessage: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    config: AIConfig,
    apiKey: string,
    callbacks: OrchestratorStepCallbacks
  ): Promise<OrchestratorRunResult> {
    const result = new OrchestratorRunResult();
    const expectedPageCount = extractRequestedPageCount(userMessage);

    GenerationOrchestratorService.emitStep(
      callbacks, 'plan', '分析需求并拆分页面清单…', 'running'
    );
    let manifest = await GenerationOrchestratorService.runPlanner(
      projectRoot, projectName, currentPage, contextMessages, userMessage, expectedPageCount, config, apiKey
    );
    if (manifest.pages.length === 0) {
      manifest = GenerationOrchestratorService.buildFallbackManifest(userMessage, expectedPageCount);
    }
    manifest.expectedPageCount = expectedPageCount > 0 ? expectedPageCount : manifest.pages.length;
    GenerationOrchestratorService.emitStep(
      callbacks, 'plan', `已规划 ${manifest.pages.length} 个页面`, 'completed'
    );

    GenerationOrchestratorService.emitStep(
      callbacks, 'style', '生成全局 styles.css…', 'running'
    );
    let accumulated: ParsedFileEntry[] = [];
    const designerFiles = await GenerationOrchestratorService.runDesigner(
      projectRoot, projectName, currentPage, contextMessages, userMessage, manifest, config, apiKey
    );
    accumulated = mergeParsedFiles(accumulated, designerFiles);
    GenerationOrchestratorService.emitStep(
      callbacks, 'style', 'styles.css 已生成', 'completed'
    );

    const cssSummary = summarizeCssForBuilder(findSharedStylesheetContent(accumulated));
    const pageTotal = manifest.pages.length;
    let batchIndex = 0;
    let pagesDone = 0;
    const completedPagePaths: string[] = [];

    while (batchIndex < manifest.pages.length) {
      const waveBatches: PageManifestEntry[][] = [];
      for (let w = 0; w < BUILDER_WAVE_PARALLEL && batchIndex < manifest.pages.length; w++) {
        const batch: PageManifestEntry[] = [];
        for (let j = 0; j < BUILDER_BATCH_SIZE && batchIndex < manifest.pages.length; j++) {
          batch.push(manifest.pages[batchIndex]);
          batchIndex++;
        }
        if (batch.length > 0) {
          waveBatches.push(batch);
        }
      }

      const wavePaths: string[] = [];
      for (let w = 0; w < waveBatches.length; w++) {
        const batchPaths = GenerationOrchestratorService.formatBatchPaths(waveBatches[w]);
        const parts = batchPaths.split('、');
        for (let p = 0; p < parts.length; p++) {
          if (parts[p].length > 0) {
            wavePaths.push(parts[p]);
          }
        }
      }

      GenerationOrchestratorService.emitPagesStep(
        callbacks, 'running', pagesDone, pageTotal, wavePaths, completedPagePaths, ''
      );

      const existingPaths: string[] = [];
      for (let i = 0; i < accumulated.length; i++) {
        if (/\.html$/i.test(accumulated[i].relativePath)) {
          existingPaths.push(accumulated[i].relativePath);
        }
      }

      const waveResults = await GenerationOrchestratorService.runBuilderWave(
        projectRoot, projectName, currentPage, contextMessages, userMessage, manifest,
        waveBatches, cssSummary, existingPaths, config, apiKey
      );
      for (let w = 0; w < waveResults.length; w++) {
        accumulated = mergeParsedFiles(accumulated, waveResults[w]);
        for (let b = 0; b < waveBatches[w].length; b++) {
          const path = waveBatches[w][b].relativePath;
          if (completedPagePaths.indexOf(path) < 0) {
            completedPagePaths.push(path);
          }
          pagesDone++;
        }
      }

      const pagesStatus: StepStatus = pagesDone >= pageTotal ? 'completed' : 'running';
      GenerationOrchestratorService.emitPagesStep(
        callbacks, pagesStatus, pagesDone, pageTotal, [], completedPagePaths, ''
      );
    }

    if (pageTotal === 0) {
      GenerationOrchestratorService.emitPagesStep(
        callbacks, 'completed', 0, 0, [], [], '无 HTML 页面'
      );
    }

    if (findFileContent(accumulated, 'script.js').trim().length === 0) {
      GenerationOrchestratorService.emitStep(callbacks, 'script', '生成 script.js…', 'running');
      const htmlPaths: string[] = [];
      for (let i = 0; i < manifest.pages.length; i++) {
        htmlPaths.push(manifest.pages[i].relativePath);
      }
      const scriptFiles = await GenerationOrchestratorService.runScriptBuilder(
        projectRoot, projectName, currentPage, contextMessages, userMessage, manifest, htmlPaths, config, apiKey
      );
      accumulated = mergeParsedFiles(accumulated, scriptFiles);
      GenerationOrchestratorService.emitStep(callbacks, 'script', 'script.js 已生成', 'completed');
    }

    GenerationOrchestratorService.emitStep(
      callbacks, 'review', '检查页数与逐页样式…', 'running'
    );
    let continuationRound = 0;
    while (continuationRound < MAX_CONTINUATION_ROUNDS) {
      const missing = collectMissingManifestPages(manifest, accumulated);
      const css = findSharedStylesheetContent(accumulated);
      const pageCssIssues = evaluatePerPageCssCoverage(accumulated, css);
      if (missing.length === 0 && pageCssIssues.length === 0) {
        break;
      }

      const reviewDetailLines: string[] = [];
      if (missing.length > 0) {
        reviewDetailLines.push(`补全缺失页面：${missing.join('、')}`);
      }
      if (pageCssIssues.length > 0) {
        reviewDetailLines.push('补全 styles.css 覆盖…');
      }
      GenerationOrchestratorService.emitStep(
        callbacks, 'review', reviewDetailLines.join('\n'), 'running'
      );

      const patchResults = await GenerationOrchestratorService.runReviewPatches(
        projectRoot, projectName, currentPage, contextMessages, userMessage, manifest,
        missing, pageCssIssues, css, config, apiKey
      );
      for (let i = 0; i < patchResults.length; i++) {
        accumulated = mergeParsedFiles(accumulated, patchResults[i]);
      }
      continuationRound++;
    }

    const issues = collectPrototypeQualityIssues(
      accumulated,
      userMessage,
      manifest.expectedPageCount,
      manifest.pages.length
    );
    const issueSummary = issues.length > 0 ?
      GenerationOrchestratorService.formatIssueMessages(issues) : '页数与样式检查通过';
    GenerationOrchestratorService.emitStep(callbacks, 'review', issueSummary, 'completed');

    GenerationOrchestratorService.emitStep(callbacks, 'assemble', '合并文件并写入清单…', 'running');
    accumulated = normalizeSharedAssetPaths(accumulated);
    result.manifest = buildManifestFromFiles(accumulated, manifest.expectedPageCount);
    if (manifest.pages.length > 0) {
      result.manifest = manifest;
    }
    await savePageManifest(projectRoot, result.manifest);
    result.files = accumulated;
    GenerationOrchestratorService.emitStep(
      callbacks, 'assemble', `共 ${result.files.length} 个文件`, 'completed'
    );
    hilog.info(DOMAIN, TAG, 'orchestrator done files=%{public}d pages=%{public}d',
      result.files.length, result.manifest.pages.length);
    return result;
  }

  private static emitStep(
    callbacks: OrchestratorStepCallbacks,
    phase: OrchestratorPhase,
    detail: string,
    status: StepStatus
  ): void {
    const event = new OrchestratorStepEvent();
    event.phase = phase;
    event.detail = detail;
    event.status = status;
    callbacks.onStep(event);
  }

  private static emitPagesStep(
    callbacks: OrchestratorStepCallbacks,
    status: StepStatus,
    pageDone: number,
    pageTotal: number,
    currentPaths: string[],
    completedPaths: string[],
    detail: string
  ): void {
    const event = new OrchestratorStepEvent();
    event.phase = 'pages';
    event.detail = detail;
    event.status = status;
    event.pageDone = pageDone;
    event.pageTotal = pageTotal;
    event.currentPaths = currentPaths.slice();
    event.completedPaths = completedPaths.slice();
    callbacks.onStep(event);
  }

  private static async runBuilderWave(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    manifest: PageManifest,
    waveBatches: PageManifestEntry[][],
    cssSummary: string,
    existingPaths: string[],
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[][]> {
    const results: ParsedFileEntry[][] = [];
    if (waveBatches.length === 0) {
      return results;
    }
    if (waveBatches.length === 1) {
      const files = await GenerationOrchestratorService.runBuilderWithRetry(
        projectRoot, projectName, currentPage, contextMessages, userMessage, manifest,
        waveBatches[0], cssSummary, existingPaths, config, apiKey
      );
      results.push(files);
      return results;
    }
    const first = GenerationOrchestratorService.runBuilderWithRetry(
      projectRoot, projectName, currentPage, contextMessages, userMessage, manifest,
      waveBatches[0], cssSummary, existingPaths, config, apiKey
    );
    const second = GenerationOrchestratorService.runBuilderWithRetry(
      projectRoot, projectName, currentPage, contextMessages, userMessage, manifest,
      waveBatches[1], cssSummary, existingPaths, config, apiKey
    );
    const r0 = await first;
    const r1 = await second;
    results.push(r0);
    results.push(r1);
    return results;
  }

  private static async runBuilderWithRetry(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    manifest: PageManifest,
    batch: PageManifestEntry[],
    cssSummary: string,
    existingPaths: string[],
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[]> {
    let files = await GenerationOrchestratorService.runBuilder(
      projectRoot, projectName, currentPage, contextMessages, userMessage, manifest,
      batch, cssSummary, existingPaths, config, apiKey
    );
    if (files.length === 0) {
      hilog.warn(DOMAIN, TAG, 'builder batch empty, retry once paths=%{public}s',
        GenerationOrchestratorService.formatBatchPaths(batch));
      files = await GenerationOrchestratorService.runBuilder(
        projectRoot, projectName, currentPage, contextMessages, userMessage, manifest,
        batch, cssSummary, existingPaths, config, apiKey
      );
    }
    return files;
  }

  private static async runReviewPatches(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    manifest: PageManifest,
    missing: string[],
    pageCssIssues: PrototypeQualityIssue[],
    css: string,
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[][]> {
    const results: ParsedFileEntry[][] = [];
    const needContinuation = missing.length > 0;
    const needCssPatch = pageCssIssues.length > 0;
    if (!needContinuation && !needCssPatch) {
      return results;
    }
    if (needContinuation && needCssPatch) {
      const missingLines: string[] = [];
      for (let i = 0; i < pageCssIssues.length; i++) {
        missingLines.push(pageCssIssues[i].message);
      }
      const continuation = GenerationOrchestratorService.runContinuationBuilder(
        projectRoot, projectName, currentPage, contextMessages, userMessage, manifest, missing,
        summarizeCssForBuilder(css), config, apiKey
      );
      const cssPatch = GenerationOrchestratorService.runDesignerCssPatch(
        projectRoot, projectName, currentPage, contextMessages, userMessage, missingLines, css, config, apiKey
      );
      const r0 = await continuation;
      const r1 = await cssPatch;
      results.push(r0);
      results.push(r1);
      return results;
    }
    if (needContinuation) {
      const patchFiles = await GenerationOrchestratorService.runContinuationBuilder(
        projectRoot, projectName, currentPage, contextMessages, userMessage, manifest, missing,
        summarizeCssForBuilder(css), config, apiKey
      );
      results.push(patchFiles);
      return results;
    }
    const missingLines: string[] = [];
    for (let i = 0; i < pageCssIssues.length; i++) {
      missingLines.push(pageCssIssues[i].message);
    }
    const patchCss = await GenerationOrchestratorService.runDesignerCssPatch(
      projectRoot, projectName, currentPage, contextMessages, userMessage, missingLines, css, config, apiKey
    );
    results.push(patchCss);
    return results;
  }

  private static formatBatchPaths(batch: PageManifestEntry[]): string {
    const parts: string[] = [];
    for (let i = 0; i < batch.length; i++) {
      parts.push(batch[i].relativePath);
    }
    return parts.join('、');
  }

  private static formatIssueMessages(issues: PrototypeQualityIssue[]): string {
    const lines: string[] = [];
    for (let i = 0; i < issues.length; i++) {
      lines.push(issues[i].message);
    }
    return lines.join('\n');
  }

  private static async runPlanner(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    expectedPageCount: number,
    config: AIConfig,
    apiKey: string
  ): Promise<PageManifest> {
    const prompt = buildPlannerPrompt(userMessage, expectedPageCount);
    const llmMessages = await ContextMemoryService.buildMessages(
      projectRoot, projectName, currentPage, contextMessages, prompt
    );
    const response = await AIService.completeChat(config, apiKey, llmMessages);
    return parsePageManifestXml(response.fullText);
  }

  private static async runDesigner(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    manifest: PageManifest,
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[]> {
    const prompt = buildDesignerPrompt(userMessage, manifest);
    return GenerationOrchestratorService.completeAndParse(
      projectRoot, projectName, currentPage, contextMessages, prompt, config, apiKey
    );
  }

  private static async runBuilder(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    manifest: PageManifest,
    batch: PageManifestEntry[],
    cssSummary: string,
    existingPaths: string[],
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[]> {
    const prompt = buildBuilderPrompt(userMessage, manifest, batch, cssSummary, existingPaths);
    return GenerationOrchestratorService.completeAndParse(
      projectRoot, projectName, currentPage, contextMessages, prompt, config, apiKey
    );
  }

  private static async runScriptBuilder(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    manifest: PageManifest,
    htmlPaths: string[],
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[]> {
    const prompt = buildScriptBuilderPrompt(userMessage, manifest, htmlPaths);
    return GenerationOrchestratorService.completeAndParse(
      projectRoot, projectName, currentPage, contextMessages, prompt, config, apiKey
    );
  }

  private static async runContinuationBuilder(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    manifest: PageManifest,
    missingPaths: string[],
    cssSummary: string,
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[]> {
    const prompt = buildContinuationBuilderPrompt(userMessage, manifest, missingPaths, cssSummary);
    return GenerationOrchestratorService.completeAndParse(
      projectRoot, projectName, currentPage, contextMessages, prompt, config, apiKey
    );
  }

  private static async runDesignerCssPatch(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    userMessage: string,
    missingByPage: string[],
    currentCss: string,
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[]> {
    const prompt = buildDesignerCssPatchPrompt(userMessage, missingByPage, currentCss);
    return GenerationOrchestratorService.completeAndParse(
      projectRoot, projectName, currentPage, contextMessages, prompt, config, apiKey
    );
  }

  private static async completeAndParse(
    projectRoot: string,
    projectName: string,
    currentPage: string,
    contextMessages: ChatMessage[],
    prompt: string,
    config: AIConfig,
    apiKey: string
  ): Promise<ParsedFileEntry[]> {
    const llmMessages = await ContextMemoryService.buildMessages(
      projectRoot, projectName, currentPage, contextMessages, prompt
    );
    const response = await AIService.completeChat(config, apiKey, llmMessages);
    const parsed = CodeParser.parseWithFallback(response.fullText, '');
    if (response.truncated && parsed.files.length === 0) {
      hilog.warn(DOMAIN, TAG, 'completeChat truncated with no parseable files');
    }
    return parsed.files;
  }

  private static buildFallbackManifest(userMessage: string, expectedPageCount: number): PageManifest {
    const manifest = new PageManifest();
    const count = expectedPageCount >= 3 ? expectedPageCount :
      (isCoursewareRequest(userMessage) ? 5 : 3);
    manifest.expectedPageCount = count;
    manifest.pages.push(new PageManifestEntry(1, 'index.html', '首页'));
    if (isCoursewareRequest(userMessage)) {
      manifest.pages.push(new PageManifestEntry(2, 'outline.html', '目录'));
      for (let i = 3; i <= count; i++) {
        const num = i < 10 ? `0${i}` : `${i}`;
        manifest.pages.push(new PageManifestEntry(i, `slide-${num}.html`, `第${i}页`));
      }
    } else {
      for (let i = 2; i <= count; i++) {
        manifest.pages.push(new PageManifestEntry(i, `page-${i}.html`, `页面${i}`));
      }
    }
    return manifest;
  }
}
