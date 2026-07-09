/**
 * settings.js
 * ------------------------------------------------------------
 * 設定画面: ダークモード切替、約束(目標時間)の編集、ログアウト。
 * 将来のテーマ変更/通知設定/PWA設定などもここに追加していく想定。
 * ------------------------------------------------------------
 */

import { getState, setState } from "../state.js";
import { logout } from "../auth.js";
import { subscribeActiveChallenge, updateChallenge } from "../db/challengesRepo.js";
import { showToast } from "../ui/toast.js";
import { isValidTargetMinutes, isValidChallengeName } from "../utils/validators.js";

const THEME_STORAGE_KEY = "commit:theme";
let containerRef = null;
let unsubChallenge = null;
let myChallenge = null;

export async function mount(container) {
  containerRef = container;
  const currentTheme = getState().theme;

  container.innerHTML = `
    <section class="screen">
      <div class="page-header"><h1>設定</h1></div>

      <div class="settings-group card">
        <div class="settings-group__title">表示</div>
        <div class="settings-row">
          <div>
            <div class="settings-row__label">ダークモード</div>
          </div>
          <label class="switch">
            <input type="checkbox" id="dark-mode-toggle" ${currentTheme === "dark" ? "checked" : ""} />
            <span class="switch__track"></span>
            <span class="switch__thumb"></span>
          </label>
        </div>
      </div>

      <div class="settings-group card" id="challenge-settings">
        <div class="settings-group__title">約束</div>
        <div class="empty-state"><div class="spinner" style="margin:0 auto"></div></div>
      </div>

      <div class="settings-group card">
        <div class="settings-group__title">アカウント</div>
        <button class="btn-danger-text" id="logout-btn">ログアウト</button>
      </div>
    </section>
  `;

  container.querySelector("#dark-mode-toggle").addEventListener("change", onToggleTheme);
  container.querySelector("#logout-btn").addEventListener("click", onLogout);

  const { currentUser } = getState();
  unsubChallenge = subscribeActiveChallenge(currentUser.uid, (challenge) => {
    myChallenge = challenge;
    renderChallengeSettings();
  });
}

export function unmount() {
  unsubChallenge?.();
  containerRef = null;
}

function onToggleTheme(e) {
  const theme = e.target.checked ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(THEME_STORAGE_KEY, theme);
  setState({ theme });
}

function renderChallengeSettings() {
  const slot = containerRef?.querySelector("#challenge-settings");
  if (!slot) return;

  if (!myChallenge) {
    slot.innerHTML = `
      <div class="settings-group__title">約束</div>
      <p class="settings-row__hint">まだ約束が設定されていません。記録画面から設定してください。</p>
    `;
    return;
  }

  slot.innerHTML = `
    <div class="settings-group__title">約束</div>
    <div class="field">
      <label for="edit-challenge-name">約束名</label>
      <input type="text" id="edit-challenge-name" value="${escapeAttr(myChallenge.challengeName)}" maxlength="20" />
    </div>
    <div class="field" style="margin-top:var(--space-sm)">
      <label for="edit-target-minutes">目標時間(分)</label>
      <input type="number" id="edit-target-minutes" value="${myChallenge.targetMinutes}" min="1" max="480" />
    </div>
    <button class="btn btn--primary btn--block" id="save-challenge-btn" style="margin-top:var(--space-md)">保存する</button>
  `;

  slot.querySelector("#save-challenge-btn").addEventListener("click", async () => {
    const name = slot.querySelector("#edit-challenge-name").value.trim();
    const minutes = Number(slot.querySelector("#edit-target-minutes").value);
    if (!isValidChallengeName(name) || !isValidTargetMinutes(minutes)) {
      showToast("入力内容を確認してください", "error");
      return;
    }
    try {
      const { currentUser } = getState();
      await updateChallenge(currentUser.uid, myChallenge.id, {
        challengeName: name,
        targetMinutes: minutes,
      });
      showToast("約束を更新しました", "success");
    } catch (err) {
      showToast("更新に失敗しました", "error");
      console.error(err);
    }
  });
}

async function onLogout() {
  if (!confirm("ログアウトしますか?")) return;
  try {
    await logout();
  } catch (err) {
    showToast("ログアウトに失敗しました", "error");
    console.error(err);
  }
}

/** 起動時にlocalStorageから保存済みテーマを復元する */
export function restoreSavedTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  const theme = saved === "dark" || saved === "light" ? saved : getSystemPreferredTheme();
  document.documentElement.dataset.theme = theme;
  setState({ theme });
}

function getSystemPreferredTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function escapeAttr(str) {
  return String(str ?? "").replace(/"/g, "&quot;");
}
