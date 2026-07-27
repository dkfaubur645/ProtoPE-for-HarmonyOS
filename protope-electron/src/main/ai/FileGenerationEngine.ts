import path from 'path'
import { fileService } from '../services/FileService'
import { parseGeneratedFilesWithMeta } from '@shared/ai/codeParser'
import { validateGeneratedPath, resolveUniquePath } from '@shared/ai/pathSecurity'
import { ensureModalIds } from '@shared/ai/ensureModalIds'
import type {
  ApplyGenerationPayload,
  ApplyGenerationResult,
  ConflictStrategy,
  GeneratedFile
} from '@shared/types/ai'

export class FileGenerationEngine {
  /** Parse AI output and apply files to project */
  async applyFromAIOutput(
    projectRoot: string,
    aiOutput: string,
    conflictStrategy: ConflictStrategy = 'overwrite'
  ): Promise<ApplyGenerationResult & { parseErrors: string[]; recovered: boolean }> {
    const parsed = parseGeneratedFilesWithMeta(aiOutput)

    if (parsed.files.length === 0) {
      return {
        written: [],
        skipped: [],
        errors: parsed.errors.map((e) => ({ path: '', error: e })),
        parseErrors: parsed.errors,
        recovered: parsed.recovered
      }
    }

    const result = await this.applyFiles({
      projectRoot,
      files: parsed.files,
      conflictStrategy
    })

    return { ...result, parseErrors: parsed.errors, recovered: parsed.recovered }
  }

  /** Apply validated files with security checks and conflict handling */
  async applyFiles(payload: ApplyGenerationPayload): Promise<ApplyGenerationResult> {
    const { projectRoot, files, conflictStrategy = 'overwrite' } = payload
    const written: string[] = []
    const skipped: Array<{ path: string; reason: string }> = []
    const errors: Array<{ path: string; error: string }> = []
    const existingOnDisk = new Set<string>()

    for (const file of files) {
      const validation = validateGeneratedPath(projectRoot, file.path)
      if (!validation.ok || !validation.fullPath) {
        errors.push({ path: file.path, error: validation.error ?? 'Invalid path' })
        continue
      }

      let targetPath = validation.fullPath

      const exists = await fileService.exists(targetPath)
      if (exists) {
        existingOnDisk.add(targetPath)

        if (conflictStrategy === 'skip') {
          skipped.push({ path: file.path, reason: 'File already exists' })
          continue
        }

        if (conflictStrategy === 'rename') {
          targetPath = resolveUniquePath(targetPath, existingOnDisk)
          existingOnDisk.add(targetPath)
        }
      }

      try {
        const finalContent = /\.html?$/i.test(file.path)
          ? ensureModalIds(file.content)
          : file.content
        await fileService.writeFile(targetPath, finalContent)
        written.push(targetPath)
      } catch (err) {
        errors.push({ path: file.path, error: String(err) })
      }
    }

    const openedHtml = this.findPrimaryHtml(written, files, projectRoot)

    return { written, skipped, errors, openedHtml }
  }

  private findPrimaryHtml(
    written: string[],
    files: GeneratedFile[],
    projectRoot: string
  ): string | undefined {
    const htmlWritten = written.filter((p) => p.endsWith('.html'))
    if (htmlWritten.length === 0) return written[0]

    const indexHtml = htmlWritten.find((p) => path.basename(p) === 'index.html')
    if (indexHtml) return indexHtml

    const firstInBatch = files.find((f) => f.path.endsWith('.html'))
    if (firstInBatch) {
      const validation = validateGeneratedPath(projectRoot, firstInBatch.path)
      if (validation.fullPath && written.includes(validation.fullPath)) {
        return validation.fullPath
      }
    }

    return htmlWritten[0]
  }
}

export const fileGenerationEngine = new FileGenerationEngine()
