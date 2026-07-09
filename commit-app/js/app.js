/**
 * app.js
 * ------------------------------------------------------------
 * アプリのエントリーポイント。
 * ・ログイン画面の表示
 * ・認証状態の監視 → ログイン後の初期化(circle/相手ユーザーの解決)
 * ・タブバー/ルーターの構築
 * ・オフライン検知
 * を行う。
 * ------------------------------------------------------------
 */

import {
  observeAuthState,
  handleRedirectResult,
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
} from "./auth.js";
import { getUser, subscribeUser } from "./db/usersRepo.js";
import { getCircle, getOtherMemberUids } from "./db/circlesRepo.js";
import { getState, setState } from "./state.js";
import { registerRoute, initRouter, startRouter, navigateTo } from "./router.js";
import { showToast } from "./ui/toast.js";
import { resolveErrorMessage } from "./utils/errorHandler.js";
import { restoreSavedTheme } from "./pages/settings.js";
import { isValidEmail, isValidPassword } from "./utils/validators.js";

const appRoot = document.getElementById("app");

let appInitialized = false;

async function bootstrap() {
  restoreSavedTheme();
  setupOfflineListener();

  await handleRedirectResult();

  observeAuthState(async (user) => {
    if (user) {
      renderLoadingShell();
      try {
        await initializeAppShell(user);
      } catch (err) {
        console.error(err);
        showToast(resolveErrorMessage(err, "firestore"), "error");
      }
    } else {
      appInitialized = false;
      renderLoginScreen();
    }
  });
}

/* ============================================================
 * ログイン画面
 * ========================================================== */

function renderLoginScreen() {
  appRoot.innerHTML = `
    <div class="screen" style="display:flex;flex-direction:column;justify-content:center;min-height:100dvh">
      <div style="text-align:center;margin-bottom:var(--space-2xl)">
        <div style="font-size:3rem;margin-bottom:var(--space-sm)">🔥</div>
        <h1 style="font-family:var(--font-display);font-size:var(--fs-title-1)">Commit</h1>
        <p style="color:var(--color-text-secondary);margin-top:var(--space-xs)">2人で約束を守り続けるためのアプリ</p>
      </div>

      <div class="card stack">
        <button class="btn btn--primary btn--block" id="google-login">Googleでログイン</button>

        <div class="stack" style="margin-top:var(--space-sm)">
          <div class="field">
            <label for="email-input">メールアドレス</label>
            <input type="email" id="email-input" placeholder="you@example.com" />
          </div>
          <div class="field">
            <label for="password-input">パスワード</label>
            <input type="password" id="password-input" placeholder="6文字以上" />
          </div>
          <div class="field">
            <label for="name-input">名前(新規登録時のみ)</label>
            <input type="text" id="name-input" placeholder="表示名" />
          </div>
          <button class="btn btn--secondary btn--block" id="email-login">メールでログイン</button>
          <button class="btn btn--ghost btn--block" id="email-register">新規登録</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById("google-login").addEventListener("click", async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("email-login").addEventListener("click", async () => {
    const { email, password } = getEmailFormValues();
    if (!isValidEmail(email) || !isValidPassword(password)) {
      showToast("メールアドレスとパスワードを確認してください", "error");
      return;
    }
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("email-register").addEventListener("click", async () => {
    const { email, password, name } = getEmailFormValues();
    if (!isValidEmail(email) || !isValidPassword(password)) {
      showToast("メールアドレスとパスワードを確認してください", "error");
      return;
    }
    try {
      await registerWithEmail(email, password, name);
    } catch (err) {
      showToast(err.message, "error");
    }
  });
}

function getEmailFormValues() {
  return {
    email: document.getElementById("email-input").value.trim(),
    password: document.getElementById("password-input").value,
    name: document.getElementById("name-input").value.trim(),
  };
}

function renderLoadingShell() {
  appRoot.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;min-height:100dvh">
      <div class="spinner"></div>
    </div>
  `;
}

/* ============================================================
 * ログイン後の初期化
 * ========================================================== */

async function initializeAppShell(authUser) {
  const userDoc = await getUser(authUser.uid);
  setState({ currentUser: userDoc });

  // circle(サークル)と相手ユーザーの解決。
  // 今回は1人につき1つのcircleIdのみ利用する前提。
  const circleId = userDoc?.circleIds?.[0];
  if (circleId) {
    const circle = await getCircle(circleId);
    const otherUid = getOtherMemberUids(circle, authUser.uid)[0] || null;
    const otherUser = otherUid ? await getUser(otherUid) : null;
    setState({ circle, otherUid, otherUser });

    if (otherUid) {
      subscribeUser(otherUid, (u) => setState({ otherUser: u }));
    }
  } else {
    setState({ circle: null, otherUid: null, otherUser: null });
    showToast("サークルが未設定です。Firebaseコンソールで設定してください。", "info");
  }

  if (!appInitialized) {
    buildAppShell();
    appInitialized = true;
  }
  startRouter();
}

function buildAppShell() {
  appRoot.innerHTML = `
    <main id="page-container"></main>
    <nav class="tabbar" id="tabbar">
      ${tabButton("/home", "home", "ホーム", iconHome())}
      ${tabButton("/record", "record", "記録", iconRecord())}
      ${tabButton("/calendar", "calendar", "カレンダー", iconCalendar())}
      ${tabButton("/streak", "streak", "ストリーク", iconStreak())}
      ${tabButton("/profile", "profile", "プロフィール", iconProfile())}
    </nav>
  `;

  const container = document.getElementById("page-container");
  const tabbar = document.getElementById("tabbar");

  tabbar.querySelectorAll(".tabbar__item").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.path));
  });

  registerRoutes();
  initRouter(container, tabbar);
}

async function registerRoutes() {
  const [home, record, calendar, streak, profile, settings] = await Promise.all([
    import("./pages/home.js"),
    import("./pages/record.js"),
    import("./pages/calendar.js"),
    import("./pages/streak.js"),
    import("./pages/profile.js"),
    import("./pages/settings.js"),
  ]);

  registerRoute("/home", { ...home, tabId: "home" });
  registerRoute("/record", { ...record, tabId: "record" });
  registerRoute("/calendar", { ...calendar, tabId: "calendar" });
  registerRoute("/streak", { ...streak, tabId: "streak" });
  registerRoute("/profile", { ...profile, tabId: "profile" });
  registerRoute("/settings", { ...settings, tabId: "profile" }); // 設定はプロフィールタブの延長として扱う
}

function tabButton(path, tabId, label, iconSvg) {
  return `
    <button class="tabbar__item" data-path="${path}" data-tab="${tabId}">
      ${iconSvg}
      <span>${label}</span>
    </button>
  `;
}

/* ---- アイコン(軽量な自前SVG。外部アイコンフォントに依存しない) ---------- */

function iconHome() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>`;
}
function iconRecord() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>`;
}
function iconCalendar() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`;
}
function iconStreak() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c1 4-4 5-4 9a4 4 0 008 0c0-2-1-3-1-3s2 1 2 4a6 6 0 01-12 0c0-6 6-6 7-10z"/></svg>`;
}
function iconProfile() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 6-6 8-6s6.5 2 8 6"/></svg>`;
}

/* ============================================================
 * オフライン検知
 * ========================================================== */

function setupOfflineListener() {
  window.addEventListener("offline", () => showToast("オフラインになりました", "error"));
  window.addEventListener("online", () => showToast("オンラインに復帰しました", "success"));
}

bootstrap();
