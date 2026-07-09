/**
 * profile.js
 * ------------------------------------------------------------
 * プロフィール画面: 名前・アイコン・各種統計を表示する。
 * ------------------------------------------------------------
 */

import { getState, setState } from "../state.js";
import { subscribeStreak } from "../db/streaksRepo.js";
import { updateUserProfile } from "../db/usersRepo.js";
import { showToast } from "../ui/toast.js";
import { navigateTo } from "../router.js";

let unsub = null;
let containerRef = null;

export async function mount(container) {
  containerRef = container;
  const { currentUser } = getState();

  container.innerHTML = `
    <section class="screen">
      <div class="page-header"><h1>プロフィール</h1></div>

      <div class="card profile-header">
        <div class="profile-header__avatar-wrap">
          ${
            currentUser.photoURL
              ? `<img class="avatar avatar--lg" src="${currentUser.photoURL}" alt="${escapeHtml(currentUser.name)}" />`
              : `<div class="avatar avatar--lg"></div>`
          }
          <button class="icon-btn profile-header__edit" id="edit-name">✎</button>
        </div>
        <span class="profile-header__name" id="display-name">${escapeHtml(currentUser.name)}</span>
        <span class="profile-header__email">${escapeHtml(currentUser.email || "")}</span>
      </div>

      <div class="card profile-stat-list">
        <div class="profile-stat-row">
          <span class="profile-stat-row__label">現在ストリーク</span>
          <span class="profile-stat-row__value" id="p-current">-</span>
        </div>
        <div class="profile-stat-row">
          <span class="profile-stat-row__label">最高ストリーク</span>
          <span class="profile-stat-row__value" id="p-best">-</span>
        </div>
        <div class="profile-stat-row">
          <span class="profile-stat-row__label">総達成回数</span>
          <span class="profile-stat-row__value" id="p-total">-</span>
        </div>
        <div class="profile-stat-row">
          <span class="profile-stat-row__label">累計達成率</span>
          <span class="profile-stat-row__value" id="p-rate">-</span>
        </div>
      </div>

      <button class="btn btn--secondary btn--block" id="go-settings" style="margin-top:var(--space-lg)">設定を開く</button>
    </section>
  `;

  unsub = subscribeStreak(currentUser.uid, (streak) => {
    if (!streak) return;
    containerRef.querySelector("#p-current").textContent = `${streak.current || 0}日`;
    containerRef.querySelector("#p-best").textContent = `${streak.best || 0}日`;
    containerRef.querySelector("#p-total").textContent = `${streak.completedDays || 0}回`;
    containerRef.querySelector("#p-rate").textContent = `${Math.round((streak.completionRateTotal || 0) * 100)}%`;
  });

  container.querySelector("#edit-name").addEventListener("click", onEditName);
  container.querySelector("#go-settings").addEventListener("click", () => navigateTo("/settings"));
}

export function unmount() {
  unsub?.();
  containerRef = null;
}

async function onEditName() {
  const { currentUser } = getState();
  const newName = prompt("名前を入力してください", currentUser.name || "");
  if (!newName || !newName.trim()) return;
  try {
    await updateUserProfile(currentUser.uid, { name: newName.trim() });
    setState({ currentUser: { ...currentUser, name: newName.trim() } });
    containerRef.querySelector("#display-name").textContent = newName.trim();
    showToast("名前を更新しました", "success");
  } catch (err) {
    showToast("更新に失敗しました", "error");
    console.error(err);
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}
