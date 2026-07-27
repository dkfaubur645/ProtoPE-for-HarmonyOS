/** Canvas overview tunables — keep in sync with PreviewCanvasView documentation. */

/** Single card "intrinsic" viewport size that the embedded prototype renders into. */
export const CANVAS_CARD_WIDTH = 1280
export const CANVAS_CARD_HEIGHT = 800
/** Space between cards in the grid layout (canvas units, not pixels). */
export const CANVAS_CARD_GAP = 96
/** Extra room above each card for the title strip. */
export const CANVAS_CARD_TITLE_HEIGHT = 36

/** Zoom bounds. */
export const CANVAS_MIN_SCALE = 0.1
export const CANVAS_MAX_SCALE = 2

/** Zoom step for keyboard +/- and toolbar buttons. */
export const CANVAS_ZOOM_STEP = 1.2

/** Wheel sensitivity for trackpad/mouse zoom. factor = exp(-deltaY * SENSITIVITY). */
export const CANVAS_WHEEL_ZOOM_SENSITIVITY = 0.0025

/** Animation duration (ms) when toolbar/keyboard zoom triggers an eased transition. */
export const CANVAS_ZOOM_ANIM_MS = 200

/**
 * Low-zoom (LOD) threshold. When the canvas scale drops below this value the
 * cards stay mounted (so the actual page layout remains visible), but the
 * iframe wrapper applies `content-visibility: auto` + `contain: strict` and
 * disables iframe pointer events so the browser can skip render work and the
 * canvas stays pannable. Iframes are NOT unmounted at low zoom; visibility-
 * based unmount is handled separately by `useCardVisibility`.
 */
export const CANVAS_IFRAME_MIN_SCALE = 0.25

/** Extra margin (in px around the viewport) for IntersectionObserver lazy mounting. */
export const CANVAS_VIEWPORT_ROOT_MARGIN_PX = 400

/** Maximum concurrent iframe mounts to avoid network burst when entering canvas mode. */
export const CANVAS_MAX_CONCURRENT_MOUNTS = 2
