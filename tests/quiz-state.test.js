/**
 * 即時問答的純運算測試：題庫、計分、排名、票數、讀條與代碼。
 * 不需要瀏覽器。
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  QUESTIONS,
  OPTION_LETTERS,
  scoreAnswer,
  rankPlayers,
  countVotes,
  normalizeStatus,
  remainingMs,
  makeCode,
  makePlayerId
} from "../js/quiz/state.js";

test("題庫每一題都有四個選項，答案在範圍內", () => {
  assert.ok(QUESTIONS.length >= 3);
  for (const question of QUESTIONS) {
    assert.equal(question.options.length, OPTION_LETTERS.length, question.id);
    assert.ok(question.answer >= 0 && question.answer < question.options.length, question.id);
    assert.ok(question.durationMs > 0, question.id);
    assert.ok(question.text.length > 0, question.id);
  }
});

test("答對的題目，答得越快分數越高", () => {
  const question = { answer: 1, durationMs: 15000 };
  const fast = scoreAnswer(question, 1, 0);
  const slow = scoreAnswer(question, 1, 14000);
  assert.equal(fast.correct, true);
  assert.equal(slow.correct, true);
  assert.ok(fast.points > slow.points);
  assert.equal(fast.points, 1000);
  assert.ok(slow.points >= 500);
});

test("答錯或超時得 0 分", () => {
  const question = { answer: 1, durationMs: 15000 };
  assert.deepEqual(scoreAnswer(question, 0, 1000), { correct: false, points: 0 });
  assert.deepEqual(scoreAnswer(question, 1, 16000), { correct: true, points: 0 });
});

test("排名先比分數、再比答對題數", () => {
  const players = [
    { id: "a", score: 900, correct_count: 1, joined_at: "2026-12-22T01:00:00Z" },
    { id: "b", score: 1500, correct_count: 2, joined_at: "2026-12-22T01:01:00Z" },
    { id: "c", score: 1500, correct_count: 3, joined_at: "2026-12-22T01:02:00Z" }
  ];
  const ranked = rankPlayers(players);
  assert.deepEqual(ranked.map((p) => p.id), ["c", "b", "a"]);
  assert.equal(players[0].id, "a", "不改原本陣列");
});

test("票數只計算 0..3 的選項", () => {
  const votes = countVotes([
    { choice: 0 },
    { choice: 0 },
    { choice: 2 },
    { choice: 9 },
    { choice: -1 }
  ]);
  assert.deepEqual(votes, [2, 0, 1, 0]);
});

test("狀態只接受四種值", () => {
  assert.equal(normalizeStatus("question"), "question");
  assert.equal(normalizeStatus("ended"), "ended");
  assert.equal(normalizeStatus("???"), "lobby");
});

test("讀條時間依開始時間與伺服器偏移計算", () => {
  const startedAt = "2026-12-22T01:00:00.000Z";
  const startMs = Date.parse(startedAt);
  const question = { startedAt, durationMs: 15000 };
  assert.equal(remainingMs(question, startMs), 15000);
  assert.equal(remainingMs(question, startMs + 5000), 10000);
  assert.equal(remainingMs(question, startMs + 99000), 0);
  // 手機時鐘比伺服器慢 2 秒（offset = 本機 - 伺服器 = -2000）：
  // 本機顯示開始當下（startMs - 2000）應該還是滿的 15 秒
  assert.equal(remainingMs(question, startMs - 2000, -2000), 15000);
  assert.equal(remainingMs(question, startMs + 3000, -2000), 14000);
});

test("活動代碼與玩家代碼格式正確", () => {
  const code = makeCode();
  assert.match(code, /^LQ-[A-Z2-9]{2}-[A-Z2-9]{4}$/);
  const id = makePlayerId();
  assert.match(id, /^[a-z2-9]{12}$/);
  assert.notEqual(makePlayerId(), makePlayerId());
});

test("quiz 頁面沒有 inline style/script，id 不重複", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const file of ["quiz-host.html", "quiz-join.html"]) {
    const html = await readFile(file, "utf8");
    assert.equal(/<style[\s>]/i.test(html), false, file + " has inline style");
    assert.equal(/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), false, file + " has inline script");
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    assert.deepEqual([...new Set(duplicates)], [], file + " has duplicate ids");
  }
});

test("quiz 頁面與腳本用到的 id 都存在", async () => {
  const { readFile } = await import("node:fs/promises");
  const cases = [
    { html: "quiz-host.html", script: "js/quiz/host.js" },
    { html: "quiz-join.html", script: "js/quiz/join.js" }
  ];
  for (const { html: htmlFile, script } of cases) {
    const html = await readFile(htmlFile, "utf8");
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
    const source = await readFile(script, "utf8");
    const refs = [...source.matchAll(/\$\("([^"]+)"\)|byId\("([^"]+)"\)/g)].map(
      (match) => match[1] || match[2]
    );
    const missing = refs.filter((id) => !ids.has(id));
    assert.deepEqual(missing, [], `${script} refers to missing ids in ${htmlFile}`);
  }
});
