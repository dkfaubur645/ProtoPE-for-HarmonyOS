/**
 * Agent module — placeholder for AI agent workflows.
 * Will orchestrate multi-step prototype generation pipelines.
 */
export const AGENT_MODULE_VERSION = '0.1.0'

export type AgentAction = 'new-project' | 'open-project' | 'expert-chat'

export interface AgentContext {
  action: AgentAction
  payload?: Record<string, unknown>
}

export function createAgentContext(action: AgentAction, payload?: Record<string, unknown>): AgentContext {
  return { action, payload }
}
