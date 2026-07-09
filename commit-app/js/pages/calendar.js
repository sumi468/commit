/**
 * calendar.js
 * ------------------------------------------------------------
 * 月表示カレンダー。達成=緑、未達成=赤、未来=グレーで色分けし、
 * 日付タップで詳細(写真・コメント・時刻)をモーダル表示する。
 * ------------------------------------------------------------
 */

import { getState } from "../state.js";
import { getMonthRecords } from "../db/recordsRepo.js";
import { buildMonthGrid, toDateKey, todayKey, isFutureDate, formatTime } from "../utils/date.js";
import { formatMinutesLabel } from "../utils/time.js";
import { openModal, closeModal } from "../ui/modal.js";
import { openPhotoViewer } from "./record.js";
import { showToast } from "../ui/toast.js";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

let containerRef = null;
let viewYear;
let viewMonth; // 0-11
let recordsByDate = new Map();

export async function mount(container) {
  containerRef = container;
  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();

  container.innerHTML = `
    <section class="screen">
      <div class="page-header"><h1>カレンダー</h1></div>
      <div class="card">
        <div class="calendar-nav">
          <button class="icon-btn" id="prev-month">‹</button>
          <span class="calendar-nav__month" id="month-label"></span>
          <button class="icon-btn" id="next-month">›</button>
        </div>
        <div class="calendar-weekdays">${WEEKDAYS.map((w) => `<span>${w}</span>`).join("")}</div>
        <div class="calendar-grid" id="calendar-grid"></div>
        <div class="calendar-legend">
          <span><span class="calendar-legend__dot" style="background:var(--color-success)"></span>達成</span>
          <span><span class="calendar-legend__dot" style="background:var(--color-danger)"></span>未達成</span>
          <span><span class="calendar-legend__dot" style="background:var(--color-future)"></span>未来</span>
        </div>
      </div>
    </section>
  `;

  container.querySelector("#prev-month").addEventListener("click", () => changeMonth(-1));
  container.querySelector("#next-month").addEventListener("click", () => changeMonth(1));

  await loadAndRender();
}

export function unmount() {
  containerRef = null;
}

async function changeMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 0) {
    viewMonth = 11;
    viewYear -= 1;
  } else if (viewMonth > 11) {
    viewMonth = 0;
    viewYear += 1;
  }
  await loadAndRender();
}

async function loadAndRender() {
  const grid = containerRef?.querySelector("#calendar-grid");
  if (!grid) return;
  grid.innerHTML = `<div class="skeleton" style="grid-column:1/-1;height:220px"></div>`;

  try {
    const { currentUser } = getState();
    const records = await getMonthRecords(currentUser.uid, viewYear, viewMonth);
    recordsByDate = new Map(records.map((r) => [r.date, r]));
    renderCalendar();
  } catch (err) {
    showToast("カレンダーの読み込みに失敗しました", "error");
    console.error(err);
  }
}

function renderCalendar() {
  const label = containerRef.querySelector("#month-label");
  label.textContent = `${viewYear}年${viewMonth + 1}月`;

  const grid = containerRef.querySelector("#calendar-grid");
  const days = buildMonthGrid(viewYear, viewMonth);
  const today = todayKey();

  grid.innerHTML = days
    .map((date) => {
      if (!date) return `<div class="calendar-cell calendar-cell--empty"></div>`;
      const dateKey = toDateKey(date);
      const record = recordsByDate.get(dateKey);
      const future = isFutureDate(dateKey);
      let variant = "future";
      if (!future) {
        variant = record?.status === "completed" ? "achieved" : "missed";
      }
      const isToday = dateKey === today;
      return `<button class="calendar-cell calendar-cell--${variant} ${
        isToday ? "calendar-cell--today" : ""
      }" data-date="${dateKey}" ${future ? "disabled" : ""}>${date.getDate()}</button>`;
    })
    .join("");

  grid.querySelectorAll(".calendar-cell:not(.calendar-cell--empty):not([disabled])").forEach((cell) => {
    cell.addEventListener("click", () => showDayDetail(cell.dataset.date));
  });
}

function showDayDetail(dateKey) {
  const record = recordsByDate.get(dateKey);
  const [y, m, d] = dateKey.split("-").map(Number);

  if (!record) {
    openModal(`
      <h2 class="card__title" style="margin-bottom:var(--space-md)">${m}月${d}日</h2>
      <div class="empty-state">
        <div class="empty-state__icon">📭</div>
        <p>この日の記録はありません</p>
      </div>
    `);
    return;
  }

  openModal(`
    <h2 class="card__title" style="margin-bottom:var(--space-md)">${m}月${d}日 ・ ${escapeHtml(record.challengeName)}</h2>
    ${
      record.imageUrl
        ? `<img class="calendar-detail__photo" src="${record.imageUrl}" alt="達成写真" id="detail-photo" />`
        : ""
    }
    <div class="calendar-detail__row"><span>開始時刻</span><span>${formatTime(record.startTime)}</span></div>
    <div class="calendar-detail__row"><span>終了時刻</span><span>${formatTime(record.endTime)}</span></div>
    <div class="calendar-detail__row"><span>実際の経過時間</span><span>${formatMinutesLabel(record.elapsedMinutes || 0)}</span></div>
    <div class="calendar-detail__row"><span>投稿時刻</span><span>${formatTime(record.createdAt)}</span></div>
    ${record.comment ? `<p style="margin-top:var(--space-md)">${escapeHtml(record.comment)}</p>` : ""}
    <button class="btn btn--secondary btn--block" style="margin-top:var(--space-lg)" id="close-detail">閉じる</button>
  `);

  document.getElementById("detail-photo")?.addEventListener("click", () => openPhotoViewer(record.imageUrl));
  document.getElementById("close-detail")?.addEventListener("click", closeModal);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}
