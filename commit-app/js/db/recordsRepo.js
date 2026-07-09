/**
 * recordsRepo.js
 * ------------------------------------------------------------
 * records コレクションへのアクセスを担当する。
 *
 * 重要な設計判断:
 * ドキュメントIDを `${uid}_${challengeId}_${date}` の合成キーにする。
 * これにより「同じ日に複数投稿は禁止」というルールを、
 * サーバーレスな環境でも安全に(競合なく)実現できる。
 * 既に存在するIDに対して setDoc({merge:false}) 相当の
 * 新規作成を試みればFirestore側で自然に一意性が担保される。
 * ------------------------------------------------------------
 */

import { db } from "../firebase.js";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteField,
  query,
  collection,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const RECORDS_COL = "records";

/** 合成ドキュメントIDを生成する */
export function buildRecordId(uid, challengeId, dateKey) {
  return `${uid}_${challengeId}_${dateKey}`;
}

function recordRef(recordId) {
  return doc(db, RECORDS_COL, recordId);
}

/**
 * 「開始する」処理。
 * 既に同日の記録が存在する場合はエラーを投げる(呼び出し側でハンドリング)。
 */
export async function startRecord({ uid, circleId, challengeId, challengeName, targetMinutes, dateKey }) {
  const recordId = buildRecordId(uid, challengeId, dateKey);
  const ref = recordRef(recordId);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error("ALREADY_STARTED_TODAY");
  }
  const data = {
    uid,
    circleId,
    challengeId,
    challengeName,
    targetMinutes,
    date: dateKey,
    status: "in_progress",
    startTime: serverTimestamp(),
    endTime: null,
    elapsedMinutes: null,
    imageUrl: null,
    comment: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(ref, data);
  return recordId;
}

/** 「終了する」処理。終了時刻と実経過時間を保存する */
export async function finishRecord(recordId, elapsedMinutes) {
  await updateDoc(recordRef(recordId), {
    endTime: serverTimestamp(),
    elapsedMinutes,
    updatedAt: serverTimestamp(),
  });
}

/** 写真とコメントを添えて投稿を完了する */
export async function completeRecord(recordId, { imageUrl, comment }) {
  await updateDoc(recordRef(recordId), {
    imageUrl,
    comment: comment || "",
    status: "completed",
    updatedAt: serverTimestamp(),
  });
}

/** 進行中の記録を取り消す(誤操作時のロールバック用) */
export async function cancelInProgressRecord(recordId) {
  await updateDoc(recordRef(recordId), {
    status: "cancelled",
    endTime: deleteField(),
    updatedAt: serverTimestamp(),
  });
}

/** 指定uid・日付の記録を1件取得する */
export async function getRecordByDate(uid, challengeId, dateKey) {
  const snap = await getDoc(recordRef(buildRecordId(uid, challengeId, dateKey)));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * サークル全体(自分+相手)の「今日の記録」を取得する。
 * ホーム画面で相互に投稿を確認するために使用する。
 */
export function subscribeTodayRecordsByCircle(circleId, dateKey, callback) {
  const q = query(
    collection(db, RECORDS_COL),
    where("circleId", "==", circleId),
    where("date", "==", dateKey)
  );
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

/** 指定uidの進行中の記録をリアルタイム購読する(タイマー画面用) */
export function subscribeInProgressRecord(uid, callback) {
  const q = query(
    collection(db, RECORDS_COL),
    where("uid", "==", uid),
    where("status", "==", "in_progress"),
    limit(1)
  );
  return onSnapshot(q, (snap) => {
    if (snap.empty) {
      callback(null);
      return;
    }
    const d = snap.docs[0];
    callback({ id: d.id, ...d.data() });
  });
}

/** 指定uid・年月の記録一覧を取得する(カレンダー表示用) */
export async function getMonthRecords(uid, year, month) {
  // month: 0-11 を "YYYY-MM" に変換
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const q = query(
    collection(db, RECORDS_COL),
    where("uid", "==", uid),
    where("date", ">=", `${prefix}-01`),
    where("date", "<=", `${prefix}-31`),
    orderBy("date", "asc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** 指定uidの全"completed"記録を作成日時昇順で取得する(ストリーク再計算用) */
export async function getAllCompletedRecords(uid) {
  const q = query(
    collection(db, RECORDS_COL),
    where("uid", "==", uid),
    where("status", "==", "completed"),
    orderBy("date", "asc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
