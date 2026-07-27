import { common } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG: string = 'LegalDocumentService';
const DOMAIN: number = 0x0000;

export const PRIVACY_POLICY_RAW_FILE: string = 'privacy_policy.txt';
export const USER_AGREEMENT_RAW_FILE: string = 'user_agreement.txt';

/** 从 rawfile 加载隐私政策 / 用户协议 Markdown 文本 */
export class LegalDocumentService {
  static async loadRawText(context: common.Context, fileName: string): Promise<string> {
    try {
      const buffer = await context.resourceManager.getRawFileContent(fileName);
      const decoder = util.TextDecoder.create('utf-8', { ignoreBOM: true });
      return decoder.decodeToString(new Uint8Array(buffer));
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'loadRawText failed file=%{public}s code=%{public}d',
        fileName, err.code);
      return '';
    }
  }
}
