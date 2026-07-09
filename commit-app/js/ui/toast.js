/**
 * toast.js
 * ------------------------------------------------------------
 * 画面上部に一時的なメッセージ(成功/エラー/情報)を表示する。
 * エラー処理(通信エラー・アップロード失敗・ログイン失敗等)の
 * ユーザーへの通知はすべてこの関数経由で行う。
 * ------------------------------------------------------------
 */

let stackEl = null;

function ensureStack() {
  if (stackEl) return stackEl;
  stackEl = document.createElement("div");
  stackEl.className = "toast-stack";
  document.body.appendChild(stackEl);
  return stackEl;
}

const ICONS = {
  success: "✅",
  error: "⚠️",
  info: "ℹ️",
};

/**
 * トーストを表示する。
 * @param {string} message 表示メッセージ
 * @param {"success"|"error"|"info"} type
 * @param {number} durationMs 表示時間
 */
export function showToast(message, type = "info", durationMs = 3200) {
  const stack = ensureStack();
  const el = document.createElement("div");
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span>${ICONS[type] || ""}</span><span>${escapeHtml(message)}</span>`;
  stack.appendChild(el);

  setTimeout(() => {
    el.style.transition = "opacity 200ms ease, transform 200ms ease";
    el.style.opacity = "0";
    el.style.transform = "translateY(-8px)";
    setTimeout(() => el.remove(), 220);
  }, durationMs);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
