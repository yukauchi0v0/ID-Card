/**
 * 手機作答頁（quiz-join.html）：輸入暱稱 → 等待 → 每題讀條 + 四選一 → 總分。
 *
 * 活動代碼從網址的 ?session= 讀取（QR code 就是指向這裡）。
 * 大螢幕按下「下一題」後，這裡透過 Supabase 即時推送自動切換到下一題。
 */
import {
  QUESTIONS,
  scoreAnswer,
  remainingMs,
  rankPlayers,
  makePlayerId
} from "./state.js";
import {
  isConfigured,
  joinPlayer,
  fetchSession,
  fetchPlayers,
  fetchPlayer,
  fetchAnswers,
  submitAnswer,
  subscribe
} from "./cloud.js";

const $ = (id) => document.getElementById(id);
const PLAYER_KEY = "idc.quiz.player";
const SESSION_KEY = "idc.quiz.joinSession";
const TICK_MS = 200;

const els = {
  app: $("joinApp"),
  title: $("joinTitle"),
  form: $("joinForm"),
  nickname: $("joinNickname"),
  joinBtn: $("joinBtn"),
  formError: $("joinError"),
  wait: $("joinWait"),
  waitText: $("joinWaitText"),
  waitScore: $("joinScore"),
  question: $("joinQuestion"),
  meta: $("joinQuestionMeta"),
  text: $("joinQuestionText"),
  timerBar: $("joinTimerBar"),
  timerText: $("joinTimerText"),
  feedback: $("joinFeedback"),
  scoreNow: $("joinScoreNow"),
  done: $("joinDone"),
  finalScore: $("joinFinalScore"),
  finalCorrect: $("joinFinalCorrect"),
  finalRank: $("joinFinalRank"),
  status: $("joinStatus"),
  options: [0, 1, 2, 3].map((i) => $(`joinOption${i}`))
};

const state = {
  sessionId: null,
  playerId: null,
  nickname: "",
  player: null,
  status: "lobby",
  qIndex: -1,
  startedAt: null,
  durationMs: 15000,
  offsetMs: 0,
  players: [],
  answers: [],
  answered: false,
  tick: null,
  unsub: null
};

function setError(node, message) {
  node.textContent = message || "";
  node.hidden = !message;
}

function showStatus(message) {
  setError(els.status, message);
}

function readParams() {
  const params = new URLSearchParams(location.search);
  return { session: params.get("session") || "", nickname: params.get("name") || "" };
}

function loadPlayerId() {
  try {
    return localStorage.getItem(PLAYER_KEY);
  } catch {
    return null;
  }
}

function savePlayerId(id) {
  try {
    localStorage.setItem(PLAYER_KEY, id);
  } catch {
    /* 忽略 */
  }
}

function currentQuestion() {
  if (state.qIndex < 0 || state.qIndex >= QUESTIONS.length) return null;
  return QUESTIONS[state.qIndex];
}

function renderPanels() {
  const joined = Boolean(state.player);
  const s = state.status;
  els.form.hidden = joined || s !== "lobby";
  els.wait.hidden = !joined || s !== "lobby";
  els.question.hidden = !joined || (s !== "question" && s !== "reveal");
  els.done.hidden = !joined || s !== "ended";
  els.title.textContent = joined ? `嗨，${state.nickname}` : "加入問答";
}

function renderScore(node, player) {
  node.querySelector("strong").textContent = String(player?.score || 0);
}

function renderQuestion() {
  const question = currentQuestion();
  if (!question) return;
  els.meta.textContent = `第 ${state.qIndex + 1} / ${QUESTIONS.length} 題`;
  els.text.textContent = question.text;
  const mine = state.answers.find((row) => row.q_index === state.qIndex);
  state.answered = Boolean(mine);
  els.options.forEach((button, i) => {
    button.querySelector(".quiz-option__label").textContent = question.options[i] || "";
    button.disabled = state.answered || state.status !== "question";
    button.classList.toggle("quiz-option--chosen", Boolean(mine) && mine.choice === i);
    button.classList.remove("quiz-option--correct", "quiz-option--wrong");
    if (state.status === "reveal") {
      if (i === question.answer) button.classList.add("quiz-option--correct");
      if (mine && mine.choice === i && i !== question.answer) {
        button.classList.add("quiz-option--wrong");
      }
    }
  });
  if (state.status === "reveal" && mine) {
    els.feedback.hidden = false;
    els.feedback.textContent = mine.correct
      ? `答對了，+${mine.points} 分`
      : "答錯了，這題 0 分";
    els.feedback.classList.toggle("quiz-feedback--ok", mine.correct);
    els.feedback.classList.toggle("quiz-feedback--ng", !mine.correct);
  } else if (state.status === "reveal") {
    els.feedback.hidden = false;
    els.feedback.textContent = "時間到，這題沒有作答";
    els.feedback.classList.remove("quiz-feedback--ok");
    els.feedback.classList.add("quiz-feedback--ng");
  } else {
    els.feedback.hidden = true;
  }
}

function renderTimer() {
  const question = currentQuestion();
  if (!question || state.status !== "question") {
    const pct = state.status === "reveal" ? 100 : 0;
    els.timerBar.style.width = `${pct}%`;
    els.timerBar.parentElement.setAttribute("aria-valuenow", String(pct));
    els.timerText.textContent = state.status === "reveal" ? "時間到" : "—";
    return;
  }
  const left = remainingMs(
    { startedAt: state.startedAt, durationMs: state.durationMs },
    Date.now(),
    state.offsetMs
  );
  const pct = Math.max(0, Math.min(100, (left / state.durationMs) * 100));
  els.timerBar.style.width = `${pct}%`;
  els.timerBar.parentElement.setAttribute("aria-valuenow", String(Math.round(pct)));
  els.timerText.textContent = `${Math.ceil(left / 1000)} 秒`;
}

function renderAll() {
  renderPanels();
  renderScore(els.waitScore, state.player);
  renderScore(els.scoreNow, state.player);
  renderQuestion();
  renderTimer();
  if (state.status === "ended") renderDone();
}

function renderDone() {
  const player = state.player || { score: 0, correct_count: 0 };
  renderScore(els.finalScore, player);
  els.finalCorrect.textContent = `答對 ${player.correct_count || 0} 題（共 ${QUESTIONS.length} 題）`;
  const ranked = rankPlayers(state.players);
  const rank = ranked.findIndex((row) => row.id === state.playerId);
  els.finalRank.textContent = rank >= 0 ? `這場排名第 ${rank + 1} 名（共 ${ranked.length} 人）` : "";
}

function startTick() {
  if (state.tick) return;
  state.tick = setInterval(async () => {
    if (state.status !== "question") return;
    renderTimer();
    const left = remainingMs(
      { startedAt: state.startedAt, durationMs: state.durationMs },
      Date.now(),
      state.offsetMs
    );
    if (left <= 0) {
      if (state.tick) {
        clearInterval(state.tick);
        state.tick = null;
      }
      await refreshData();
    }
  }, TICK_MS);
}

function applySession(row) {
  state.status = row.status || "lobby";
  state.qIndex = typeof row.q_index === "number" ? row.q_index : -1;
  state.startedAt = row.q_started_at || null;
  state.durationMs = row.q_duration_ms || 15000;
  if (state.status === "question") startTick();
}

async function refreshAnswers() {
  if (!state.sessionId || state.qIndex < 0) {
    state.answers = [];
    return;
  }
  const res = await fetchAnswers(state.sessionId, state.qIndex);
  if (!res.error) state.answers = res.data;
}

async function refreshData() {
  if (!state.sessionId) return;
  const [sessionRes, playersRes] = await Promise.all([
    fetchSession(state.sessionId),
    fetchPlayers(state.sessionId)
  ]);
  if (sessionRes.error) {
    showStatus(`讀不到活動：${sessionRes.error.message}`);
  } else if (sessionRes.data) {
    applySession(sessionRes.data);
  }
  if (!playersRes.error) state.players = playersRes.data;
  if (state.playerId) {
    const mineRes = await fetchPlayer(state.playerId);
    if (!mineRes.error && mineRes.data) state.player = mineRes.data;
  }
  await refreshAnswers();
  renderAll();
}

let refreshQueued = false;
function scheduleRefresh() {
  if (refreshQueued) return;
  refreshQueued = true;
  setTimeout(async () => {
    refreshQueued = false;
    await refreshData();
  }, 300);
}

async function join() {
  setError(els.formError, "");
  const sessionId = state.sessionId;
  if (!sessionId) {
    setError(els.formError, "網址裡沒有活動代碼，請重新掃大螢幕上的 QR code。");
    return;
  }
  const nickname = els.nickname.value.trim();
  if (!nickname) {
    setError(els.formError, "請先輸入暱稱。");
    return;
  }
  if (!isConfigured()) {
    setError(els.formError, "Supabase 尚未載入，請確認網路後重新整理。");
    return;
  }
  if (!state.playerId) state.playerId = makePlayerId();
  const { data, error } = await joinPlayer(sessionId, state.playerId, nickname);
  if (error || !data) {
    setError(els.formError, `加入失敗：${error?.message || "未知錯誤"}`);
    return;
  }
  state.nickname = nickname;
  state.player = data;
  savePlayerId(state.playerId);
  try {
    localStorage.setItem(SESSION_KEY, sessionId);
  } catch {
    /* 忽略 */
  }
  if (state.unsub) state.unsub();
  state.unsub = subscribe(sessionId, scheduleRefresh);
  await refreshData();
}

async function choose(choice) {
  if (state.status !== "question" || state.answered || !state.player) return;
  const question = currentQuestion();
  if (!question) return;
  const left = remainingMs(
    { startedAt: state.startedAt, durationMs: state.durationMs },
    Date.now(),
    state.offsetMs
  );
  const elapsedMs = state.durationMs - left;
  const score = scoreAnswer(question, choice, elapsedMs);
  // 先鎖住按鈕，避免重複送出
  state.answered = true;
  els.options.forEach((button) => {
    button.disabled = true;
  });
  els.options[choice].classList.add("quiz-option--chosen");

  const { error } = await submitAnswer(
    state.sessionId,
    state.playerId,
    state.qIndex,
    choice,
    elapsedMs,
    score
  );
  if (error) {
    state.answered = false;
    els.options.forEach((button) => {
      button.disabled = false;
    });
    els.options[choice].classList.remove("quiz-option--chosen");
    showStatus(`送出失敗：${error.message}`);
    return;
  }
  await refreshData();
}

// ---- 事件 -------------------------------------------------------------------
els.joinBtn.addEventListener("click", join);
els.nickname.addEventListener("keydown", (event) => {
  if (event.key === "Enter") join();
});
els.options.forEach((button, i) => {
  button.addEventListener("click", () => choose(i));
});

async function init() {
  const params = readParams();
  state.sessionId = params.session;
  if (params.nickname) els.nickname.value = params.nickname;
  const savedId = loadPlayerId();
  if (savedId) state.playerId = savedId;

  if (!isConfigured()) {
    setError(els.formError, "Supabase 尚未載入，請確認網路後重新整理。");
  }
  if (!state.sessionId) {
    setError(els.formError, "網址裡沒有活動代碼，請重新掃大螢幕上的 QR code。");
    renderPanels();
    return;
  }

  // 曾在這場活動加入過，重新整理後直接接回
  if (state.playerId) {
    const mineRes = await fetchPlayer(state.playerId);
    if (!mineRes.error && mineRes.data && mineRes.data.session_id === state.sessionId) {
      state.player = mineRes.data;
      state.nickname = mineRes.data.nickname || state.nickname;
      state.unsub = subscribe(state.sessionId, scheduleRefresh);
    } else {
      state.playerId = null;
    }
  }
  renderPanels();
  await refreshData();
  renderAll();
}

init();
