/**
 * streaksRepo.js
 * ------------------------------------------------------------
 * streaks コレクションへのアクセスと、記録に基づく
 * ストリーク(現在/最高/総達成回数/達成率)の再計算を担当する。
 *
 * 再計算は「投稿完了のたびにクライアント側で全completed記録を
 * 読み直して計算し直す」というシンプルな方式にしている。
 * 記録数が数百件程度(2人×毎日)であれば十分高速で、
 * Cloud Functions無しでも商用品質の整合性を保てる。
 * ------------------------------------------------------------
 */

import { db } from "../firebase.js";
import {
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAllCompletedRecords } from "./recordsRepo.js";
import { toDateKey } from "../utils/date.js";

function streakRef(uid) {
  return doc(db, "streaks", uid);
}

/** ストリーク情報を1回取得する */
export async function getStreak(uid) {
  const snap = await getDoc(streakRef(uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

/** ストリーク情報をリアルタイム購読する */
export function subscribeStreak(uid, callback) {
  return onSnapshot(streakRef(uid), (snap) => {
    callback(snap.exists() ? { uid, ...snap.data() } : null);
  });
}

/**
 * 完了済み記録の一覧から
 * ・現在のストリーク
 * ・最高ストリーク
 * ・総達成回数
 * ・今月達成率
 * ・累計達成率
 * を計算し直し、streaks/{uid} に保存する。
 */
export async function recalculateStreak(uid, circleId) {
  const records = await getAllCompletedRecords(uid);
  const dateSet = new Set(records.map((r) => r.date));
  const sortedDates = [...dateSet].sort(); // "YYYY-MM-DD" は文字列比較でも昇順になる

  const { current, best } = computeStreaks(sortedDates);
  const completedDays = dateSet.size;

  const todayKey = toDateKey(new Date());
  const [ty, tm] = todayKey.split("-").map(Number);
  const monthPrefix = `${ty}-${String(tm).padStart(2, "0")}`;
  const daysElapsedThisMonth = new Date(ty, tm, 0).getDate(); // 月の総日数(簡易的な分母)
  const daysPassedSoFar = new Date().getDate();
  const completedThisMonth = sortedDates.filter((d) => d.startsWith(monthPrefix)).length;
  const completionRateMonth = daysPassedSoFar > 0 ? completedThisMonth / daysPassedSoFar : 0;

  // 累計達成率: アカウント作成日からの経過日数に対する達成日数の割合。
  // 記録が1件も無い場合は0とする。
  let completionRateTotal = 0;
  if (sortedDates.length > 0) {
    const firstDate = new Date(sortedDates[0]);
    const totalDaysSinceStart =
      Math.floor((new Date() - firstDate) / (1000 * 60 * 60 * 24)) + 1;
    completionRateTotal = completedDays / Math.max(1, totalDaysSinceStart);
  }

  const data = {
    circleId,
    current,
    best,
    completedDays,
    completionRateMonth: clamp01(completionRateMonth),
    completionRateTotal: clamp01(completionRateTotal),
    lastCompletedDate: sortedDates[sortedDates.length - 1] || null,
    updatedAt: serverTimestamp(),
  };
  await setDoc(streakRef(uid), data, { merge: true });
  return data;
}

/** 達成日の配列(昇順ソート済み文字列)から現在/最高ストリークを計算する */
function computeStreaks(sortedDateKeys) {
  if (sortedDateKeys.length === 0) return { current: 0, best: 0 };

  let best = 1;
  let run = 1;
  for (let i = 1; i < sortedDateKeys.length; i++) {
    if (isConsecutive(sortedDateKeys[i - 1], sortedDateKeys[i])) {
      run += 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
  }

  // 現在のストリークは「末尾から連続している日数」。
  // ただし直近の達成日が今日でも昨日でもない場合はストリークが途切れているとみなす。
  const todayKey = toDateKey(new Date());
  const yesterdayKey = toDateKey(new Date(Date.now() - 86400000));
  const lastDate = sortedDateKeys[sortedDateKeys.length - 1];
  if (lastDate !== todayKey && lastDate !== yesterdayKey) {
    return { current: 0, best };
  }

  let current = 1;
  for (let i = sortedDateKeys.length - 1; i > 0; i--) {
    if (isConsecutive(sortedDateKeys[i - 1], sortedDateKeys[i])) {
      current += 1;
    } else {
      break;
    }
  }
  return { current, best };
}

function isConsecutive(dateKeyA, dateKeyB) {
  const a = new Date(dateKeyA);
  const b = new Date(dateKeyB);
  return Math.round((b - a) / 86400000) === 1;
}

function clamp01(n) {
  return Math.min(1, Math.max(0, n));
}
