/**
 * time.js
 * ------------------------------------------------------------
 * タイマー画面で使う経過時間/残り時間の計算とフォーマットを行う。
 * ------------------------------------------------------------
 */

import { toJsDate } from "./date.js";

/** 開始時刻から現在までの経過ミリ秒を返す */
export function getElapsedMs(startTime) {
  const start = toJsDate(startTime);
  if (!start) return 0;
  return Math.max(0, Date.now() - start.getTime());
}

/** 経過ミリ秒を分単位(小数)に変換する */
export function msToMinutes(ms) {
  return ms / 60000;
}

/** ミリ秒を "MM:SS" 形式にフォーマットする */
export function formatMsAsClock(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** 残り時間(ミリ秒)を計算する。目標達成後は0を返す */
export function getRemainingMs(startTime, targetMinutes) {
  const elapsed = getElapsedMs(startTime);
  const targetMs = targetMinutes * 60000;
  return Math.max(0, targetMs - elapsed);
}

/** 目標時間に到達したかどうか */
export function isTargetReached(startTime, targetMinutes) {
  return getElapsedMs(startTime) >= targetMinutes * 60000;
}

/** 分数を表示用の文字列に変換する (例: 90 -> "1時間30分") */
export function formatMinutesLabel(totalMinutes) {
  const minutes = Math.round(totalMinutes);
  if (minutes < 60) return `${minutes}分`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
}
