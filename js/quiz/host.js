/**
 * 大螢幕（quiz-host.html）：選擇活動 → 等候加入（QR、代碼、加入人數與名單）→
 * 開始活動（出題、讀條、票數）→ 公布答案 → 下一題 → 結束與排行榜。
 *
 * 資料會寫進 Supabase（quiz_sessions / quiz_players / quiz_answers），大螢幕與手機透過即時推送同步。
 */
import { QUESTIONS, normalizeStatus, rankPlayers, remainingMs } from "./state.js";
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
const STATUS_LABEL = { lobby: "等候中", question: "進行中", reveal: "公布答案", ended: "已結束" };

const els = {
  app: $("hostApp"),
  title: $("hostTitle"),
  session: $("hostSession"),
  home: $("hostHome"),
  homeEmpty: $("hostHomeEmpty"),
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
  joinNotice: $("hostJoinNotice"),
  roster: $("hostRoster"),
  startBtn: $("hostStartBtn"),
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
  status: null, // null = 在首頁選擇活動
  qIndex: -1,
  startedAt: null,
  durationMs: 15000,
  offsetMs: 0,
  players: [],
  answers: [],
  seenPlayers: new Set(),
  unsub: null,
  tick: null
};

const TICK_MS = 250;
const NOTICE_MS = 3200;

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
  const inSession = Boolean(state.sessionId) && s !== null;
  setHidden(els.home, inSession);
  setHidden(els.lobby, !inSession || s !== "lobby");
  setHidden(els.stage, s !== "question" && s !== "reveal");
  setHidden(els.board, s !== "reveal");
  setHidden(els.end, s !== "ended");
  setHidden(els.session, !inSession);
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

/** 等候畫面的名單：照加入順序列出名字。 */
function renderRoster() {
  els.roster.replaceChildren();
  const joined = [...state.players].sort((a, b) =>
    String(a.joined_at || "").localeCompare(String(b.joined_at || ""))
  );
  for (const player of joined) {
    const li = document.createElement("li");
    li.className = "quiz-roster-item";
    li.textContent = player.nickname || "玩家";
    els.roster.append(li);
  }
  els.roster.hidden = joined.length === 0;
}

/** 有新的人加入時，在名單上方彈出「○○ 加入了」。 */
function announceNewPlayers(players) {
  const fresh = players.filter((p) => !state.seenPlayers.has(p.id));
  for (const p of players) state.seenPlayers.add(p.id);
  if (!fresh.length) return;
  const names = fresh.map((p) => p.nickname || "玩家");
  els.joinNotice.textContent = `${names.join("、")} 加入了！`;
  els.joinNotice.hidden = false;
  els.joinNotice.classList.remove("quiz-join-notice--pop");
  // 重新觸發彈出動畫
  void els.joinNotice.offsetWidth;
  els.joinNotice.classList.add("quiz-join-notice--pop");
  if (state.noticeTimer) clearTimeout(state.noticeTimer);
  state.noticeTimer = setTimeout(() => {
    els.joinNotice.hidden = true;
  }, NOTICE_MS);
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
  renderRoster();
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
    // 第一次載入時只記錄已看到的人；之後才出現的算新加入，會彈出名字
    if (state.loaded) announceNewPlayers(state.players);
    else state.players.forEach((p) => state.seenPlayers.add(p.id));
    state.loaded = true;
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
  state.status = normalizeStatus(row.status);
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
function saveSessionId(sessionId) {
  try {
    localStorage.setItem(SESSION_KEY, sessionId);
  } catch {
    /* 忽略 */
  }
}

function clearNotice() {
  if (state.noticeTimer) clearTimeout(state.noticeTimer);
  state.noticeTimer = null;
  els.joinNotice.hidden = true;
  els.joinNotice.textContent = "";
}

/** 建立新活動（只建立，不會開始活動）。建立後停在等候畫面。 */
async function createActivity() {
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
  saveSessionId(data.id);
  await attachSession(data.id);
}

/** 接上一場活動，停留在它目前的狀態（lobby 就看到等候畫面）。 */
async function attachSession(sessionId) {
  showError("");
  clearNotice();
  state.sessionId = sessionId;
  state.status = "lobby";
  state.qIndex = -1;
  state.players = [];
  state.answers = [];
  state.seenPlayers = new Set();
  state.loaded = false;
  renderSessionInfo();
  if (state.unsub) state.unsub();
  state.unsub = subscribe(sessionId, scheduleRefresh);
  await refreshData();
  renderAll();
}

/** 等候畫面按「開始活動」：切到第一題，手機就會跳出題目。 */
async function startActivity() {
  if (!state.sessionId) return;
  await startNextQuestion();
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

/** 回到首頁：取消目前的場次，重新列出最近活動。 */
async function showHome() {
  if (state.unsub) {
    state.unsub();
    state.unsub = null;
  }
  if (state.tick) {
    clearInterval(state.tick);
    state.tick = null;
  }
  clearNotice();
  state.sessionId = null;
  state.status = null;
  state.qIndex = -1;
  state.players = [];
  state.answers = [];
  state.seenPlayers = new Set();
  state.loaded = false;
  renderAll();
  await renderRecentSessions();
}

async function renderRecentSessions() {
  els.sessionList.replaceChildren();
  const { data } = await listRecentSessions(6);
  for (const row of data) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-session-item";
    const label = document.createElement("span");
    label.textContent = `${row.id} · ${STATUS_LABEL[row.status] || row.status} · ${new Date(
      row.created_at
    ).toLocaleString()}`;
    const go = document.createElement("span");
    go.textContent = "進入";
    button.append(label, go);
    button.addEventListener("click", () => {
      attachSession(row.id);
    });
    els.sessionList.append(button);
  }
  els.homeEmpty.hidden = data.length > 0;
}

// ---- 事件 -------------------------------------------------------------------
els.createBtn.addEventListener("click", createActivity);
els.startBtn.addEventListener("click", startActivity);
els.reuseBtn.addEventListener("click", () => {
  const id = loadSavedSession();
  if (id) {
    attachSession(id);
  } else {
    showError("目前沒有可沿用的活動，先按「建立新活動」。");
  }
});
els.nextBtn.addEventListener("click", startNextQuestion);
els.revealBtn.addEventListener("click", goReveal);
els.endBtn.addEventListener("click", endActivity);
els.againBtn.addEventListener("click", () => {
  createActivity();
});

// 開啟頁面時停在首頁（選擇活動），不自動接回上一場；
// 想繼續上一場就按「沿用上一場」或從活動清單點選。
async function init() {
  if (!isConfigured()) {
    showError("Supabase 尚未載入，請確認網路後重新整理。");
    renderPanels();
    return;
  }
  renderPanels();
  await renderRecentSessions();
}

renderAll();
init();
