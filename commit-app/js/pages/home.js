/**
 * home.js
 * ------------------------------------------------------------
 * ホーム画面: ストリークサマリー、通知風カード、
 * 自分と相手の「今日の達成状況」を表示する。
 * ------------------------------------------------------------
 */

import { getState } from "../state.js";
import { subscribeStreak } from "../db/streaksRepo.js";
import { subscribeActiveChallenge } from "../db/challengesRepo.js";
import { subscribeTodayRecordsByCircle } from "../db/recordsRepo.js";
import { todayKey, formatTime, formatDateJa } from "../utils/date.js";
import { formatMinutesLabel, getRemainingMs } from "../utils/time.js";
import { animateCountUp } from "../ui/counter.js";
import { navigateTo } from "../router.js";
import { openPhotoViewer } from "./record.js";

const unsubscribers = [];
let containerRef = null;
let latestRecords = [];
let myActiveChallenge = null;

export async function mount(container) {
  containerRef = container;
  const { currentUser, otherUid, otherUser, circle } = getState();

  container.innerHTML = `
    <section class="screen" id="home-screen">
      <div class="page-header">
        <div>
          <h1>Commit</h1>
          <p class="page-header__subtitle">${formatDateJa(todayKey())}</p>
        </div>
      </div>

      <div class="streak-summary">
        <div class="card streak-summary__person">
          <span class="streak-summary__label">${escapeName(currentUser?.name) || "自分"}</span>
          <span class="streak-summary__value"><span class="flame-icon">🔥</span><span class="count-up" id="my-streak">0</span></span>
        </div>
        <div class="card streak-summary__person">
          <span class="streak-summary__label">${escapeName(otherUser?.name) || "相手"}</span>
          <span class="streak-summary__value"><span class="flame-icon">🔥</span><span class="count-up" id="other-streak">0</span></span>
        </div>
      </div>

      <div id="notice-slot"></div>

      <div id="today-cards" class="stack">
        <div class="card skeleton" style="height:140px"></div>
        <div class="card skeleton" style="height:140px"></div>
      </div>
    </section>
  `;

  if (!circle) {
    renderNoCircleState(container);
    return;
  }

  // ストリークの購読(自分・相手)
  unsubscribers.push(
    subscribeStreak(currentUser.uid, (streak) => {
      animateCountUp(document.getElementById("my-streak"), streak?.current || 0);
    })
  );
  if (otherUid) {
    unsubscribers.push(
      subscribeStreak(otherUid, (streak) => {
        animateCountUp(document.getElementById("other-streak"), streak?.current || 0);
      })
    );
  }

  // 自分の有効な約束を購読
  unsubscribers.push(
    subscribeActiveChallenge(currentUser.uid, (challenge) => {
      myActiveChallenge = challenge;
      renderNoticeCard();
    })
  );

  // 今日のサークル内記録(自分+相手)を購読
  unsubscribers.push(
    subscribeTodayRecordsByCircle(circle.id, todayKey(), (records) => {
      latestRecords = records;
      renderNoticeCard();
      renderTodayCards(records);
    })
  );
}

export function unmount() {
  unsubscribers.forEach((fn) => fn());
  unsubscribers.length = 0;
  containerRef = null;
}

function renderNoCircleState(container) {
  const slot = container.querySelector("#today-cards");
  slot.innerHTML = `
    <div class="card empty-state">
      <div class="empty-state__icon">👋</div>
      <p>まだサークル(一緒に約束を守る相手)が設定されていません。<br>Firebaseコンソールで circles ドキュメントを作成してください。</p>
    </div>
  `;
  container.querySelector("#notice-slot").innerHTML = "";
}

function renderNoticeCard() {
  const slot = containerRef?.querySelector("#notice-slot");
  if (!slot) return;

  const { currentUser } = getState();
  const myRecord = latestRecords.find(
    (r) => r.uid === currentUser.uid && r.date === todayKey()
  );

  let icon = "🌙";
  let text = "今日はまだ開始していません";
  let variant = "pending";

  if (myRecord?.status === "completed") {
    icon = "🎉";
    text = "今日も達成しました!";
    variant = "done";
  } else if (myRecord?.status === "in_progress" && myActiveChallenge) {
    const remainingMs = getRemainingMs(myRecord.startTime, myRecord.targetMinutes);
    if (remainingMs <= 0) {
      icon = "⏰";
      text = "目標時間に到達しました。終了しましょう!";
    } else {
      icon = "⏱️";
      text = `あと${formatMinutesLabel(remainingMs / 60000)}で目標達成です`;
    }
    variant = "progress";
  } else if (myActiveChallenge) {
    text = `今日の約束「${escapeName(myActiveChallenge.challengeName)}」はまだ開始していません`;
  }

  slot.innerHTML = `
    <div class="card notice-card notice-card--${variant}" role="button" tabindex="0">
      <span class="notice-card__icon">${icon}</span>
      <span class="notice-card__text">${text}</span>
    </div>
  `;
  slot.querySelector(".notice-card").addEventListener("click", () => navigateTo("/record"));
}

function renderTodayCards(records) {
  const slot = containerRef?.querySelector("#today-cards");
  if (!slot) return;
  const { currentUser, otherUser, otherUid } = getState();

  const people = [
    { uid: currentUser.uid, name: currentUser.name, photoURL: currentUser.photoURL },
    otherUid ? { uid: otherUid, name: otherUser?.name, photoURL: otherUser?.photoURL } : null,
  ].filter(Boolean);

  slot.innerHTML = people
    .map((person) => {
      const record = records.find((r) => r.uid === person.uid);
      return renderPersonCard(person, record);
    })
    .join("");

  slot.querySelectorAll("[data-photo-url]").forEach((img) => {
    img.addEventListener("click", () => openPhotoViewer(img.dataset.photoUrl));
  });
}

function renderPersonCard(person, record) {
  const avatar = person.photoURL
    ? `<img class="avatar" src="${person.photoURL}" alt="${escapeName(person.name)}" />`
    : `<div class="avatar" aria-hidden="true"></div>`;

  const body = !record
    ? `<div class="today-card__placeholder">まだ記録がありません</div>`
    : record.status === "in_progress"
    ? `<div class="today-card__placeholder">実施中です(${formatTime(record.startTime)}〜)</div>`
    : `
        ${
          record.imageUrl
            ? `<img class="today-card__photo" src="${record.imageUrl}" alt="達成写真" data-photo-url="${record.imageUrl}" />`
            : `<div class="today-card__placeholder">写真なし</div>`
        }
        <div class="today-card__times">
          <span>開始 ${formatTime(record.startTime)}</span>
          <span>終了 ${formatTime(record.endTime)}</span>
          <span>${formatMinutesLabel(record.elapsedMinutes || 0)}</span>
        </div>
        ${record.comment ? `<p class="today-card__comment">${escapeName(record.comment)}</p>` : ""}
      `;

  return `
    <div class="card today-card">
      <div class="today-card__header">
        ${avatar}
        <div class="today-card__meta">
          <span class="today-card__name">${escapeName(person.name) || "---"}</span>
          <span class="today-card__challenge">${escapeName(record?.challengeName) || "約束未設定"}${
    record ? ` ・ ${formatMinutesLabel(record.targetMinutes)}` : ""
  }</span>
        </div>
        ${badgeFor(record)}
      </div>
      ${body}
    </div>
  `;
}

function badgeFor(record) {
  if (!record) return `<span class="badge badge--future" style="margin-left:auto">未開始</span>`;
  if (record.status === "completed")
    return `<span class="badge badge--success" style="margin-left:auto">達成</span>`;
  if (record.status === "in_progress")
    return `<span class="badge badge--flame" style="margin-left:auto">実施中</span>`;
  return "";
}

function escapeName(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
