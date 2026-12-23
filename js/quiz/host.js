/**
 * 開業模擬・大螢幕
 *
 * 一輪只有最早加入的玩家能操作；大螢幕負責顯示故事、選項與最後的媒合結果。
 * 每一次狀態變更都只更新 quiz_sessions；手機與大螢幕都即時訂閱同一場。
 */
import {
  createSession,
  fetchSession,
  listRecentSessions,
  updateSession,
  fetchPlayers,
  fetchAllAnswers,
  submitAnswer,
  subscribe
} from "./cloud.js";
import { activePlayer } from "./players.js";
import { buildGame, finalProfile, optionLabel, optionDetail } from "../game/engine.js";
import { renderFinalReport } from "../game/report.js";

const DEFAULT_TITLE = "ID CARD 開業模擬";
const ANSWER_MS = 30000;
const INFO_MS = 8000;
const REVEAL_MS = 3000;
const TIMER_TICK_MS = 100;
const $ = (id) => document.getElementById(id);

const els = {
  title: $("hostTitle"),
  sessionCode: $("hostSession"),
  home: $("hostHome"),
  hint: $("hostHint"),
  sessionList: $("hostSessionList"),
  homeEmpty: $("hostHomeEmpty"),
  createBtn: $("hostCreateBtn"),
  reuseBtn: $("hostReuseBtn"),
  lobby: $("hostLobby"),
  qr: $("hostQr"),
  code: $("hostCode"),
  joinUrl: $("hostJoinUrl"),
  playerCount: $("hostPlayerCount"),
  notice: $("hostJoinNotice"),
  roster: $("hostRoster"),
  startBtn: $("hostStartBtn"),
  stage: $("hostStage"),
  questionMeta: $("hostQuestionMeta"),
  playerBadge: $("hostPlayerBadge"),
  stepper: $("hostStepper"),
  stageHeading: $("stageHeading"),
  narrative: $("hostNarrative"),
  identity: $("hostIdentity"),
  identityName: $("hostIdentityName"),
  identityDesc: $("hostIdentityDesc"),
  timer: $("hostTimer"),
  timerBar: $("hostTimerBar"),
  timerText: $("hostTimerText"),
  options: $("hostOptions"),
  optionEls: [0, 1, 2, 3, 4, 5].map((index) => $(`hostOption${index}`)),
  answered: $("hostAnswered"),
  endBtn: $("hostEndBtn"),
  end: $("hostEnd"),
  report: $("hostReport"),
  againBtn: $("hostAgainBtn"),
  error: $("hostError")
};

const state = {
  session: null,
  sessions: [],
  players: [],
  answers: [],
  active: null,
  game: null,
  step: null,
  busy: false,
  unsubscribe: null,
  refreshTimer: null,
  qrUrl: "",
  timerId: null,
  autoBusy: false,
  revealKey: "",
  pollId: null
};

function setError(message) {
  if (!els.error) return;
  els.error.textContent = message || "";
  els.error.hidden = !message;
}

function statusLabel(status) {
  if (status === "lobby") return "等候中";
  if (status === "question") return "進行中";
  if (status === "ended") return "已結束";
  return status || "";
}

function joinUrl(sessionId) {
  const url = new URL("quiz-join.html", window.location.href);
  url.searchParams.set("s", sessionId);
  return url.toString();
}

function rememberUrl(sessionId) {
  if (!window.history || !window.history.replaceState) return;
  const url = new URL(window.location.href);
  if (sessionId) url.searchParams.set("s", sessionId);
  else url.searchParams.delete("s");
  window.history.replaceState(null, "", url.toString());
}

function syncControls() {
  els.createBtn.disabled = state.busy;
  els.reuseBtn.disabled = state.busy || !state.sessions.length;
  els.startBtn.disabled =
    state.busy || !state.session || state.session.status !== "lobby" || !state.active;

  els.endBtn.disabled = state.busy;
  els.againBtn.disabled = state.busy;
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
  if (state.pollId) {
    if (typeof window.clearInterval === "function") {
      window.clearInterval(state.pollId);
    }
    state.pollId = null;
  }
  clearTimer();
}

function startPolling() {
  if (state.pollId || typeof window.setInterval !== "function") return;
  state.pollId = window.setInterval(() => {
    if (!state.session || state.busy) return;
    scheduleRefresh();
  }, 2000);
}

function refreshOnWake() {
  if (!state.session || state.busy) return;
  refreshCurrent().catch((error) => {
    setError(error && error.message ? error.message : "讀取場次失敗");
  });
}

async function fetchGameState(sessionId) {
  const [playersResult, answersResult] = await Promise.all([
    fetchPlayers(sessionId),
    fetchAllAnswers(sessionId)
  ]);
  if (playersResult.error) throw playersResult.error;
  if (answersResult.error) throw answersResult.error;

  state.players = playersResult.data || [];
  state.answers = answersResult.data || [];
  state.active = activePlayer(state.players);

  if (!state.active) {
    state.game = null;
    return;
  }

  const ownAnswers = state.answers.filter((answer) => answer.player_id === state.active.id);
  state.game = buildGame(sessionId, state.active.id, ownAnswers);
}

async function refreshCurrent() {
  if (!state.session) return;
  const id = state.session.id;
  const { data, error } = await fetchSession(id);
  if (error) throw error;
  if (!data) throw new Error("找不到這個場次");
  if (!state.session || state.session.id !== id) return;

  state.session = data;
  await fetchGameState(id);
  render();
}

function scheduleRefresh() {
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

function stepDuration(step) {
  if (!step || !step.options || !step.options.length) return INFO_MS;
  if (step.locked) return INFO_MS;
  return ANSWER_MS;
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
  if (!session || session.status !== "question" || !step) return null;

  const hasOptions = step.options.length > 0 && !step.locked;
  const hasAnswer = hasOptions && step.answer !== null;
  if (hasAnswer && Number(session.q_duration_ms) !== REVEAL_MS) {
    // 等 syncRevealPhase 把這一輪的計時切成 reveal 階段。
    return null;
  }

  const total = Number(session.q_duration_ms) > 0
    ? Number(session.q_duration_ms)
    : stepDuration(step);
  const parsed = Date.parse(session.q_started_at || "");
  const startedAt = Number.isFinite(parsed) ? parsed : Date.now();
  const remaining = Math.max(0, startedAt + total - Date.now());
  const kind = hasAnswer ? "reveal" : hasOptions ? "answer" : "info";
  return { total, remaining, kind };
}

function renderTimer(info) {
  if (!els.timer) return;
  if (!info) {
    els.timer.hidden = true;
    if (els.timerText) els.timerText.hidden = true;
    if (els.timerBar) els.timerBar.style.width = "0%";
    return;
  }

  els.timer.hidden = false;
  if (els.timerText) els.timerText.hidden = false;
  const percentage = info.total > 0
    ? Math.max(0, Math.min(100, (info.remaining / info.total) * 100))
    : 0;
  if (els.timerBar) els.timerBar.style.width = `${percentage}%`;
  els.timer.setAttribute("aria-valuenow", String(Math.round(percentage)));
  const seconds = Math.ceil(info.remaining / 1000);
  if (els.timerText) {
    els.timerText.textContent =
      info.kind === "answer"
        ? `作答時間：${seconds} 秒`
        : info.kind === "reveal"
          ? `答案已送出，${seconds} 秒後自動換題`
          : `${seconds} 秒後自動換題`;
  }
}

function scheduleTimer() {
  clearTimer();
  const info = timerInfo();
  renderTimer(info);
  if (!info) return;

  if (info.remaining <= 0) {
    state.timerId = setTimeout(handleTimeout, 0);
    return;
  }
  state.timerId = setTimeout(tickTimer, Math.min(TIMER_TICK_MS, info.remaining));
}

function tickTimer() {
  state.timerId = null;
  if (!state.session || state.session.status !== "question" || !state.step) return;
  const info = timerInfo();
  if (!info) {
    renderTimer(null);
    return;
  }
  renderTimer(info);
  if (info.remaining <= 0) {
    state.timerId = setTimeout(handleTimeout, 0);
    return;
  }
  state.timerId = setTimeout(tickTimer, Math.min(TIMER_TICK_MS, info.remaining));
}

async function advanceStep() {
  const step = state.step;
  if (!step || !state.game) throw new Error("找不到目前的步驟");

  const isLast = step.index === state.game.steps.length - 1;
  if (isLast) {
    if (!state.game.completed) throw new Error("這一輪還沒有完成");
    const { error } = await updateSession(state.session.id, { status: "ended" });
    if (error) throw error;
    await refreshCurrent();
    return;
  }

  const next = state.game.steps[step.index + 1];
  if (!next) throw new Error("找不到下一步");
  const { error } = await updateSession(state.session.id, {
    status: "question",
    q_index: step.index + 1,
    q_started_at: new Date().toISOString(),
    q_duration_ms: stepDuration(next)
  });
  if (error) throw error;
  await refreshCurrent();
}

async function handleTimeout() {
  state.timerId = null;
  if (!state.session || state.session.status !== "question" || !state.step) return;
  if (state.autoBusy) return;
  if (state.busy) {
    state.timerId = setTimeout(handleTimeout, TIMER_TICK_MS);
    return;
  }

  state.autoBusy = true;
  try {
    const step = state.step;
    if (step.options.length > 0 && step.answer === null) {
      if (!state.active) throw new Error("目前沒有操作者");
      const fallbackChoice =
        step.allowed && step.allowed.length ? step.allowed[0] : 0;
      const result = await submitAnswer(
        state.session.id,
        state.active.id,
        step.index,
        fallbackChoice,
        Number(state.session.q_duration_ms) || ANSWER_MS,
        { correct: false, points: 0 }
      );
      if (result.error && !String(result.error.message || "").includes("duplicate")) {
        throw result.error;
      }
      await refreshCurrent();
    } else {
      await advanceStep();
    }
  } catch (error) {
    setError(error && error.message ? error.message : "自動換題失敗");
  } finally {
    state.autoBusy = false;
  }
}

async function syncRevealPhase(step) {
  if (!state.session || !step) return;
  if (step.locked) return;
  if (!step.options.length || step.answer === null) return;
  if (Number(state.session.q_duration_ms) === REVEAL_MS) return;

  const key = `${state.session.id}:${step.index}`;
  if (state.revealKey === key) return;
  state.revealKey = key;

  try {
    const { error } = await updateSession(state.session.id, {
      q_started_at: new Date().toISOString(),
      q_duration_ms: REVEAL_MS
    });
    if (error) throw error;
    await refreshCurrent();
  } catch (error) {
    state.revealKey = "";
    setError(error && error.message ? error.message : "讀取作答結果失敗");
  }
}

async function loadHome() {
  const { data, error } = await listRecentSessions(8);
  if (error) throw error;
  state.sessions = data || [];
}

async function openSession(sessionId) {
  teardown();
  const { data, error } = await fetchSession(sessionId);
  if (error) throw error;
  if (!data) throw new Error("找不到這個場次");

  state.session = data;
  await fetchGameState(sessionId);
  state.unsubscribe = subscribe(sessionId, scheduleRefresh);
  startPolling();
  rememberUrl(sessionId);
  render();
}

async function withBusy(work) {
  if (state.busy) return;
  state.busy = true;
  setError("");
  syncControls();
  try {
    await work();
  } catch (error) {
    setError(error && error.message ? error.message : "操作失敗");
  } finally {
    state.busy = false;
    render();
  }
}

function renderQr(url) {
  if (state.qrUrl === url) return;
  state.qrUrl = url;
  els.qr.replaceChildren();

  if (typeof window.qrcode !== "function") {
    els.notice.textContent = "QR code 產生失敗，請直接開右側網址。";
    return;
  }

  const qr = window.qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const count = qr.getModuleCount();
  const cell = 8;
  const size = count * cell;
  const rects = [];
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) {
        rects.push(`<rect x="${col * cell}" y="${row * cell}" width="${cell}" height="${cell}"/>`);
      }
    }
  }
  els.qr.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="320" height="320" role="img" aria-label="加入場次的 QR code"><rect width="${size}" height="${size}" fill="#ffffff"/><g fill="#101418">${rects.join("")}</g></svg>`;
}

function renderHome() {
  state.step = null;
  state.game = null;
  state.session = null;
  state.qrUrl = "";
  clearTimer();
  renderTimer(null);
  rememberUrl(null);

  els.title.textContent = DEFAULT_TITLE;
  els.sessionCode.hidden = true;
  els.home.hidden = false;
  els.lobby.hidden = true;
  els.stage.hidden = true;
  els.end.hidden = true;
  els.homeEmpty.hidden = state.sessions.length > 0;

  els.sessionList.replaceChildren();
  for (const session of state.sessions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-session-item";

    const title = document.createElement("span");
    title.textContent = session.title || DEFAULT_TITLE;
    const meta = document.createElement("span");
    meta.textContent = `${session.id} · ${statusLabel(session.status)}`;
    button.append(title, meta);
    button.addEventListener("click", () => {
      withBusy(() => openSession(session.id));
    });
    els.sessionList.append(button);
  }

  syncControls();
}

function renderRoster() {
  els.roster.replaceChildren();
  const sorted = [...state.players].sort((a, b) => {
    const byTime = String(a.joined_at || "").localeCompare(String(b.joined_at || ""));
    if (byTime !== 0) return byTime;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });

  for (const player of sorted) {
    const item = document.createElement("li");
    item.className = "quiz-roster-item";
    const role = state.active && player.id === state.active.id ? "（操作者）" : "（觀眾）";
    item.textContent = `${player.nickname || "玩家"}${role}`;
    els.roster.append(item);
  }
}

function renderLobby() {
  const session = state.session;
  const url = joinUrl(session.id);
  els.code.textContent = session.id;
  els.joinUrl.textContent = url;
  els.playerCount.textContent = String(state.players.length);
  renderQr(url);
  renderRoster();

  if (!state.players.length) {
    els.notice.textContent = "等候玩家加入";
  } else if (state.active) {
    els.notice.textContent =
      state.players.length === 1
        ? `已加入：${state.active.nickname || "玩家"}`
        : `本輪由 ${state.active.nickname || "玩家"} 操作，其他人可以一起看大螢幕`;
  } else {
    els.notice.textContent = "";
  }
}

function renderStepper(step) {
  const items = [
    { id: 0, name: "開業準備", startIndex: 0, endIndex: 2 },
    ...(state.game ? state.game.stages : [])
  ];
  els.stepper.replaceChildren();

  for (const item of items) {
    const element = document.createElement("li");
    element.className = "game-stepper__item";
    element.textContent = item.name;

    if (step.stage === item.id) {
      element.classList.add("is-current");
      element.setAttribute("aria-current", "step");
    } else if (step.index > item.endIndex) {
      element.classList.add("is-done");
    }
    els.stepper.append(element);
  }
}

function renderOptions(step) {
  const options = step.options || [];
  els.options.hidden = options.length === 0;
  els.options.dataset.count = String(options.length);

  for (let index = 0; index < els.optionEls.length; index += 1) {
    const li = els.optionEls[index];
    const option = options[index];
    li.classList.remove(
      "quiz-option--a",
      "quiz-option--b",
      "quiz-option--c",
      "quiz-option--d",
      "quiz-option--e",
      "quiz-option--f",
      "is-chosen",
      "is-dimmed"
    );

    if (!option) {
      li.hidden = true;
      continue;
    }

    li.hidden = false;
    li.classList.add(`quiz-option--${String.fromCharCode(97 + index)}`);
    li.querySelector(".quiz-option__label").textContent = optionLabel(step, option);
    const hint = optionDetail(step, option);
    const hintEl = li.querySelector(".quiz-option__hint");
    hintEl.textContent = hint;
    hintEl.hidden = !hint;

    const dimmed =
      (step.dimmed && step.dimmed.includes(index)) ||
      (step.answer !== null && step.answer !== index);
    if (step.answer === index) li.classList.add("is-chosen");
    else if (dimmed) li.classList.add("is-dimmed");

    li.querySelector(".quiz-option__votes").textContent =
      step.answer === index ? "玩家選擇" : dimmed ? "本路線未開放" : "";
  }
}

function renderStage() {
  const steps = state.game ? state.game.steps : [];
  const step = steps[Number(state.session.q_index)];
  state.step = step || null;

  if (!step) {
    state.step = null;
    els.questionMeta.textContent = "";
    els.playerBadge.textContent = "";
    els.stageHeading.textContent = "找不到這一步";
    els.narrative.hidden = true;
    els.identity.hidden = true;
    els.options.hidden = true;
    els.answered.textContent = "";
    els.stepper.replaceChildren();
    clearTimer();
    renderTimer(null);
    setError("找不到目前的步驟，請重新建立場次。");
    syncControls();
    return;
  }

  setError("");
  els.questionMeta.textContent = [
    step.kicker || "",
    `第 ${step.index + 1}／${steps.length} 步`
  ]
    .filter(Boolean)
    .join("　·　");
  els.playerBadge.textContent = state.active
    ? `操作者：${state.active.nickname || "玩家"}`
    : "";

  renderStepper(step);
  els.stageHeading.textContent = step.title || "";
  els.narrative.textContent = step.narrative || "";
  els.narrative.hidden = !step.narrative;

  const hasIdentity = step.kind === "identity" && step.identity;
  els.identity.hidden = !hasIdentity;
  if (hasIdentity) {
    els.identityName.textContent = step.identity.name || "";
    els.identityDesc.textContent = step.identity.description || "";
  }

  renderOptions(step);

  if (!step.options.length) {
    els.answered.textContent =
      step.kind === "identity" ? "初始身分已抽出，請看大螢幕。" : "";
  } else if (step.locked && step.answer !== null) {
    els.answered.textContent = `本路線已鎖定：${optionLabel(step, step.options[step.answer])}`;
  } else if (step.answer === null) {
    els.answered.textContent = "玩家還沒選擇";
  } else {
    els.answered.textContent = `玩家已選擇 ${String.fromCharCode(65 + step.answer)}`;
  }

  if (step.options.length > 0 && step.answer !== null) {
    void syncRevealPhase(step);
  }
  syncControls();
  scheduleTimer();
}

function renderEnd() {
  const active = state.active;
  if (active) {
    const ownAnswers = state.answers.filter((answer) => answer.player_id === active.id);
    const profile = finalProfile(
      state.session.id,
      active.id,
      ownAnswers,
      active.nickname || ""
    );
    renderFinalReport(els.report, profile);
  } else {
    renderFinalReport(els.report, null);
  }
  syncControls();
}

function render() {
  if (!state.session) {
    renderHome();
    return;
  }

  const session = state.session;
  els.title.textContent = session.title || DEFAULT_TITLE;
  els.sessionCode.textContent = `場次代碼：${session.id}`;
  els.sessionCode.hidden = false;
  els.home.hidden = true;

  const status = session.status || "lobby";
  if (status !== "question") {
    state.step = null;
    clearTimer();
    renderTimer(null);
  }

  els.lobby.hidden = status !== "lobby";
  els.stage.hidden = status !== "question";
  els.end.hidden = status !== "ended";

  if (status === "lobby") renderLobby();
  else if (status === "question") renderStage();
  else if (status === "ended") renderEnd();
  else {
    els.stage.hidden = false;
    renderStage();
  }
  syncControls();
}

function bindEvents() {
  els.createBtn.addEventListener("click", () => {
    withBusy(async () => {
      const { data, error } = await createSession(DEFAULT_TITLE);
      if (error) throw error;
      await openSession(data.id);
    });
  });

  els.reuseBtn.addEventListener("click", () => {
    withBusy(async () => {
      const last = state.sessions[0];
      if (!last) return;
      if (last.status !== "ended") {
        await openSession(last.id);
        return;
      }
      const { data, error } = await createSession(last.title || DEFAULT_TITLE);
      if (error) throw error;
      await openSession(data.id);
    });
  });

  els.startBtn.addEventListener("click", () => {
    withBusy(async () => {
      if (!state.active) throw new Error("目前沒有玩家加入");
      const first = state.game && state.game.steps[0];
      state.revealKey = "";
      const { error } = await updateSession(state.session.id, {
        status: "question",
        q_index: 0,
        q_started_at: new Date().toISOString(),
        q_duration_ms: stepDuration(first)
      });
      if (error) throw error;
      await refreshCurrent();
    });
  });

  els.endBtn.addEventListener("click", () => {
    if (state.busy) return;
    const confirmed =
      typeof window.confirm !== "function" || window.confirm("要結束這一輪嗎？");
    if (!confirmed) return;
    withBusy(async () => {
      const { error } = await updateSession(state.session.id, { status: "ended" });
      if (error) throw error;
      await refreshCurrent();
    });
  });

  els.againBtn.addEventListener("click", () => {
    withBusy(async () => {
      const title = (state.session && state.session.title) || DEFAULT_TITLE;
      const { data, error } = await createSession(title);
      if (error) throw error;
      await openSession(data.id);
    });
  });
}

async function init() {
  bindEvents();
  if (typeof window.addEventListener === "function") {
    window.addEventListener("focus", refreshOnWake);
  }
  if (typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshOnWake();
    });
  }
  const saved = new URLSearchParams(window.location.search).get("s");
  renderHome();

  if (saved) {
    withBusy(async () => {
      try {
        await openSession(saved);
      } catch (error) {
        await loadHome();
        throw error;
      }
    });
  } else {
    withBusy(loadHome);
  }
}

init();
