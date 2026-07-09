/**
 * date.js
 * ------------------------------------------------------------
 * 日付の正規化・フォーマットを行うユーティリティ。
 * タイムゾーンのズレによる「日付またぎのバグ」を避けるため、
 * 常にローカルタイムゾーンを基準に "YYYY-MM-DD" 文字列を
 * 生成する方針で統一する。
 * ------------------------------------------------------------
 */

/** Dateオブジェクトを "YYYY-MM-DD" (ローカル日付) に変換する */
export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** 今日の日付キーを返す */
export function todayKey() {
  return toDateKey(new Date());
}

/** "YYYY-MM-DD" を日本語表記("7月9日(木)")に変換する */
export function formatDateJa(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = ["日", "月", "火", "水", "木", "金", "土"][date.getDay()];
  return `${m}月${d}日(${weekday})`;
}

/** timestamp(Date or Firestore Timestamp)を "HH:MM" に変換する */
export function formatTime(value) {
  const date = toJsDate(value);
  if (!date) return "--:--";
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

/** Firestore Timestamp / Date / number を Date に統一する */
export function toJsDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();
  return new Date(value);
}

/** 指定した年月のカレンダーグリッド(前後の空白日込み)を生成する */
export function buildMonthGrid(year, month) {
  // month: 0-11
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const days = [];

  // 月初の曜日分だけ null で埋める(グリッドの空白セル用)
  for (let i = 0; i < firstDay.getDay(); i++) {
    days.push(null);
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    days.push(new Date(year, month, d));
  }
  return days;
}

/** dateKeyが今日より未来かどうか */
export function isFutureDate(dateKey) {
  return dateKey > todayKey();
}
