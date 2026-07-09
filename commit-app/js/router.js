/**
 * router.js
 * ------------------------------------------------------------
 * ハッシュベースのシンプルなルーター。
 * ネイティブアプリのタブ遷移のような挙動を、
 * SPAのページ切り替え(display制御)で再現する。
 * 各ページモジュールは { mount(container), unmount() } を
 * exportする規約とする。
 * ------------------------------------------------------------
 */

const routes = new Map(); // path -> { mount, unmount, tabId }
let currentPath = null;
let currentModule = null;
let containerEl = null;
let tabbarEl = null;

export function registerRoute(path, { mount, unmount, tabId }) {
  routes.set(path, { mount, unmount, tabId });
}

export function initRouter(container, tabbar) {
  containerEl = container;
  tabbarEl = tabbar;
  window.addEventListener("hashchange", handleHashChange);
}

export function navigateTo(path) {
  if (window.location.hash === `#${path}`) {
    handleHashChange();
    return;
  }
  window.location.hash = path;
}

async function handleHashChange() {
  const path = window.location.hash.replace(/^#/, "") || "/home";
  if (path === currentPath) return;

  const route = routes.get(path) || routes.get("/home");
  const resolvedPath = routes.has(path) ? path : "/home";

  if (currentModule?.unmount) {
    try {
      currentModule.unmount();
    } catch (err) {
      console.error("[router] unmount error", err);
    }
  }

  currentPath = resolvedPath;
  currentModule = route;
  updateTabbarActive(route.tabId);

  containerEl.innerHTML = "";
  await route.mount(containerEl);
}

function updateTabbarActive(tabId) {
  if (!tabbarEl) return;
  tabbarEl.querySelectorAll(".tabbar__item").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.tab === tabId);
  });
}

/** 起動時に一度だけ呼び、初期ルートを描画する */
export function startRouter() {
  handleHashChange();
}
