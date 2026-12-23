/**
 * 開業模擬・手機
 *
 * 手機只顯示選項，故事與結果由大螢幕呈現；但最終報告會同步顯示在手機上。
 * 同一場只有最早加入的玩家可以操作，其他人是觀眾。
 */
import {
  fetchSession,
  joinPlayer,
  fetchPlayers,
  fetchAllAnswers,
  submitAnswer,
  subscribe
} from "./cloud.js";
import { makePlayerId } from "./state.js";
import { activePlayer } from "./players.js";
import { buildGame, finalProfile, optionLabel } from "../game/engine.js";
import { renderFinalReport } from "../game/report.js";

const PLAYER_KEY = "idc.game.player";
const ANSWER_MS = 30000;
const TIMER_TICK_MS = 100;
const $ = (id) => document.getElementById(id);

const els = {
  form: $("joinForm"),
  formEl: $("joinFormEl"),
  nickname: $("joinNickname"),
  joinBtn: $("joinBtn"),
  formHint: $("joinFormHint"),
  error: $("joinError"),
  wait: $("joinWait"),
  waitText: $("joinWaitText"),
  waitRole: $("joinWaitRole"),
  play: $("joinPlay"),
  meta: $("joinMeta"),
  role: $("joinRole"),
  timer: $("joinTimer"),
  timerBar: $("joinTimerBar"),
  options: $("joinOptions"),
  optionEls: [0, 1, 2, 3, 4, 5].map((index) => $(`joinOption${index}`)),
  answered: $("joinAnswered"),
  done: $("joinDone"),
  report: $("joinReport")
};

const sessionId = new URLSearchParams(window.location.search).get("s") || "";

const state = {
  sessionId,
  playerId: "",
  nickname: "",
  joined: false,
  session: null,
  players: [],
  answers: [],
  active: null,
  target: null,
  game: null,
  step: null,
  isActive: false,
  busy: false,
  unsubscribe: null,
  refreshTimer: null,
  timerId: null,
  pollId: null
};

function setError(message) {
  if (!els.error) return;
  els.error.textContent = message || "";
  els.error.hidden = !message;
}

function loadPlayer() {
  try {
    return JSON.parse(window.localStorage.getItem(PLAYER_KEY) || "null");
  } catch {
    return null;
  }
}

function savePlayer() {
  try {
    window.localStorage.setItem(
      PLAYER_KEY,
      JSON.stringify({
        sessionId: state.sessionId,
        playerId: state.playerId,
        nickname: state.nickname
      })
    );
  } catch {
    /* 無痕模式或儲存空間滿了也不影響本輪 */
  }
}

function teardown() {
  if (state.unsubscribe) {
    state.unsubscribe();
    state.unsubscribe = null;
  }
  if (state.refreshTimer) {
    clearTimeout(state.refreshTimer);
    state.refreshTimer = null;
  }
  if (state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
  if (state.pollId) {
    if (typeof window.clearInterval === "function") {
      window.clearInterval(state.pollId);
    }
    state.pollId = null;
  }
}

function startPolling() {
  if (state.pollId || typeof window.setInterval !== "function") return;
  state.pollId = window.setInterval(() => {
    if (!state.joined || state.busy) return;
    scheduleRefresh();
  }, 2000);
}

function clearTimer() {
  if (state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
}

function timerInfo() {
  const session = state.session;
  const step = state.step;
  if (
    !session ||
    session.status !== "question" ||
    !step ||
    !state.isActive ||
    !step.options ||
    !step.options.length ||
    step.answer !== null
  ) {
    return null;
  }

  const total =
    Number(session.q_duration_ms) > 0
      ? Number(session.q_duration_ms)
      : ANSWER_MS;
  const started = Date.parse(session.q_started_at || "");
  const startAt = Number.isFinite(started) ? started : Date.now();
  const remaining = Math.max(0, startAt + total - Date.now());
  return { total, remaining };
}

function renderTimer(info) {
  if (!els.timer) return;
  if (!info) {
    els.timer.hidden = true;
    els.timer.setAttribute("aria-valuenow", "0");
    if (els.timerBar) els.timerBar.style.width = "0%";
    return;
  }

  const percent = Math.max(
    0,
    Math.min(100, (info.remaining / info.total) * 100)
  );
  els.timer.hidden = false;
  els.timer.setAttribute("aria-valuenow", String(Math.round(percent)));
  if (els.timerBar) els.timerBar.style.width = `${percent}%`;
}

function tickTimer() {
  state.timerId = null;
  const info = timerInfo();
  renderTimer(info);
  if (info && info.remaining > 0) {
    state.timerId = setTimeout(tickTimer, Math.min(TIMER_TICK_MS, info.remaining));
  }
}

function scheduleTimer() {
  clearTimer();
  const info = timerInfo();
  renderTimer(info);
  if (!info || info.remaining <= 0) return;
  state.timerId = setTimeout(tickTimer, Math.min(TIMER_TICK_MS, info.remaining));
}

async function fetchGameState() {
  const [playersResult, answersResult] = await Promise.all([
    fetchPlayers(state.sessionId),
    fetchAllAnswers(state.sessionId)
  ]);
  if (playersResult.error) throw playersResult.error;
  if (answersResult.error) throw answersResult.error;

  state.players = playersResult.data || [];
  state.answers = answersResult.data || [];
  state.active = activePlayer(state.players);
  state.target = state.active || {
    id: state.playerId,
    nickname: state.nickname
  };
  state.isActive = Boolean(
    state.active && state.playerId && state.active.id === state.playerId
  );

  if (!state.target || !state.target.id) {
    state.game = null;
    state.step = null;
    return;
  }

  const targetAnswers = state.answers.filter(
    (answer) => answer.player_id === state.target.id
  );
  state.game = buildGame(state.sessionId, state.target.id, targetAnswers);

  const status = state.session && state.session.status;
  state.step =
    status === "question" || status === "reveal"
      ? state.game.steps[Number(state.session.q_index)] || null
      : null;
}

async function refreshCurrent() {
  if (!state.sessionId || !state.joined) return;
  const { data, error } = await fetchSession(state.sessionId);
  if (error) throw error;
  if (!data) throw new Error("找不到這個場次");

  state.session = data;
  await fetchGameState();
  render();
}

function scheduleRefresh() {
  if (!state.joined) return;
  if (state.refreshTimer) clearTimeout(state.refreshTimer);
  state.refreshTimer = setTimeout(async () => {
    state.refreshTimer = null;
    try {
      await refreshCurrent();
    } catch (error) {
      setError(error && error.message ? error.message : "讀取場次失敗");
    }
  }, 150);
}

async function startSession() {
  teardown();
  state.unsubscribe = subscribe(state.sessionId, scheduleRefresh);
  startPolling();
  await refreshCurrent();
}

async function onSubmit(event) {
  event.preventDefault();
  if (state.busy) return;

  const nickname = els.nickname.value.trim();
  if (!state.sessionId) {
    setError("缺少場次代碼，請從大螢幕掃 QR code 加入。");
    return;
  }
  if (!nickname) {
    setError("請先輸入名字。");
    els.nickname.focus();
    return;
  }

  state.busy = true;
  setError("");
  render();

  try {
    if (!state.playerId) state.playerId = makePlayerId();
    state.nickname = nickname;
    const { error } = await joinPlayer(state.sessionId, state.playerId, nickname);
    if (error) throw error;
    savePlayer();
    state.joined = true;
    await startSession();
  } catch (error) {
    setError(error && error.message ? error.message : "加入失敗");
  } finally {
    state.busy = false;
    render();
  }
}

async function choose(index) {
  if (!state.isActive || state.busy || !state.step) return;
  if (!state.step.options || !state.step.options[index]) return;
  if (state.step.answer !== null) return;
  if (state.step.dimmed && state.step.dimmed.includes(index)) return;

  state.busy = true;
  setError("");
  render();

  try {
    const result = await submitAnswer(
      state.sessionId,
      state.playerId,
      state.step.index,
      index,
      0,
      { correct: false, points: 0 }
    );
    if (result.error) throw result.error;
    await refreshCurrent();
  } catch (error) {
    setError(error && error.message ? error.message : "送出失敗");
  } finally {
    state.busy = false;
    render();
  }
}

function renderRole() {
  if (state.isActive) {
    return "你是本輪操作者。";
  }
  if (state.active) {
    return `本輪由 ${state.active.nickname || "玩家"} 操作，你可以一起看大螢幕。`;
  }
  return "等候玩家加入。";
}

function renderOptions(step) {
  const options = step.options || [];
  els.options.hidden = options.length === 0;

  for (let index = 0; index < els.optionEls.length; index += 1) {
    const button = els.optionEls[index];
    const item = button.parentElement;
    const option = options[index];
    button.classList.remove(
      "quiz-option--a",
      "quiz-option--b",
      "quiz-option--c",
      "quiz-option--d",
      "quiz-option--e",
      "quiz-option--f",
      "quiz-option--chosen"
    );

    if (!option) {
      item.hidden = true;
      button.disabled = true;
      button.querySelector(".quiz-option__label").textContent = "";
      continue;
    }

    item.hidden = false;
    button.classList.add(`quiz-option--${String.fromCharCode(97 + index)}`);
    button.querySelector(".quiz-option__label").textContent = optionLabel(step, option);
    const isDimmed =
      (step.dimmed && step.dimmed.includes(index)) ||
      (step.answer !== null && step.answer !== index);
    button.classList.toggle("quiz-option--chosen", step.answer === index);
    button.classList.toggle("is-dimmed", isDimmed && step.answer !== index);
    button.disabled =
      !state.isActive ||
      state.busy ||
      step.answer !== null ||
      (step.dimmed && step.dimmed.includes(index));
  }
}

function renderPlay() {
  const step = state.step;
  const steps = state.game ? state.game.steps : [];
  els.role.textContent = renderRole();

  if (!step) {
    els.meta.textContent = "";
    els.options.hidden = true;
    els.answered.textContent = "請看大螢幕。";
    clearTimer();
    renderTimer(null);
    return;
  }

  els.meta.textContent = `第 ${step.index + 1}／${steps.length} 步`;
  renderOptions(step);

  if (!step.options || !step.options.length) {
    els.answered.textContent = "請看大螢幕。";
  } else if (!state.isActive) {
    els.answered.textContent = "等候操作者選擇。";
  } else if (state.busy) {
    els.answered.textContent = "送出中…";
  } else if (step.locked) {
    els.answered.textContent = "本題已鎖定，請看大螢幕。";
  } else if (step.answer !== null) {
    els.answered.textContent = "已送出，請看大螢幕。";
  } else {
    els.answered.textContent = "選一個選項。";
  }
  scheduleTimer();
}

function renderDone() {
  const target = state.target;
  if (!target || !target.id || !state.game) {
    renderFinalReport(els.report, null);
    return;
  }

  const targetAnswers = state.answers.filter(
    (answer) => answer.player_id === target.id
  );
  const profile = finalProfile(
    state.sessionId,
    target.id,
    targetAnswers,
    target.nickname || ""
  );
  renderFinalReport(els.report, profile);
}

function render() {
  clearTimer();
  renderTimer(null);
  els.form.hidden = state.joined;
  els.wait.hidden = true;
  els.play.hidden = true;
  els.done.hidden = true;

  if (!state.joined) {
    els.joinBtn.disabled = state.busy || !state.sessionId;
    els.nickname.disabled = state.busy || !state.sessionId;
    return;
  }

  if (!state.session) {
    els.wait.hidden = false;
    els.waitText.textContent = "載入中…";
    els.waitRole.textContent = "";
    return;
  }

  const status = state.session.status || "lobby";
  if (status === "lobby") {
    els.wait.hidden = false;
    els.waitText.textContent = "等候大螢幕開始這一輪。";
    els.waitRole.textContent = renderRole();
  } else if (status === "question" || status === "reveal") {
    els.play.hidden = false;
    renderPlay();
  } else if (status === "ended") {
    els.done.hidden = false;
    renderDone();
  }
}

function bindEvents() {
  els.formEl.addEventListener("submit", onSubmit);
  for (let index = 0; index < els.optionEls.length; index += 1) {
    els.optionEls[index].addEventListener("click", () => choose(index));
  }
}

async function init() {
  bindEvents();
  if (typeof window.addEventListener === "function") {
    window.addEventListener("focus", () => {
      if (state.joined && !state.busy) refreshCurrent().catch(() => {});
    });
  }
  if (typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && state.joined && !state.busy) refreshCurrent().catch(() => {});
    });
  }

  if (!sessionId) {
    if (els.formHint) els.formHint.textContent = "請從大螢幕上的 QR code 進入。";
    setError("缺少場次代碼，請從大螢幕掃 QR code 加入。");
    els.nickname.disabled = true;
    els.joinBtn.disabled = true;
    render();
    return;
  }

  const saved = loadPlayer();
  if (saved && saved.sessionId === sessionId && saved.playerId) {
    state.playerId = saved.playerId;
    state.nickname = saved.nickname || "玩家";
    state.joined = true;
    render();

    try {
      const { error } = await joinPlayer(
        sessionId,
        state.playerId,
        state.nickname
      );
      if (error) throw error;
      await startSession();
    } catch (error) {
      state.joined = false;
      setError(error && error.message ? error.message : "讀取場次失敗");
      render();
    }
    return;
  }

  if (els.formHint) els.formHint.textContent = "手機只會出現選項，故事內容請看大螢幕。";
  render();
}

init();
