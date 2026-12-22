/* ==========================================================================
   把組員的即時問答（Supabase 的 quiz_* 資料表）接到小鎮上
   - 直接用組員寫好的 js/quiz/cloud.js 讀資料，後端或連線設定一改，這裡跟著改
   - 網址參數：
       ?session=活動代碼   跟著某一場活動
       ?live               自動跟著最新的一場活動
       （都沒有）           示範模式，用假資料
   - 每位玩家答完 QUESTION_MAP 裡的題目，就輪到他在電視上「開公司」
   ========================================================================== */
import { subscribe, fetchSession, listRecentSessions, fetchPlayers } from "../js/quiz/cloud.js";
import { getClient } from "../js/shared/supabase.js";
import { QUESTION_MAP, nameOf, matchDesigner } from "./config.js";

const qs = new URLSearchParams(location.search);
const LIVE = qs.has("session") || qs.has("live");
const LAST_Q = Math.max(...QUESTION_MAP.map((m) => m.q));

function waitTown() { return new Promise((r) => { const t = () => (window.town ? r(window.town) : setTimeout(t, 100)); t(); }); }

async function start() {
  if (!LIVE) return;
  const town = await waitTown();
  const client = getClient();
  if (!client) { console.warn("Supabase 尚未載入，維持示範模式"); return; }

  let sessionId = qs.get("session");
  if (!sessionId) { const { data } = await listRecentSessions(1); sessionId = data[0] && data[0].id; }
  if (!sessionId) { console.warn("找不到活動"); return; }
  const { data: session } = await fetchSession(sessionId);
  if (!session) { console.warn("找不到活動", sessionId); return; }

  const players = new Map();   // id → { nickname, no, answers: {q: choice}, done }
  const queue = [];
  let playing = false, counter = 0;

  const toCompany = (pl) => {
    const p = { name: nameOf(pl), floors: 1 + (pl.no % 3) };
    for (const m of QUESTION_MAP) { const c = pl.answers[m.q]; p[m.key] = m.options[c] ?? m.options[0]; }
    p.designer = matchDesigner(p, town.zoneOf);
    return p;
  };
  const ready = (pl) => QUESTION_MAP.every((m) => pl.answers[m.q] !== undefined);

  async function playNext() {
    if (playing || !queue.length) return;
    playing = true;
    const pl = queue.shift(), p = toCompany(pl), gap = 2600, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    while (town.busy()) await wait(500);
    town.start({ boss: `第 ${pl.no} 號老闆`, name: p.name });
    for (const m of [...QUESTION_MAP].sort((a, b) => a.step - b.step)) { await wait(gap); town.step(m.step, { [m.key]: p[m.key], floors: p.floors }); }
    await wait(gap); town.finish({ designer: p.designer });
    await wait(9500);
    playing = false; playNext();
  }
  function touch(row) {
    if (!players.has(row.id)) players.set(row.id, { id: row.id, nickname: row.nickname, no: ++counter, answers: {}, done: false });
    const pl = players.get(row.id); pl.nickname = row.nickname || pl.nickname; return pl;
  }
  function onAnswer(row) {
    const pl = players.get(row.player_id); if (!pl) return;
    pl.answers[row.q_index] = row.choice;
    if (!pl.done && ready(pl)) { pl.done = true; queue.push(pl); playNext(); }
  }

  // 已經玩完的人：直接蓋在小鎮上（不播動畫）
  const { data: rows } = await fetchPlayers(sessionId);
  const { data: ans } = await client.from("quiz_answers").select("*").eq("session_id", sessionId);
  rows.forEach(touch);
  (ans || []).forEach((a) => { const pl = players.get(a.player_id); if (pl) pl.answers[a.q_index] = a.choice; });
  for (const pl of players.values()) if (ready(pl)) { pl.done = true; town.instant(toCompany(pl)); }

  subscribe(sessionId, (ev) => {
    const row = ev.new || {};
    if (ev.table === "quiz_players" && row.id) touch(row);
    if (ev.table === "quiz_answers" && row.player_id) { if (!players.has(row.player_id)) touch({ id: row.player_id }); onAnswer(row); }
  });
  console.info("電視展示：已連上活動", sessionId, "，最後一題是第", LAST_Q + 1, "題");
}
start();
