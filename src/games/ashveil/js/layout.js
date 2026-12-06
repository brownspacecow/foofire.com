/**
 * Frame measurement for the game canvas.
 *
 * The canvas is sized from the frame it is drawn into, never from itself, so a
 * frame that changes size (a scrollbar arriving, a phone's play mode taking the
 * screen) always drags the canvas with it. Keeping the arithmetic here lets it
 * be tested without a browser.
 */

export const MIN_VIEW_W = 320;
export const MIN_VIEW_H = 240;
export const MAX_DPR = 2;

/**
 * @param {number} width  frame width in CSS pixels
 * @param {number} height frame height in CSS pixels
 * @param {number} dpr    window.devicePixelRatio
 * @returns {{ viewW: number, viewH: number, dpr: number }}
 */
export function frameView(width, height, dpr) {
  const w = Math.round(Number(width) || 0);
  const h = Math.round(Number(height) || 0);
  const ratio = Number(dpr) || 1;
  return {
    viewW: Math.max(MIN_VIEW_W, w),
    viewH: Math.max(MIN_VIEW_H, h),
    dpr: Math.min(Math.max(ratio, 1), MAX_DPR),
  };
}

/** True when the canvas already matches the frame, so a resize can be skipped. */
export function sameView(a, b) {
  if (!a || !b) return false;
  return a.viewW === b.viewW && a.viewH === b.viewH && a.dpr === b.dpr;
}
