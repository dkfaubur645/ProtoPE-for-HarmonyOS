import { hilog } from '@kit.PerformanceAnalysisKit';
import { EXPERT_PROFILES_PREF_KEY } from '../common/shared/constants';
import { ExpertProfile } from '../model/ExpertTypes';
import { PreferencesService } from './PreferencesService';

const TAG: string = 'ExpertConfigService';
const DOMAIN: number = 0x0000;

class ExpertProfileRecord {
  id: string = '';
  name: string = '';
  prompt: string = '';
  createdAt: number = 0;
  updatedAt: number = 0;
}

class ExpertProfilesStoreRecord {
  experts: ExpertProfileRecord[] = [];
}

/** 专家 Profile 配置（Preferences 持久化 + 内置默认角色） */
export class ExpertConfigService {
  static getBuiltinExperts(): ExpertProfile[] {
    const now = Date.now();
    const product = new ExpertProfile();
    product.id = 'builtin-product';
    product.name = '产品顾问';
    product.prompt = '你擅长产品需求分析、用户故事、功能优先级与 MVP 规划，回答应结构化、可执行。';
    product.createdAt = now;
    product.updatedAt = now;

    const ux = new ExpertProfile();
    ux.id = 'builtin-ux';
    ux.name = 'UX 设计顾问';
    ux.prompt = '你擅长信息架构、交互流程、可用性与视觉层次建议，关注用户路径与界面一致性。';
    ux.createdAt = now;
    ux.updatedAt = now;

    return [product, ux];
  }

  static async loadExperts(): Promise<ExpertProfile[]> {
    const raw = await PreferencesService.readJson(EXPERT_PROFILES_PREF_KEY, '{"experts":[]}');
    try {
      const obj: ESObject = JSON.parse(raw) as ESObject;
      const expertsValue: Object | undefined = obj['experts'] as Object | undefined;
      if (expertsValue === undefined || expertsValue === null) {
        return ExpertConfigService.getBuiltinExperts();
      }
      const expertsJson = JSON.stringify(expertsValue);
      const items: ESObject[] = JSON.parse(expertsJson) as ESObject[];
      if (items.length === 0) {
        return ExpertConfigService.getBuiltinExperts();
      }
      const experts: ExpertProfile[] = [];
      for (let i = 0; i < items.length; i++) {
        experts.push(ExpertConfigService.parseProfile(items[i]));
      }
      return experts;
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'loadExperts failed, use builtins');
      return ExpertConfigService.getBuiltinExperts();
    }
  }

  static async saveExperts(experts: ExpertProfile[]): Promise<void> {
    const record = new ExpertProfilesStoreRecord();
    for (let i = 0; i < experts.length; i++) {
      const item = new ExpertProfileRecord();
      item.id = experts[i].id;
      item.name = experts[i].name;
      item.prompt = experts[i].prompt;
      item.createdAt = experts[i].createdAt;
      item.updatedAt = experts[i].updatedAt;
      record.experts.push(item);
    }
    await PreferencesService.writeJson(EXPERT_PROFILES_PREF_KEY, JSON.stringify(record));
  }

  static findExpertById(experts: ExpertProfile[], expertId: string): ExpertProfile | null {
    if (expertId.length === 0) {
      return null;
    }
    for (let i = 0; i < experts.length; i++) {
      if (experts[i].id === expertId) {
        return experts[i];
      }
    }
    return null;
  }

  private static parseProfile(obj: ESObject): ExpertProfile {
    const profile = new ExpertProfile();
    profile.id = (obj['id'] as string) ?? '';
    profile.name = (obj['name'] as string) ?? '';
    profile.prompt = (obj['prompt'] as string) ?? '';
    profile.createdAt = (obj['createdAt'] as number) ?? Date.now();
    profile.updatedAt = (obj['updatedAt'] as number) ?? profile.createdAt;
    return profile;
  }
}
