/**
 * validators.js
 * ------------------------------------------------------------
 * フォーム入力値の簡易バリデーション。
 * ------------------------------------------------------------
 */

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPassword(password) {
  return typeof password === "string" && password.length >= 6;
}

export function isValidChallengeName(name) {
  return typeof name === "string" && name.trim().length > 0 && name.trim().length <= 20;
}

/** 目標時間(分)が妥当な範囲か(1分〜480分) */
export function isValidTargetMinutes(minutes) {
  const n = Number(minutes);
  return Number.isFinite(n) && n >= 1 && n <= 480;
}

export function isValidComment(comment) {
  return typeof comment === "string" && comment.length <= 200;
}
