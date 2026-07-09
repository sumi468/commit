/**
 * firebase.js
 * ------------------------------------------------------------
 * Firebaseの初期化を行う唯一の場所。
 * 他のファイルはすべてここで生成した各サービスのインスタンスを
 * import して使う。Config を書き換えるだけで別プロジェクトでも
 * 動作するように、設定値はこのファイルの先頭に集約している。
 * ------------------------------------------------------------
 */

// Firebase SDK (CDNのモジュール版) を読み込む
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  enableIndexedDbPersistence,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

/**
 * ここを自分のFirebaseプロジェクトの設定値に書き換えるだけで
 * アプリ全体が動作します。
 * Firebaseコンソール > プロジェクトの設定 > マイアプリ から取得できます。
 */
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID",
};

// Firebaseアプリの初期化
export const app = initializeApp(firebaseConfig);

// 各サービスのインスタンスをエクスポート(アプリ全体で使い回す)
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Googleログイン用プロバイダ
export const googleProvider = new GoogleAuthProvider();

// オフライン時でもある程度読み書きできるようにキャッシュを有効化。
// 複数タブで開いた場合に失敗することがあるため、失敗は握りつぶして
// オンライン専用動作にフォールバックする。
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === "failed-precondition") {
    console.warn(
      "[firebase] 複数タブが開かれているためオフライン永続化を有効化できませんでした。"
    );
  } else if (err.code === "unimplemented") {
    console.warn("[firebase] このブラウザはオフライン永続化に対応していません。");
  }
});
