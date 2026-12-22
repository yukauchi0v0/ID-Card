/**
 * 即時問答的雲端讀寫測試：用假的 supabase-js（tests/mocks/supabase.js）驗證
 * 整場流程送出的欄位與更新內容，不需要連線。
 */
import test from "node:test";
import assert from "node:assert/strict";
import { __reset, __channelLog, createClient } from "./mocks/supabase.js";

// cloud.js → shared/supabase.js 在瀏覽器裡會讀 window.supabase；
// 這裡先準備 window 與 in-memory localStorage，再動態載入。
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key)
};
globalThis.window = { supabase: { createClient } };

const cloud = await import("../js/quiz/cloud.js");
const state = await import("../js/quiz/state.js");

test("建立活動 → 加入玩家 → 送答案 → 分數累加 → 結束", async () => {
  __reset();
  const created = await cloud.createSession("測試活動");
  assert.equal(created.error, null);
  const sessionId = created.data.id;
  assert.match(sessionId, /^LQ-[A-Z2-9]{2}-[A-Z2-9]{4}$/);

  const playerId = "abcdefghijkl";
  const joined = await cloud.joinPlayer(sessionId, playerId, "小明");
  assert.equal(joined.error, null);
  assert.equal(joined.data.nickname, "小明");
  assert.equal(joined.data.score, 0);

  // 開始第一題
  const started = await cloud.updateSession(sessionId, {
    status: "question",
    q_index: 0,
    q_started_at: new Date().toISOString(),
    q_duration_ms: 15000
  });
  assert.equal(started.error, null);
  assert.equal(started.data.status, "question");
  assert.equal(started.data.q_index, 0);

  // 答第 1 題（正解是 0），答對並在 3 秒內送出
  const question = state.QUESTIONS[0];
  const score = state.scoreAnswer(question, 0, 3000);
  assert.equal(score.correct, true);
  const submitted = await cloud.submitAnswer(sessionId, playerId, 0, 0, 3000, score);
  assert.equal(submitted.error, null);
  assert.equal(submitted.data.score, score.points);
  assert.equal(submitted.data.correct_count, 1);

  // 同一題不能重複送
  const again = await cloud.submitAnswer(sessionId, playerId, 0, 0, 1000, score);
  assert.ok(again.error, "重複作答應該被主鍵擋下");

  // 公布答案後看票數
  await cloud.updateSession(sessionId, { status: "reveal" });
  const answers = await cloud.fetchAnswers(sessionId, 0);
  assert.equal(answers.data.length, 1);
  assert.deepEqual(state.countVotes(answers.data), [1, 0, 0, 0]);

  // 排行榜
  const players = await cloud.fetchPlayers(sessionId);
  assert.equal(players.data.length, 1);
  assert.equal(players.data[0].correct_count, 1);

  // 結束
  const ended = await cloud.updateSession(sessionId, { status: "ended" });
  assert.equal(ended.data.status, "ended");

  // 即時訂閱有收到變更
  let changes = 0;
  const unsub = cloud.subscribe(sessionId, () => {
    changes += 1;
  });
  await cloud.updateSession(sessionId, { status: "lobby" });
  assert.ok(changes > 0);
  unsub();
});

test("查不到活動時回傳 null 而不是丟錯", async () => {
  __reset();
  const res = await cloud.fetchSession("LQ-NO-TABLE");
  assert.equal(res.error, null);
  assert.equal(res.data, null);
});

test("subscribe 用 quiz_sessions.id 過濾，且重複訂閱不會撞名", () => {
  __reset();
  const unsub1 = cloud.subscribe("LQ-AB-CD23", () => {});
  const unsub2 = cloud.subscribe("LQ-AB-CD23", () => {});
  const log = __channelLog();
  assert.equal(log.length, 2);
  assert.notEqual(log[0].name, log[1].name, "兩次訂閱要用不同 channel 名稱");
  const sessionsFilter = log[0].filters.find((f) => f.table === "quiz_sessions");
  assert.equal(sessionsFilter.filter, "id=eq.LQ-AB-CD23");
  const playersFilter = log[0].filters.find((f) => f.table === "quiz_players");
  assert.equal(playersFilter.filter, "session_id=eq.LQ-AB-CD23");
  assert.ok(log.every((r) => r.subscribed), "每個 channel 都要 subscribe");
  unsub1();
  unsub2();
});

test("答錯不加分", async () => {
  __reset();
  const created = await cloud.createSession("測試活動");
  const sessionId = created.data.id;
  const playerId = "zzzzzzzzzzzz";
  await cloud.joinPlayer(sessionId, playerId, "錯錯");
  const score = state.scoreAnswer(state.QUESTIONS[0], 1, 1000);
  assert.equal(score.correct, false);
  const submitted = await cloud.submitAnswer(sessionId, playerId, 0, 1, 1000, score);
  assert.equal(submitted.data.score, 0);
  assert.equal(submitted.data.correct_count, 0);
});
