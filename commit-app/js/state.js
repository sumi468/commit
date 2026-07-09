/**
 * state.js
 * ------------------------------------------------------------
 * アプリ全体で共有するシンプルな状態ストア。
 * Reduxのような大掛かりな仕組みは使わず、
 * 「値を持つオブジェクト + 変更通知」だけの最小構成にしている。
 * 保守性を優先し、状態の置き場所をここに一本化する。
 * ------------------------------------------------------------
 */

const state = {
  currentUser: null, // { uid, name, photoURL, email, circleIds }
  circle: null, // { id, name, memberUids }
  otherUid: null, // 相手(父)のuid
  otherUser: null, // 相手のuserドキュメント
  theme: "light", // "light" | "dark"
};

const listeners = new Set();

export function getState() {
  return state;
}

/** 状態の一部を更新し、購読者に通知する */
export function setState(patch) {
  Object.assign(state, patch);
  listeners.forEach((fn) => fn(state));
}

/** 状態変化を購読する。戻り値は購読解除関数 */
export function subscribeState(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
