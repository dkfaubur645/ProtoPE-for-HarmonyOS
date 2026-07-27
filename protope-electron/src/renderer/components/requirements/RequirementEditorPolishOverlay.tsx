interface RequirementEditorPolishOverlayProps {
  phase: 'hidden' | 'active' | 'fading'
}

export function RequirementEditorPolishOverlay({ phase }: RequirementEditorPolishOverlayProps) {
  if (phase === 'hidden') return null

  return (
    <div
      className={`
        requirement-polish-overlay absolute inset-0 z-20 pointer-events-none
        ${phase === 'fading' ? 'requirement-polish-overlay--fading' : ''}
      `}
      aria-hidden
    >
      <div className="requirement-polish-overlay__dots" />
      <div className="requirement-polish-overlay__glow" />
    </div>
  )
}
