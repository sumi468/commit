/**
 * record.js
 * ------------------------------------------------------------
 * 「記録」画面の中心的なロジック。
 * 1. 約束が未設定なら約束の作成
 * 2. 未開始なら「開始する」ボタン
 * 3. 進行中ならリアルタイムタイマー(達成リング)
 * 4. 目標達成後は「終了する」→アプリ内カメラ→投稿
 * という一連のフローを1画面で完結させる。
 * ------------------------------------------------------------
 */

import { getState } from "../state.js";
import {
  subscribeActiveChallenge,
  createChallenge,
} from "../db/challengesRepo.js";
import {
  startRecord,
  finishRecord,
  completeRecord,
  subscribeInProgressRecord,
} from "../db/recordsRepo.js";
import { recalculateStreak } from "../db/streaksRepo.js";
import { todayKey } from "../utils/date.js";
import {
  getElapsedMs,
  getRemainingMs,
  formatMsAsClock,
  isTargetReached,
  formatMinutesLabel,
} from "../utils/time.js";
import { isValidChallengeName, isValidTargetMinutes } from "../utils/validators.js";
import { showToast } from "../ui/toast.js";
import {
  startCameraStream,
  stopCameraStream,
  captureFrame,
  createFallbackCameraInput,
} from "../ui/camera.js";
import { ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import { storage } from "../firebase.js";

const TARGET_PRESETS = [15, 30, 45, 60, 90, 120];

let containerRef = null;
let unsubChallenge = null;
let unsubRecord = null;
let myChallenge = null;
let myRecord = null;
let timerInterval = null;
let capturedPhoto = null; // { blob, dataUrl }

export async function mount(container) {
  containerRef = container;
  container.innerHTML = `<section class="screen" id="record-screen"><div class="card skeleton" style="height:300px"></div></section>`;

  const { currentUser, circle } = getState();

  unsubChallenge = subscribeActiveChallenge(currentUser.uid, (challenge) => {
    myChallenge = challenge;
    render();
  });

  unsubRecord = subscribeInProgressRecord(currentUser.uid, (record) => {
    myRecord = record;
    render();
  });
}

export function unmount() {
  unsubChallenge?.();
  unsubRecord?.();
  clearInterval(timerInterval);
  stopCameraStream();
  containerRef = null;
}

function render() {
  if (!containerRef) return;
  const screen = containerRef.querySelector("#record-screen");

  if (!myChallenge) {
    screen.innerHTML = renderChallengeSetupForm();
    bindChallengeSetupForm();
    return;
  }

  if (myRecord?.status === "in_progress") {
    screen.innerHTML = renderTimerStage();
    bindTimerStage();
    startTimerLoop();
    return;
  }

  screen.innerHTML = renderStartStage();
  bindStartStage();
}

/* ============================================================
 * ステージ1: 約束が未設定の場合の作成フォーム
 * ========================================================== */

function renderChallengeSetupForm() {
  return `
    <div class="page-header"><h1>約束を設定</h1></div>
    <div class="card stack">
      <p class="page-header__subtitle">まずは毎日続けたい約束を1つ決めましょう。あとから変更できます。</p>
      <div class="field">
        <label for="challenge-name">約束名</label>
        <input type="text" id="challenge-name" placeholder="例: ランニング / 勉強 / ストレッチ" maxlength="20" />
      </div>
      <div class="field">
        <label>目標時間</label>
        <div class="chip-group" id="target-presets">
          ${TARGET_PRESETS.map((m) => `<button type="button" class="chip" data-minutes="${m}">${m}分</button>`).join("")}
        </div>
      </div>
      <div class="field">
        <label for="target-custom">自由入力(分)</label>
        <input type="number" id="target-custom" min="1" max="480" placeholder="例: 25" />
      </div>
      <button class="btn btn--primary btn--block" id="save-challenge">この約束ではじめる</button>
    </div>
  `;
}

function bindChallengeSetupForm() {
  const screen = containerRef.querySelector("#record-screen");
  let selectedMinutes = null;

  screen.querySelectorAll("#target-presets .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      selectedMinutes = Number(chip.dataset.minutes);
      screen.querySelector("#target-custom").value = "";
      screen
        .querySelectorAll("#target-presets .chip")
        .forEach((c) => c.classList.toggle("is-selected", c === chip));
    });
  });

  screen.querySelector("#target-custom").addEventListener("input", (e) => {
    selectedMinutes = Number(e.target.value) || null;
    screen.querySelectorAll("#target-presets .chip").forEach((c) => c.classList.remove("is-selected"));
  });

  screen.querySelector("#save-challenge").addEventListener("click", async () => {
    const name = screen.querySelector("#challenge-name").value.trim();
    if (!isValidChallengeName(name)) {
      showToast("約束名を入力してください(20文字以内)", "error");
      return;
    }
    if (!isValidTargetMinutes(selectedMinutes)) {
      showToast("目標時間を選択、または入力してください", "error");
      return;
    }
    try {
      const { currentUser, circle } = getState();
      await createChallenge(currentUser.uid, circle?.id || null, {
        challengeName: name,
        targetMinutes: selectedMinutes,
      });
      showToast("約束を設定しました", "success");
    } catch (err) {
      showToast("保存に失敗しました。通信環境を確認してください。", "error");
      console.error(err);
    }
  });
}

/* ============================================================
 * ステージ2: 開始前
 * ========================================================== */

function renderStartStage() {
  return `
    <div class="page-header"><h1>${escapeHtml(myChallenge.challengeName)}</h1><span class="badge badge--flame">${formatMinutesLabel(myChallenge.targetMinutes)}</span></div>
    <div class="card timer-stage">
      <p style="color:var(--color-text-secondary); margin-bottom:var(--space-lg)">準備ができたら開始しましょう。</p>
      <button class="btn btn--primary btn--block" id="start-btn">開始する</button>
    </div>
  `;
}

function bindStartStage() {
  containerRef.querySelector("#start-btn").addEventListener("click", async () => {
    const { currentUser, circle } = getState();
    if (!circle) {
      showToast("サークルが設定されていません", "error");
      return;
    }
    try {
      await startRecord({
        uid: currentUser.uid,
        circleId: circle.id,
        challengeId: myChallenge.id,
        challengeName: myChallenge.challengeName,
        targetMinutes: myChallenge.targetMinutes,
        dateKey: todayKey(),
      });
    } catch (err) {
      if (err.message === "ALREADY_STARTED_TODAY") {
        showToast("今日はすでに記録済みです", "info");
      } else {
        showToast("開始に失敗しました。もう一度お試しください。", "error");
        console.error(err);
      }
    }
  });
}

/* ============================================================
 * ステージ3: タイマー進行中
 * ========================================================== */

function renderTimerStage() {
  const radius = 100;
  const circumference = 2 * Math.PI * radius;
  return `
    <div class="page-header"><h1>${escapeHtml(myRecord.challengeName)}</h1></div>
    <div class="card timer-stage">
      <div class="timer-ring-wrap">
        <svg viewBox="0 0 220 220">
          <circle class="timer-ring-track" cx="110" cy="110" r="${radius}" stroke-width="14" fill="none" />
          <circle id="ring-progress" class="timer-ring-progress" cx="110" cy="110" r="${radius}" stroke-width="14" fill="none"
            stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}" />
        </svg>
        <div class="timer-ring-center">
          <span class="count-up" id="elapsed-clock">00:00</span>
          <span class="timer-ring-center__label">経過時間</span>
        </div>
      </div>
      <p class="timer-remaining" id="remaining-label">残り ${formatMinutesLabel(myRecord.targetMinutes)}</p>
      <button class="btn btn--flame btn--block" id="finish-btn" disabled>目標達成まで待ちましょう</button>
    </div>
  `;
}

function bindTimerStage() {
  containerRef.querySelector("#finish-btn").addEventListener("click", onFinishClicked);
}

function startTimerLoop() {
  clearInterval(timerInterval);
  const circumference = 2 * Math.PI * 100;

  const tick = () => {
    if (!myRecord) return;
    const elapsedMs = getElapsedMs(myRecord.startTime);
    const remainingMs = getRemainingMs(myRecord.startTime, myRecord.targetMinutes);
    const reached = isTargetReached(myRecord.startTime, myRecord.targetMinutes);
    const progress = Math.min(1, elapsedMs / (myRecord.targetMinutes * 60000));

    const clockEl = containerRef?.querySelector("#elapsed-clock");
    const ringEl = containerRef?.querySelector("#ring-progress");
    const remainingEl = containerRef?.querySelector("#remaining-label");
    const finishBtn = containerRef?.querySelector("#finish-btn");
    if (!clockEl || !ringEl) return;

    clockEl.textContent = formatMsAsClock(elapsedMs);
    ringEl.style.strokeDashoffset = String(circumference * (1 - progress));

    if (reached) {
      ringEl.classList.add("is-complete");
      remainingEl.textContent = "目標時間に到達しました!";
      finishBtn.disabled = false;
      finishBtn.textContent = "終了する";
    } else {
      remainingEl.textContent = `残り ${formatMsAsClock(remainingMs)}`;
    }
  };

  tick();
  timerInterval = setInterval(tick, 1000);
}

async function onFinishClicked() {
  clearInterval(timerInterval);
  const elapsedMinutes = getElapsedMs(myRecord.startTime) / 60000;
  try {
    await finishRecord(myRecord.id, Math.round(elapsedMinutes * 10) / 10);
    showAchieveOverlay();
    openCameraFlow();
  } catch (err) {
    showToast("終了処理に失敗しました。もう一度お試しください。", "error");
    console.error(err);
  }
}

function showAchieveOverlay() {
  const overlay = document.createElement("div");
  overlay.className = "achieve-overlay";
  overlay.innerHTML = `
    <div class="achieve-overlay__badge">
      <span class="flame-icon">🔥</span>
      <span class="achieve-overlay__title">目標達成!</span>
    </div>
  `;
  document.body.appendChild(overlay);
  spawnConfetti(overlay);
  setTimeout(() => overlay.remove(), 1400);
}

function spawnConfetti(container) {
  const colors = ["#4C6FFF", "#FF9F0A", "#30D158", "#FF453A"];
  for (let i = 0; i < 24; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.3}s`;
    container.appendChild(piece);
  }
}

/* ============================================================
 * ステージ4: アプリ内カメラ → 投稿
 * ========================================================== */

async function openCameraFlow() {
  const cameraView = document.createElement("div");
  cameraView.className = "camera-view";
  cameraView.innerHTML = `
    <button class="icon-btn camera-view__close" id="camera-close">✕</button>
    <video autoplay playsinline muted></video>
    <div class="camera-view__controls">
      <button class="camera-shutter" id="shutter-btn" aria-label="撮影する"></button>
    </div>
  `;
  document.body.appendChild(cameraView);

  const videoEl = cameraView.querySelector("video");
  const ok = await startCameraStream(videoEl);

  if (!ok) {
    // getUserMediaが使えない端末: capture属性付きinputにフォールバック
    cameraView.remove();
    createFallbackCameraInput((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        capturedPhoto = { blob: file, dataUrl: reader.result };
        openPostForm();
      };
      reader.readAsDataURL(file);
    }).click();
    return;
  }

  cameraView.querySelector("#camera-close").addEventListener("click", () => {
    stopCameraStream();
    cameraView.remove();
  });

  cameraView.querySelector("#shutter-btn").addEventListener("click", async () => {
    const captured = await captureFrame(videoEl);
    capturedPhoto = captured;
    stopCameraStream();
    cameraView.remove();
    openPostForm();
  });
}

function openPostForm() {
  const wrap = document.createElement("div");
  wrap.className = "camera-view";
  wrap.style.background = "var(--color-canvas)";
  wrap.innerHTML = `
    <div class="camera-preview screen" style="overflow-y:auto">
      <img src="${capturedPhoto.dataUrl}" alt="撮影した写真" />
      <div class="field" style="margin-bottom:var(--space-md)">
        <label for="post-comment">コメント(任意)</label>
        <textarea id="post-comment" rows="3" maxlength="200" placeholder="今日の気づきを一言"></textarea>
      </div>
      <div class="stack">
        <button class="btn btn--primary btn--block" id="submit-post">投稿する</button>
        <button class="btn btn--secondary btn--block" id="retake-btn">撮り直す</button>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);

  wrap.querySelector("#retake-btn").addEventListener("click", () => {
    wrap.remove();
    openCameraFlow();
  });

  wrap.querySelector("#submit-post").addEventListener("click", async () => {
    const submitBtn = wrap.querySelector("#submit-post");
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span>`;
    const comment = wrap.querySelector("#post-comment").value.trim();
    try {
      await submitPost(comment);
      wrap.remove();
      showToast("投稿しました!今日もお疲れさまでした", "success");
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = "投稿する";
      showToast("投稿に失敗しました。通信環境を確認してください。", "error");
      console.error(err);
    }
  });
}

async function submitPost(comment) {
  const { currentUser, circle } = getState();
  const path = `images/${circle.id}/${currentUser.uid}/${myRecord.id}.jpg`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, capturedPhoto.blob, { contentType: "image/jpeg" });
  const imageUrl = await getDownloadURL(storageRef);

  await completeRecord(myRecord.id, { imageUrl, comment });
  await recalculateStreak(currentUser.uid, circle.id);
  capturedPhoto = null;
}

/* ============================================================
 * 写真拡大表示(ホーム/カレンダーからも呼び出される)
 * ========================================================== */

export function openPhotoViewer(url) {
  const viewer = document.createElement("div");
  viewer.className = "photo-viewer";
  viewer.innerHTML = `<img src="${url}" alt="拡大写真" />`;
  viewer.addEventListener("click", () => viewer.remove());
  document.body.appendChild(viewer);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}
