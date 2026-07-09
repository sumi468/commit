# Commit - 2人で約束を守り続けるアプリ

## 1. Firebaseプロジェクトの準備

1. [Firebaseコンソール](https://console.firebase.google.com/)で新しいプロジェクトを作成
2. 「Authentication」→「Sign-in method」で **Google** と **メール/パスワード** を有効化
3. 「Firestore Database」を作成(本番モードでOK。ルールは後述のファイルを反映)
4. 「Storage」を有効化
5. 「プロジェクトの設定」→「マイアプリ」からWebアプリを追加し、Config値を取得

## 2. Configの書き換え

`js/firebase.js` の先頭にある `firebaseConfig` を、取得した値に書き換えてください。
これ以外にコードを変更する必要はありません。

```js
const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "...",
};
```

## 3. Security Rulesのデプロイ

Firebase CLIを使う場合:

```bash
npm install -g firebase-tools
firebase login
firebase init   # 既存のfirebase.json/firestore.rules/storage.rulesを使う
firebase deploy --only firestore:rules,storage:rules,hosting
```

CLIを使わない場合は、Firebaseコンソールの「Firestore Database > ルール」「Storage > ルール」に
それぞれ `firestore.rules` / `storage.rules` の内容を貼り付けてください。

## 4. 初期データの投入(自分と父の2人を紐付ける)

このアプリは「circle(サークル)」という単位で相互閲覧の範囲を管理します。
初回のみ、Firestoreコンソールで手動作成してください(今後は招待フロー画面を追加して自動化できます)。

1. 自分と父、それぞれのGoogleログイン/メールログインを1回ずつ行う
   → `users/{uid}` ドキュメントが自動作成されます
2. Firestoreコンソールで `circles` コレクションに1件作成:

```
circles/{任意のID}
  name: "父と私"
  memberUids: ["自分のuid", "父のuid"]
  ownerUid: "自分のuid"
```

3. 自分と父、それぞれの `users/{uid}` ドキュメントの `circleIds` フィールドを
   配列 `["上で作ったcircleId"]` に更新する

これで、ホーム画面にお互いの記録が表示されるようになります。

## 5. ローカルでの動作確認

Firebase Hosting のエミュレータ、または任意の静的サーバーで確認できます。

```bash
firebase emulators:start --only hosting
# もしくは
npx serve .
```

## 6. デプロイ

```bash
firebase deploy --only hosting
```

## フォルダ構成

```
index.html
firebase.json / firestore.rules / storage.rules / firestore.indexes.json
css/            ... デザイントークン・共通部品・画面別スタイル
js/
  firebase.js   ... Firebase初期化(Configはここだけ)
  auth.js       ... 認証
  router.js     ... 画面遷移
  state.js      ... 共有状態
  app.js        ... エントリーポイント
  db/           ... Firestoreアクセス層(画面はここ経由でのみDBを触る)
  pages/        ... 各画面のロジック
  ui/           ... トースト/モーダル/カメラ/カウントアップ等の共通UI部品
  utils/        ... 日付/時間/バリデーション/エラー処理
assets/
```

## 今後の拡張ポイント

- **複数人対応**: `circles.memberUids` に3人目以降を追加するだけでホーム画面のカードが増える設計
- **複数チャレンジ**: `users/{uid}/challenges` はサブコレクションなので、1人が複数の約束を持てる
- **通知/プッシュ通知**: `firebase.js` にFirebase Cloud Messagingの初期化を追加するだけで対応可能
- **週間/月間グラフ**: `records` の非正規化フィールド(`elapsedMinutes`等)をクライアント集計するだけで実装可能
- **PWA対応**: `manifest.json` と Service Worker を追加するだけで既存構成に組み込める
