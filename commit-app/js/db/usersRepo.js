/**
 * usersRepo.js
 * ------------------------------------------------------------
 * users コレクションへのアクセスを集約する。
 * 画面(pages/*)は直接Firestore SDKを触らず、必ずこの層を経由する。
 * こうすることで、将来スキーマが変わってもここだけ修正すればよい。
 * ------------------------------------------------------------
 */

import { db } from "../firebase.js";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/** users/{uid} の参照を取得 */
function userRef(uid) {
  return doc(db, "users", uid);
}

/**
 * 初回ログイン時に users/{uid} が存在しなければ作成する。
 * 既に存在する場合は何もしない(名前やアイコンの上書き事故を防ぐ)。
 */
export async function ensureUserDoc(authUser, extra = {}) {
  const ref = userRef(authUser.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.data();

  const data = {
    name: extra.name || authUser.displayName || "名もなき挑戦者",
    photoURL: authUser.photoURL || "",
    email: authUser.email || "",
    circleIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(ref, data);
  return data;
}

/** ユーザー情報を1回取得する */
export async function getUser(uid) {
  const snap = await getDoc(userRef(uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

/** ユーザー情報をリアルタイム購読する */
export function subscribeUser(uid, callback) {
  return onSnapshot(userRef(uid), (snap) => {
    callback(snap.exists() ? { uid, ...snap.data() } : null);
  });
}

/** プロフィール(名前・アイコン)を更新する */
export async function updateUserProfile(uid, { name, photoURL }) {
  const payload = { updatedAt: serverTimestamp() };
  if (name !== undefined) payload.name = name;
  if (photoURL !== undefined) payload.photoURL = photoURL;
  await updateDoc(userRef(uid), payload);
}
