/**
 * auth.js
 * ------------------------------------------------------------
 * Firebase Authentication のラッパー。
 * ・Googleログイン
 * ・メールアドレスログイン/新規登録
 * ・認証状態の監視
 * ・初回ログイン時の users ドキュメント自動作成
 * を担当する。他のモジュールはこのファイル経由でのみ
 * 認証状態にアクセスする。
 * ------------------------------------------------------------
 */

import { auth, googleProvider } from "./firebase.js";
import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { ensureUserDoc } from "./db/usersRepo.js";
import { getFriendlyAuthError } from "./utils/errorHandler.js";

/**
 * モバイルSafari等ではポップアップがブロックされやすいため、
 * まずポップアップを試し、失敗したらリダイレクト方式に
 * フォールバックする。
 */
export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    await ensureUserDoc(result.user);
    return result.user;
  } catch (err) {
    if (
      err.code === "auth/popup-blocked" ||
      err.code === "auth/cancelled-popup-request"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null; // リダイレクト後はページがリロードされる
    }
    throw new Error(getFriendlyAuthError(err));
  }
}

/** リダイレクトログインの結果を受け取る(ページ読み込み時に呼ぶ) */
export async function handleRedirectResult() {
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      await ensureUserDoc(result.user);
    }
  } catch (err) {
    console.error("[auth] redirect result error", err);
  }
}

/** メールアドレスでログイン */
export async function signInWithEmail(email, password) {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    await ensureUserDoc(result.user);
    return result.user;
  } catch (err) {
    throw new Error(getFriendlyAuthError(err));
  }
}

/** メールアドレスで新規登録 */
export async function registerWithEmail(email, password, displayName) {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) {
      await updateProfile(result.user, { displayName });
    }
    await ensureUserDoc(result.user, { name: displayName });
    return result.user;
  } catch (err) {
    throw new Error(getFriendlyAuthError(err));
  }
}

/** ログアウト */
export async function logout() {
  await signOut(auth);
}

/**
 * 認証状態の変化を監視する。
 * @param {(user: import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js").User | null) => void} callback
 * @returns {() => void} 監視解除用の関数
 */
export function observeAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}
