/**
 * circlesRepo.js
 * ------------------------------------------------------------
 * circles コレクション(将来の複数人対応の単位)へのアクセスを担当する。
 * 今回は「自分と父」の1つのcircleのみ使用するが、
 * 将来メンバーを増やす場合も memberUids に追加するだけで済む設計。
 *
 * 注意: circles ドキュメントの作成・変更はSecurity Rulesで
 * クライアントから禁止しているため、初期セットアップは
 * Firebaseコンソールから手動で1件作成するか、
 * Cloud Functions等の管理者権限を持つ経路で行う想定。
 * ------------------------------------------------------------
 */

import { db } from "../firebase.js";
import {
  doc,
  getDoc,
  onSnapshot,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

function circleRef(circleId) {
  return doc(db, "circles", circleId);
}

/** サークル情報を1回取得する */
export async function getCircle(circleId) {
  const snap = await getDoc(circleRef(circleId));
  return snap.exists() ? { id: circleId, ...snap.data() } : null;
}

/** サークル情報をリアルタイム購読する */
export function subscribeCircle(circleId, callback) {
  return onSnapshot(circleRef(circleId), (snap) => {
    callback(snap.exists() ? { id: circleId, ...snap.data() } : null);
  });
}

/**
 * 自分以外のメンバー(今回は父)のuid一覧を返す。
 * 将来3人以上になっても同じ関数で対応できる。
 */
export function getOtherMemberUids(circle, myUid) {
  if (!circle?.memberUids) return [];
  return circle.memberUids.filter((uid) => uid !== myUid);
}
