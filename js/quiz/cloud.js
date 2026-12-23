/**
 * 開業模擬（沿用即時問答資料表）的 Supabase 讀寫。
 *
 * 全部使用 publishable key 匿名存取匿名（對應 supabase/migrations/20261222_live_quiz.sql）。
 * 每次寫入都 return 錯誤，讓畫面決定要不要提示，不在這裡 throw。
 */
import { getClient } from "../shared/supabase.js";

const TABLES = { sessions: "quiz_sessions", players: "quiz_players", answers: "quiz_answers" };

export function isConfigured() {
  return Boolean(getClient());
}

/** 建立一場活動，回傳活動代碼。 */
export async function createSession(title) {
  const client = getClient();
  if (!client) return { data: null, error: new Error("Supabase 未設定") };
  const { makeCode } = await import("./state.js");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = makeCode("LQ");
    const { error } = await client
      .from(TABLES.sessions)
      .insert({ id, title: title || "ID CARD 開業模擬", status: "lobby", q_index: -1 });
    if (!error) return { data: { id }, error: null };
    // 撞代碼就再產一次
    if (!String(error.message || "").includes("duplicate")) return { data: null, error };
  }
  return { data: null, error: new Error("無法產生活動代碼") };
}

export async function fetchSession(sessionId) {
  const client = getClient();
  if (!client) return { data: null, error: new Error("Supabase 未設定") };
  const { data, error } = await client.from(TABLES.sessions).select("*").eq("id", sessionId).maybeSingle();
  return { data, error };
}

export async function listRecentSessions(limit = 10) {
  const client = getClient();
  if (!client) return { data: [], error: new Error("Supabase 未設定") };
  const { data, error } = await client
    .from(TABLES.sessions)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return { data: data || [], error };
}

export async function updateSession(sessionId, patch) {
  const client = getClient();
  if (!client) return { data: null, error: new Error("Supabase 未設定") };
  const { data, error } = await client
    .from(TABLES.sessions)
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", sessionId)
    .select()
    .maybeSingle();
  return { data, error };
}

export async function joinPlayer(sessionId, playerId, nickname) {
  const client = getClient();
  if (!client) return { data: null, error: new Error("Supabase 未設定") };
  const now = new Date().toISOString();
  const { data, error } = await client
    .from(TABLES.players)
    .upsert(
      { id: playerId, session_id: sessionId, nickname, last_seen_at: now },
      { onConflict: "id" }
    )
    .select()
    .maybeSingle();
  return { data, error };
}

export async function fetchPlayers(sessionId) {
  const client = getClient();
  if (!client) return { data: [], error: new Error("Supabase 未設定") };
  const { data, error } = await client
    .from(TABLES.players)
    .select("*")
    .eq("session_id", sessionId)
    .order("score", { ascending: false });
  return { data: data || [], error };
}

export async function fetchPlayer(playerId) {
  const client = getClient();
  if (!client) return { data: null, error: new Error("Supabase 未設定") };
  const { data, error } = await client.from(TABLES.players).select("*").eq("id", playerId).maybeSingle();
  return { data, error };
}

export async function fetchAnswers(sessionId, qIndex) {
  const client = getClient();
  if (!client) return { data: [], error: new Error("Supabase 未設定") };
  const { data, error } = await client
    .from(TABLES.answers)
    .select("*")
    .eq("session_id", sessionId)
    .eq("q_index", qIndex);
  return { data: data || [], error };
}

/** 讀一整場的所有答案（開業模擬用：分支要一次看到所有選擇）。 */
export async function fetchAllAnswers(sessionId) {
  const client = getClient();
  if (!client) return { data: [], error: new Error("Supabase 未設定") };
  const { data, error } = await client
    .from(TABLES.answers)
    .select("*")
    .eq("session_id", sessionId)
    .order("q_index", { ascending: true });
  return { data: data || [], error };
}

/** 送出一題的答案並累加分數；回傳玩家最新的總分。 */
export async function submitAnswer(sessionId, playerId, qIndex, choice, elapsedMs, score) {
  const client = getClient();
  if (!client) return { data: null, error: new Error("Supabase 未設定") };
  const { error: answerError } = await client.from(TABLES.answers).insert({
    player_id: playerId,
    session_id: sessionId,
    q_index: qIndex,
    choice,
    correct: Boolean(score.correct),
    elapsed_ms: Math.round(elapsedMs),
    points: score.points
  });
  if (answerError) return { data: null, error: answerError };

  const { data: player, error: playerError } = await fetchPlayer(playerId);
  if (playerError || !player) return { data: null, error: playerError || new Error("找不到玩家") };

  const { data, error } = await client
    .from(TABLES.players)
    .update({
      score: (player.score || 0) + score.points,
      correct_count: (player.correct_count || 0) + (score.correct ? 1 : 0),
      last_seen_at: new Date().toISOString()
    })
    .eq("id", playerId)
    .select()
    .maybeSingle();
  return { data, error };
}

/** 每個資料表要用哪個欄位過濾：quiz_sessions 只有 id，其他表才有 session_id。 */
function filterSpec(sessionId) {
  return {
    [TABLES.sessions]: { column: "id", value: sessionId },
    [TABLES.players]: { column: "session_id", value: sessionId },
    [TABLES.answers]: { column: "session_id", value: sessionId }
  };
}

let subscriptionSeq = 0;

/**
 * 訂閱資料表變更；回傳一個取消訂閱的函式。
 * 名稱每次都不同，避免同一個主題名稱重複 subscribe 時 supabase-js 丟出
 * "cannot add postgres_changes callbacks after subscribe()"。
 */
export function subscribe(sessionId, onChange) {
  const client = getClient();
  if (!client) return () => {};
  subscriptionSeq += 1;
  const channel = client.channel(`quiz-${sessionId}-${Date.now()}-${subscriptionSeq}`);
  const filters = filterSpec(sessionId);
  for (const table of Object.values(TABLES)) {
    const { column, value } = filters[table];
    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table, filter: `${column}=eq.${value}` },
      onChange
    );
  }
  channel.subscribe();
  return () => {
    try {
      client.removeChannel(channel);
    } catch {
      /* 忽略 */
    }
  };
}
