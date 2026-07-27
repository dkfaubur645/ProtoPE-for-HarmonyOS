import { http } from '@kit.NetworkKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { sanitizeSearchSnippet } from '../common/shared/webSearch/sanitizeWebSearchArtifacts';
import { WebSearchRequest, WebSearchResult } from '../model/WebSearchTypes';

const TAG: string = 'WebSearchService';
const DOMAIN: number = 0x0000;
const BOCHA_SEARCH_URL: string = 'https://api.bochaai.com/v1/web-search';
const METASO_SEARCH_URL: string = 'https://metaso.cn/api/v1/search';
const REQUEST_TIMEOUT_MS: number = 8000;

class BochaRequestRecord {
  query: string = '';
  count: number = 5;
  summary: boolean = true;
  freshness: string = 'noLimit';
}

class MetasoRequestRecord {
  q: string = '';
  scope: string = 'webpage';
  size: number = 5;
  page: number = 1;
  includeSummary: boolean = true;
  includeRawContent: boolean = false;
  conciseSnippet: boolean = false;
}

/** 联网搜索（博查 / 秘塔），对齐 spec §15 */
export class WebSearchService {
  static async search(request: WebSearchRequest): Promise<WebSearchResult[]> {
    if (request.provider === 'metaso') {
      return await WebSearchService.searchMetaso(request);
    }
    return await WebSearchService.searchBocha(request);
  }

  private static clampCount(count: number): number {
    if (count < 1) {
      return 1;
    }
    if (count > 10) {
      return 10;
    }
    return count;
  }

  private static parseJsonObject(raw: string): ESObject {
    return JSON.parse(raw) as ESObject;
  }

  private static parseJsonArray(raw: string): ESObject[] {
    return JSON.parse(raw) as ESObject[];
  }

  private static async searchBocha(request: WebSearchRequest): Promise<WebSearchResult[]> {
    const apiKey = request.apiKey.trim();
    if (apiKey.length === 0) {
      throw new Error('请填写博查 API Key');
    }
    const count = WebSearchService.clampCount(request.count);
    const body = new BochaRequestRecord();
    body.query = request.query.trim();
    body.count = count;

    const client = http.createHttp();
    try {
      const response = await client.request(BOCHA_SEARCH_URL, {
        method: http.RequestMethod.POST,
        header: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        extraData: JSON.stringify(body),
        connectTimeout: REQUEST_TIMEOUT_MS,
        readTimeout: REQUEST_TIMEOUT_MS,
        expectDataType: http.HttpDataType.STRING
      });
      if (response.responseCode === 401 || response.responseCode === 403) {
        throw new Error('博查 API Key 无效或无权访问');
      }
      if (response.responseCode < 200 || response.responseCode >= 300) {
        throw new Error(`博查搜索失败（HTTP ${response.responseCode}）`);
      }
      const rawResult = response.result as string;
      const payload: ESObject = WebSearchService.parseJsonObject(rawResult);
      let pagesObj: ESObject | null = null;
      const dataValue: Object | undefined = payload['data'] as Object | undefined;
      if (dataValue !== undefined && dataValue !== null) {
        const dataObj: ESObject = dataValue as ESObject;
        pagesObj = dataObj['webPages'] as ESObject;
      }
      if (pagesObj === null || pagesObj === undefined) {
        pagesObj = payload['webPages'] as ESObject;
      }
      return WebSearchService.parseBochaPages(pagesObj, count);
    } catch (error) {
      if (error instanceof Error && error.message.length > 0) {
        throw error;
      }
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'searchBocha failed: %{public}d', err.code);
      throw new Error(`博查搜索失败（${err.code}）`);
    } finally {
      client.destroy();
    }
  }

  private static parseBochaPages(pagesObj: ESObject | null, count: number): WebSearchResult[] {
    const results: WebSearchResult[] = [];
    if (pagesObj === null || pagesObj === undefined) {
      return results;
    }
    const valueValue: Object | undefined = pagesObj['value'] as Object | undefined;
    if (valueValue === undefined || valueValue === null) {
      return results;
    }
    const items: ESObject[] = WebSearchService.parseJsonArray(JSON.stringify(valueValue));
    for (let i = 0; i < items.length && results.length < count; i++) {
      const item: ESObject = items[i];
      const result = new WebSearchResult();
      result.title = sanitizeSearchSnippet((item['name'] as string) ?? '');
      result.url = ((item['url'] as string) ?? '').trim();
      const summary = item['summary'] as string;
      const snippet = item['snippet'] as string;
      result.snippet = sanitizeSearchSnippet((summary ?? snippet ?? '').trim());
      if (result.title.length > 0 || result.url.length > 0 || result.snippet.length > 0) {
        results.push(result);
      }
    }
    return results;
  }

  private static async searchMetaso(request: WebSearchRequest): Promise<WebSearchResult[]> {
    const apiKey = request.apiKey.trim();
    if (apiKey.length === 0) {
      throw new Error('请填写秘塔 API Key');
    }
    const count = WebSearchService.clampCount(request.count);
    const body = new MetasoRequestRecord();
    body.q = request.query.trim();
    body.size = count;

    const client = http.createHttp();
    try {
      const response = await client.request(METASO_SEARCH_URL, {
        method: http.RequestMethod.POST,
        header: {
          'Authorization': `Bearer ${apiKey}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        extraData: JSON.stringify(body),
        connectTimeout: REQUEST_TIMEOUT_MS,
        readTimeout: REQUEST_TIMEOUT_MS,
        expectDataType: http.HttpDataType.STRING
      });
      if (response.responseCode === 401 || response.responseCode === 403) {
        throw new Error('秘塔 API Key 无效或无权访问');
      }
      if (response.responseCode < 200 || response.responseCode >= 300) {
        throw new Error(`秘塔搜索失败（HTTP ${response.responseCode}）`);
      }
      const rawResult = response.result as string;
      const payload: ESObject = WebSearchService.parseJsonObject(rawResult);
      const items: ESObject[] = WebSearchService.extractMetasoItems(payload);
      const results: WebSearchResult[] = [];
      for (let i = 0; i < items.length && results.length < count; i++) {
        const item: ESObject = items[i];
        const result = new WebSearchResult();
        const title = (item['title'] as string) ?? (item['name'] as string) ?? '';
        result.title = sanitizeSearchSnippet(title.trim());
        result.url = ((item['link'] as string) ?? (item['url'] as string) ?? '').trim();
        const snippet = (item['snippet'] as string) ?? (item['summary'] as string) ?? (item['content'] as string) ?? '';
        result.snippet = sanitizeSearchSnippet(snippet.trim());
        if (result.title.length > 0 || result.url.length > 0 || result.snippet.length > 0) {
          results.push(result);
        }
      }
      return results;
    } catch (error) {
      if (error instanceof Error && error.message.length > 0) {
        throw error;
      }
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'searchMetaso failed: %{public}d', err.code);
      throw new Error(`秘塔搜索失败（${err.code}）`);
    } finally {
      client.destroy();
    }
  }

  private static extractMetasoItems(payload: ESObject): ESObject[] {
    const keys: string[] = ['webpages', 'webPages', 'results', 'data'];
    for (let i = 0; i < keys.length; i++) {
      const fieldValue: Object | undefined = payload[keys[i]] as Object | undefined;
      if (fieldValue === undefined || fieldValue === null) {
        continue;
      }
      const fieldJson = JSON.stringify(fieldValue);
      if (fieldJson.startsWith('[')) {
        return WebSearchService.parseJsonArray(fieldJson);
      }
      const nested: ESObject = WebSearchService.parseJsonObject(fieldJson);
      const nestedKeys: string[] = ['webpages', 'webPages', 'results'];
      for (let j = 0; j < nestedKeys.length; j++) {
        const nestedValue: Object | undefined = nested[nestedKeys[j]] as Object | undefined;
        if (nestedValue === undefined || nestedValue === null) {
          continue;
        }
        const nestedJson = JSON.stringify(nestedValue);
        if (nestedJson.startsWith('[')) {
          return WebSearchService.parseJsonArray(nestedJson);
        }
      }
    }
    return [];
  }
}
