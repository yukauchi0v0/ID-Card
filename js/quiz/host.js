/**
 * 大螢幕（quiz-host.html）：建立活動、顯示 QR、同步題目與票數、排行榜。
 *
 * 流程：開始活動 → 大家掃 QR 加入 → 下一題（開始讀條）→ 時間到或全員作答 → 公布答案 → 下一題 → 結束。
 * 資料會寫進 Supabase（quiz_sessions / quiz_players / quiz_answers），大螢幕與手機透過即時推送同步。
 */
import { QUESTIONS, rankPlayers, remainingMs } from "./state.js";
import {
  isConfigured,
  createSession,
  listRecentSessions,
  fetchSession,
  updateSession,
  fetchPlayers,
  fetchAnswers,
  subscribe
} from "./cloud.js";
import { renderQrSvg } from "./qr.js";

const $ = (id) => document.getElementById(id);
const SESSION_KEY = "idc.quiz.hostSession";

const els = {
  app: $("hostApp"),
  title: $("hostTitle"),
  session: $("hostSession"),
  lobby: $("hostLobby"),
  stage: $("hostStage"),
  board: $("hostBoard"),
  end: $("hostEnd"),
  hint: $("hostHint"),
  createBtn: $("hostCreateBtn"),
  reuseBtn: $("hostReuseBtn"),
  qr: $("hostQr"),
  code: $("hostCode"),
  joinUrl: $("hostJoinUrl"),
  playerCount: $("hostPlayerCount"),
  sessionList: $("hostSessionList"),
  meta: $("hostQuestionMeta"),
  question: $("stageHeading"),
  timerBar: $("hostTimerBar"),
  timerText: $("hostTimerText"),
  answered: $("hostAnsweredCount"),
  joined: $("hostJoinedCount"),
  nextBtn: $("hostNextBtn"),
  revealBtn: $("hostRevealBtn"),
  endBtn: $("hostEndBtn"),
  leaderboard: $("hostLeaderboard"),
  endBoard: $("hostEndBoard"),
  endSummary: $("hostEndSummary"),
  againBtn: $("hostAgainBtn"),
  error: $("hostError"),
  options: [0, 1, 2, 3].map((i) => ({
    root: $(`hostOption${i}`),
    label: $(`hostOption${i}`).querySelector(".quiz-option__label"),
    votes: $(`hostOption${i}`).querySelector(".quiz-option__votes")
  }))
};

let state = {
  sessionId: null,
  status: "lobby",
  qIndex: -1,
  startedAt: null,
  durationMs: 15000,
  offsetMs: 0,
  players: [],
  answers: [],
  unsub: null,
  tick: null
};

const TICK_MS = 250;

function setHidden(node, hidden) {
  node.hidden = Boolean(hidden);
}

function showError(message) {
  els.error.textContent = message || "";
  els.error.hidden = !message;
}

// ---- 畫面切換 ---------------------------------------------------------------
function renderPanels() {
  const s = state.status;
  setHidden(els.lobby, s !== "lobby");
  setHidden(els.stage, s !== "question" && s !== "reveal");
  setHidden(els.board, s !== "reveal");
  setHidden(els.end, s !== "ended");
  setHidden(els.session, !state.sessionId);
  // 作答中才需要「公布答案」；時間到時大螢幕會自動公布
  els.revealBtn.hidden = s !== "question";
}

function joinUrlFor(sessionId) {
  const base = new URL("quiz-join.html", location.href).href;
  return `${base}?session=${encodeURIComponent(sessionId)}`;
}

function renderSessionInfo() {
  if (!state.sessionId) return;
  els.session.textContent = `活動代碼 ${state.sessionId}`;
  els.session.hidden = false;
  els.code.textContent = state.sessionId;
  const url = joinUrlFor(state.sessionId);
  els.joinUrl.textContent = url;
  const svg = renderQrSvg(url);
  if (svg) els.qr.innerHTML = svg;
  els.qr.hidden = !svg;
}

function renderPlayerCount() {
  els.playerCount.textContent = String(state.players.length);
  els.joined.textContent = String(state.players.length);
}

// ---- 題目與票數 -------------------------------------------------------------
function currentQuestion() {
  if (state.qIndex < 0 || state.qIndex >= QUESTIONS.length) return null;
  return QUESTIONS[state.qIndex];
}

function renderQuestion() {
  const question = currentQuestion();
  if (!question) {
    els.meta.textContent = "";
    els.question.textContent = state.status === "reveal" ? "答案公布了" : "準備開始";
    return;
  }
  els.meta.textContent = `第 ${state.qIndex + 1} / ${QUESTIONS.length} 題`;
  els.question.textContent = question.text;
  const counts = countByChoice(state.answers);
  for (let i = 0; i < 4; i += 1) {
    const opt = els.options[i];
    opt.label.textContent = question.options[i] || "";
    opt.votes.textContent = `${counts[i]} 票`;
    opt.root.classList.toggle("quiz-option--correct", state.status === "reveal" && question.answer === i);
    opt.root.classList.remove("quiz-option--wrong");
  }
  els.answered.textContent = String(state.answers.length);
}

function countByChoice(answers) {
  const counts = [0, 0, 0, 0];
  for (const row of answers) {
    if (row.choice >= 0 && row.choice < 4) counts[row.choice] += 1;
  }
  return counts;
}

function renderTimer() {
  const question = currentQuestion();
  if (!question || state.status !== "question") {
    const revealPct = state.status === "reveal" ? 100 : 0;
    els.timerBar.style.width = `${revealPct}%`;
    els.timerBar.parentElement.setAttribute("aria-valuenow", String(revealPct));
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

function renderLeaderboard(targetEl = els.leaderboard) {
  targetEl.replaceChildren();
  const ranked = rankPlayers(state.players);
  const top = ranked.slice(0, 10);
  if (!top.length) {
    const li = document.createElement("li");
    li.textContent = "還沒有人加入";
    targetEl.append(li);
    return;
  }
  top.forEach((player, index) => {
    const li = document.createElement("li");
    const name = document.createElement("span");
    const rank = document.createElement("span");
    rank.className = "quiz-rank";
    rank.textContent = `#${index + 1}`;
    name.append(rank, document.createTextNode(player.nickname || "玩家"));
    const points = document.createElement("span");
    points.className = "quiz-points";
    points.textContent = `${player.score || 0} 分（答對 ${player.correct_count || 0}）`;
    li.append(name, points);
    targetEl.append(li);
  });
}

function renderAll() {
  renderPanels();
  renderPlayerCount();
  renderQuestion();
  renderTimer();
  renderLeaderboard();
}

// ---- 同步 -------------------------------------------------------------------
async function refreshData() {
  if (!state.sessionId) return;
  const [sessionRes, playersRes] = await Promise.all([
    fetchSession(state.sessionId),
    fetchPlayers(state.sessionId)
  ]);
  if (!sessionRes.error && sessionRes.data) {
    applySession(sessionRes.data);
  }
  if (!playersRes.error) {
    state.players = playersRes.data;
  }
  await refreshAnswers();
  renderAll();
}

async function refreshAnswers() {
  if (!state.sessionId || state.qIndex < 0) {
    state.answers = [];
    return;
  }
  const res = await fetchAnswers(state.sessionId, state.qIndex);
  if (!res.error) state.answers = res.data;
}

function applySession(row) {
  state.status = row.status || "lobby";
  state.qIndex = typeof row.q_index === "number" ? row.q_index : -1;
  state.startedAt = row.q_started_at || null;
  state.durationMs = row.q_duration_ms || 15000;
  if (state.status !== "question") {
    // 不在作答中就停止讀條，避免過期時間造成反覆觸發
    if (state.tick) {
      clearInterval(state.tick);
      state.tick = null;
    }
    return;
  }
  if (!state.tick) {
    startTick();
  }
}

function startTick() {
  if (state.tick) return;
  state.tick = setInterval(async () => {
    const question = currentQuestion();
    if (!question || state.status !== "question") return;
    renderTimer();
    const left = remainingMs(
      { startedAt: state.startedAt, durationMs: state.durationMs },
      Date.now(),
      state.offsetMs
    );
    if (left <= 0) {
      // 時間到：只由主持人大螢幕公布答案，其他裝置收到即時推送後自動跟上。
      // 先停掉讀條，等到 applySession 拿到新狀態（reveal）再決定要不要重開。
      if (state.status === "question") {
        if (state.tick) {
          clearInterval(state.tick);
          state.tick = null;
        }
        await goReveal();
      }
    }
  }, TICK_MS);
}

/** 即時推送每次收到變更都會觸發，合併成一輪刷新，避免連續打 Supabase。 */
let refreshQueued = false;
function scheduleRefresh() {
  if (refreshQueued) return;
  refreshQueued = true;
  setTimeout(async () => {
    refreshQueued = false;
    await refreshData();
    renderAll();
  }, 400);
}

// ---- 主持人動作 -------------------------------------------------------------
async function startActivity() {
  showError("");
  if (!isConfigured()) {
    showError("Supabase 尚未載入，請確認網路後重新整理。");
    return;
  }
  const { data, error } = await createSession("ID CARD 即時問答");
  if (error || !data) {
    showError(`建立活動失敗：${error?.message || "未知錯誤"}`);
    return;
  }
  try {
    localStorage.setItem(SESSION_KEY, data.id);
  } catch {
    /* 忽略 */
  }
  await attachSession(data.id);
}

async function attachSession(sessionId) {
  state.sessionId = sessionId;
  state.status = "lobby";
  state.qIndex = -1;
  state.players = [];
  state.answers = [];
  renderSessionInfo();
  if (state.unsub) state.unsub();
  state.unsub = subscribe(sessionId, scheduleRefresh);
  await refreshData();
  renderAll();
}

async function startNextQuestion() {
  if (!state.sessionId) return;
  const nextIndex = state.qIndex + 1;
  if (nextIndex >= QUESTIONS.length) {
    await endActivity();
    return;
  }
  const durationMs = QUESTIONS[nextIndex].durationMs || 15000;
  showError("");
  const { error } = await updateSession(state.sessionId, {
    status: "question",
    q_index: nextIndex,
    q_started_at: new Date().toISOString(),
    q_duration_ms: durationMs
  });
  if (error) {
    showError(`切換題目失敗：${error.message}`);
    return;
  }
  await refreshData();
}

async function goReveal() {
  if (!state.sessionId || state.status !== "question") return;
  const { error } = await updateSession(state.sessionId, { status: "reveal" });
  if (error) {
    showError(`公布答案失敗：${error.message}`);
    return;
  }
  await refreshData();
}

async function endActivity() {
  if (!state.sessionId) return;
  const { error } = await updateSession(state.sessionId, { status: "ended" });
  if (error) {
    showError(`結束活動失敗：${error.message}`);
    return;
  }
  await refreshData();
  renderEndSummary();
}

function renderEndSummary() {
  const ranked = rankPlayers(state.players);
  els.endSummary.textContent = ranked.length
    ? `共 ${ranked.length} 人參加，最高分 ${ranked[0].score || 0} 分。`
    : "沒有人參加。";
  renderLeaderboard(els.endBoard);
  renderLeaderboard(els.leaderboard);
}

function loadSavedSession() {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

async function renderRecentSessions() {
  els.sessionList.replaceChildren();
  const { data } = await listRecentSessions(5);
  for (const row of data) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-session-item";
    const label = document.createElement("span");
    label.textContent = `${row.id} · ${row.status} · ${new Date(row.created_at).toLocaleString()}`;
    const reuse = document.createElement("span");
    reuse.textContent = "沿用";
    button.append(label, reuse);
    button.addEventListener("click", () => {
      attachSession(row.id);
    });
    els.sessionList.append(button);
  }
}

// ---- 事件 -------------------------------------------------------------------
els.createBtn.addEventListener("click", startActivity);
els.reuseBtn.addEventListener("click", () => {
  const id = state.sessionId || loadSavedSession();
  if (id) {
    attachSession(id);
  } else {
    showError("目前沒有可沿用的活動，先按「開始活動」。");
  }
});
els.nextBtn.addEventListener("click", startNextQuestion);
els.revealBtn.addEventListener("click", goReveal);
els.endBtn.addEventListener("click", endActivity);
els.againBtn.addEventListener("click", () => {
  attachSession(state.sessionId);
});

// 開啟頁面時：沿用上一個活動（重新整理後接回原本場次）
async function init() {
  if (!isConfigured()) {
    showError("Supabase 尚未載入，請確認網路後重新整理。");
    renderPanels();
    return;
  }
  const saved = loadSavedSession();
  if (saved) {
    const res = await fetchSession(saved);
    if (!res.error && res.data) {
      await attachSession(saved);
      renderAll();
      return;
    }
  }
  renderPanels();
  renderRecentSessions();
}

renderAll();
init();
