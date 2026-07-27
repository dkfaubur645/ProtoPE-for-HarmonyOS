type RequirementDraftFlushHandler = () => Promise<boolean>

let flushHandler: RequirementDraftFlushHandler | null = null

export function registerRequirementDraftFlushHandler(
  handler: RequirementDraftFlushHandler | null
): void {
  flushHandler = handler
}

export async function flushRequirementDraft(): Promise<boolean> {
  if (!flushHandler) return true
  return flushHandler()
}
