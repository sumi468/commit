/**
 * counter.js
 * ------------------------------------------------------------
 * ストリークなどの数字を0から目標値まで滑らかにカウントアップさせる。
 * ------------------------------------------------------------
 */

/**
 * 要素のテキストを数値0から target まで easeOut でカウントアップする。
 * @param {HTMLElement} el
 * @param {number} target
 * @param {number} durationMs
 */
export function animateCountUp(el, target, durationMs = 900) {
  const start = performance.now();
  const from = 0;

  function tick(now) {
    const progress = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
    const value = Math.round(from + (target - from) * eased);
    el.textContent = value.toLocaleString("ja-JP");
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      el.textContent = target.toLocaleString("ja-JP");
    }
  }
  requestAnimationFrame(tick);
}
