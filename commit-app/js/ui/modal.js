/**
 * modal.js
 * ------------------------------------------------------------
 * ボトムシート型モーダルの汎用制御。
 * カレンダーの日付詳細、約束の編集などで使い回す。
 * ------------------------------------------------------------
 */

let backdropEl = null;
let sheetEl = null;
let onCloseCallback = null;

function ensureModal() {
  if (backdropEl) return;
  backdropEl = document.createElement("div");
  backdropEl.className = "modal-backdrop";
  backdropEl.hidden = true;

  sheetEl = document.createElement("div");
  sheetEl.className = "modal-sheet";
  sheetEl.innerHTML = `<div class="modal-sheet__handle"></div><div class="modal-sheet__content"></div>`;

  backdropEl.appendChild(sheetEl);
  document.body.appendChild(backdropEl);

  backdropEl.addEventListener("click", (e) => {
    if (e.target === backdropEl) closeModal();
  });
}

/**
 * モーダルを開く。
 * @param {string} innerHtml モーダル内に表示するHTML
 * @param {() => void} [onClose] 閉じたときのコールバック
 */
export function openModal(innerHtml, onClose) {
  ensureModal();
  sheetEl.querySelector(".modal-sheet__content").innerHTML = innerHtml;
  backdropEl.hidden = false;
  onCloseCallback = onClose || null;
  document.body.style.overflow = "hidden";
}

export function closeModal() {
  if (!backdropEl) return;
  backdropEl.hidden = true;
  document.body.style.overflow = "";
  if (onCloseCallback) {
    const cb = onCloseCallback;
    onCloseCallback = null;
    cb();
  }
}

/** モーダル内の要素を取得するヘルパー */
export function getModalContent() {
  ensureModal();
  return sheetEl.querySelector(".modal-sheet__content");
}
