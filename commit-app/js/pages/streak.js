/**
 * streak.js
 * ------------------------------------------------------------
 * ストリーク画面: 現在/最高ストリーク、総達成回数、
 * 今月/累計の達成率を表示する。
 * ------------------------------------------------------------
 */

import { getState } from "../state.js";
import { subscribeStreak } from "../db/streaksRepo.js";
import { animateCountUp } from "../ui/counter.js";

let unsub = null;
let containerRef = null;

export async function mount(container) {
  containerRef = container;
  container.innerHTML = `
    <section class="screen">
      <div class="page-header"><h1>ストリーク</h1></div>

      <div class="card streak-hero">
        <span class="flame-icon">🔥</span>
        <span class="count-up" id="current-streak">0</span>
        <span class="streak-hero__label">現在の連続達成日数</span>
      </div>

      <div class="stat-grid">
        <div class="card stat-card">
          <span class="stat-card__value count-up" id="best-streak">0</span>
          <span class="stat-card__label">最高ストリーク</span>
        </div>
        <div class="card stat-card">
          <span class="stat-card__value count-up" id="total-count">0</span>
          <span class="stat-card__label">総達成回数</span>
        </div>
        <div class="card stat-card" style="grid-column:1/-1">
          <span class="stat-card__label">今月の達成率</span>
          <span class="stat-card__value" id="month-rate">0%</span>
          <div class="rate-bar"><div class="rate-bar__fill" id="month-rate-bar" style="width:0%"></div></div>
        </div>
        <div class="card stat-card" style="grid-column:1/-1">
          <span class="stat-card__label">累計達成率</span>
          <span class="stat-card__value" id="total-rate">0%</span>
          <div class="rate-bar"><div class="rate-bar__fill" id="total-rate-bar" style="width:0%"></div></div>
        </div>
      </div>
    </section>
  `;

  const { currentUser } = getState();
  unsub = subscribeStreak(currentUser.uid, (streak) => render(streak));
}

export function unmount() {
  unsub?.();
  containerRef = null;
}

function render(streak) {
  if (!containerRef || !streak) return;
  animateCountUp(containerRef.querySelector("#current-streak"), streak.current || 0);
  animateCountUp(containerRef.querySelector("#best-streak"), streak.best || 0);
  animateCountUp(containerRef.querySelector("#total-count"), streak.completedDays || 0);

  const monthPct = Math.round((streak.completionRateMonth || 0) * 100);
  const totalPct = Math.round((streak.completionRateTotal || 0) * 100);
  containerRef.querySelector("#month-rate").textContent = `${monthPct}%`;
  containerRef.querySelector("#month-rate-bar").style.width = `${monthPct}%`;
  containerRef.querySelector("#total-rate").textContent = `${totalPct}%`;
  containerRef.querySelector("#total-rate-bar").style.width = `${totalPct}%`;
}
