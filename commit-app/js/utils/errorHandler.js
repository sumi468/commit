/**
 * errorHandler.js
 * ------------------------------------------------------------
 * Firebaseから返るエラーコードを、ユーザーに表示できる
 * 日本語メッセージに変換する。エラー処理をここに集約することで、
 * 各画面のコードはメッセージ整形を気にせず済むようにする。
 * ------------------------------------------------------------
 */

const AUTH_ERROR_MESSAGES = {
  "auth/invalid-email": "メールアドレスの形式が正しくありません。",
  "auth/user-disabled": "このアカウントは無効化されています。",
  "auth/user-not-found": "アカウントが見つかりません。",
  "auth/wrong-password": "パスワードが正しくありません。",
  "auth/invalid-credential": "メールアドレスまたはパスワードが正しくありません。",
  "auth/email-already-in-use": "このメールアドレスは既に使用されています。",
  "auth/weak-password": "パスワードは6文字以上にしてください。",
  "auth/popup-closed-by-user": "ログイン画面が閉じられました。もう一度お試しください。",
  "auth/network-request-failed": "通信エラーが発生しました。電波状況を確認してください。",
  "auth/too-many-requests":
    "試行回数が多すぎます。しばらく待ってから再度お試しください。",
};

const FIRESTORE_ERROR_MESSAGES = {
  "permission-denied": "この操作を行う権限がありません。",
  unavailable: "現在サーバーに接続できません。オフラインの可能性があります。",
  cancelled: "処理がキャンセルされました。",
  "resource-exhausted": "アクセスが集中しています。しばらくしてからお試しください。",
};

const STORAGE_ERROR_MESSAGES = {
  "storage/unauthorized": "画像をアップロードする権限がありません。",
  "storage/canceled": "アップロードがキャンセルされました。",
  "storage/unknown": "画像のアップロードに失敗しました。",
  "storage/quota-exceeded": "ストレージの容量上限に達しています。",
};

/** Authエラーを日本語メッセージに変換する */
export function getFriendlyAuthError(err) {
  return AUTH_ERROR_MESSAGES[err?.code] || "ログインに失敗しました。もう一度お試しください。";
}

/** Firestoreエラーを日本語メッセージに変換する */
export function getFriendlyFirestoreError(err) {
  return (
    FIRESTORE_ERROR_MESSAGES[err?.code] ||
    "データの読み書きに失敗しました。通信環境をご確認ください。"
  );
}

/** Storageエラーを日本語メッセージに変換する */
export function getFriendlyStorageError(err) {
  return (
    STORAGE_ERROR_MESSAGES[err?.code] ||
    "画像のアップロードに失敗しました。もう一度お試しください。"
  );
}

/** navigator.onLine を使った簡易オフライン判定 */
export function isOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * 汎用的なエラーハンドラ。
 * トースト表示用に統一されたメッセージ文字列を返す。
 */
export function resolveErrorMessage(err, context = "generic") {
  if (isOffline()) {
    return "オフラインです。通信環境を確認してください。";
  }
  switch (context) {
    case "auth":
      return getFriendlyAuthError(err);
    case "firestore":
      return getFriendlyFirestoreError(err);
    case "storage":
      return getFriendlyStorageError(err);
    default:
      return err?.message || "予期しないエラーが発生しました。";
  }
}
