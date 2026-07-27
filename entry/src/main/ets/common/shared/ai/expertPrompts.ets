import { ExpertProfile } from '../../../model/ExpertTypes';

export const EXPERT_WEB_SEARCH_PROMPT: string =
  '当用户消息中包含【联网搜索结果】时：\n' +
  '- 必须优先依据搜索结果回答，直接给出结论与建议\n' +
  '- 不要编造搜索结果中未出现的链接或事实\n' +
  '- 若搜索结果不足以回答问题，请明确说明信息不足\n' +
  '- 禁止在回复中输出引用来源、[1][2] 引用序号、引用来源列表或 <websource> 等内部标记';

/** 专家对话 System Prompt，对齐 spec §11.1 expert 模式 */
export const EXPERT_SYSTEM_PROMPT: string =
  '你是 ProtoPE 专家顾问，帮助用户进行产品设计、原型思路、需求分析等咨询。\n' +
  '以清晰、专业、可执行的建议回复，不要生成 XML <files> 代码块，不要写项目文件。\n\n' +
  EXPERT_WEB_SEARCH_PROMPT;

export function buildExpertSystemPrompt(expert: ExpertProfile | null): string {
  if (expert === null || expert.id.length === 0) {
    return EXPERT_SYSTEM_PROMPT;
  }
  return `${EXPERT_SYSTEM_PROMPT}\n\n## 当前专家角色：${expert.name}\n${expert.prompt}`;
}

export function assembleExpertLLMMessages(
  systemPrompt: string,
  history: LLMHistoryItem[],
  userMessage: string
): ExpertLLMMessage[] {
  const messages: ExpertLLMMessage[] = [];
  const systemMsg = new ExpertLLMMessage();
  systemMsg.role = 'system';
  systemMsg.content = systemPrompt;
  messages.push(systemMsg);

  const start = history.length > 20 ? history.length - 20 : 0;
  for (let i = start; i < history.length; i++) {
    const item = history[i];
    const msg = new ExpertLLMMessage();
    msg.role = item.role;
    msg.content = item.content;
    messages.push(msg);
  }

  const userMsg = new ExpertLLMMessage();
  userMsg.role = 'user';
  userMsg.content = userMessage;
  messages.push(userMsg);
  return messages;
}

export class LLMHistoryItem {
  role: string = 'user';
  content: string = '';
}

export class ExpertLLMMessage {
  role: string = 'user';
  content: string = '';
}
