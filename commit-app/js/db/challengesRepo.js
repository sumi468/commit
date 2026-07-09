/**
 * challengesRepo.js
 * ------------------------------------------------------------
 * users/{uid}/challenges サブコレクションへのアクセスを担当する。
 * 「約束(チャレンジ)」の作成・更新・取得を行う。
 * 1ユーザーが複数のチャレンジを持てる設計だが、
 * 現バージョンのUIでは isActive な1件のみを主に表示する。
 * ------------------------------------------------------------
 */

import { db } from "../firebase.js";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  getDocs,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

function challengesCol(uid) {
  return collection(db, "users", uid, "challenges");
}

/** 新しい約束(チャレンジ)を作成する */
export async function createChallenge(uid, circleId, { challengeName, targetMinutes }) {
  const ref = await addDoc(challengesCol(uid), {
    circleId,
    challengeName,
    targetMinutes,
    isActive: true,
    order: Date.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/** 約束の内容(名前・目標時間)を更新する */
export async function updateChallenge(uid, challengeId, { challengeName, targetMinutes }) {
  const ref = doc(db, "users", uid, "challenges", challengeId);
  const payload = { updatedAt: serverTimestamp() };
  if (challengeName !== undefined) payload.challengeName = challengeName;
  if (targetMinutes !== undefined) payload.targetMinutes = targetMinutes;
  await updateDoc(ref, payload);
}

/** 現在有効な約束を1件取得する(今バージョンの主要ユースケース) */
export async function getActiveChallenge(uid) {
  const q = query(
    challengesCol(uid),
    where("isActive", "==", true),
    orderBy("order", "desc")
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  return { id: docSnap.id, ...docSnap.data() };
}

/** 有効な約束をリアルタイム購読する */
export function subscribeActiveChallenge(uid, callback) {
  const q = query(
    challengesCol(uid),
    where("isActive", "==", true),
    orderBy("order", "desc")
  );
  return onSnapshot(q, (snap) => {
    if (snap.empty) {
      callback(null);
      return;
    }
    const docSnap = snap.docs[0];
    callback({ id: docSnap.id, ...docSnap.data() });
  });
}
