import test from "node:test";
import assert from "node:assert/strict";
import { DIRECTIONS, PHILOSOPHIES, TAGS, IDENTITIES } from "../js/game/data.js";
import { buildGame, finalProfile, identityFor } from "../js/game/engine.js";
import { ACTIVE_ROUTE } from "../js/game/route.js";

function play(sessionId, playerId, direction, philosophy, route = null) {
  const answers = [];
  let game = buildGame(sessionId, playerId, answers, route);
  let guard = 0;
  while (!game.completed && guard < 100) {
    guard += 1;
    const step = game.steps.find((item) => item.options.length > 0 && item.answer === null);
    if (!step) throw new Error("找不到可回答的步驟");
    let choice;
    if (step.kind === "direction") choice = direction;
    else if (step.kind === "philosophy") choice = philosophy;
    else if (step.allowed && step.allowed.length) choice = step.allowed[0];
    else choice = (step.index + direction + philosophy) % step.options.length;
    answers.push({ q_index: step.index, choice });
    game = buildGame(sessionId, playerId, answers, route);
  }
  assert.equal(game.completed, true);
  return { answers, game };
}

test("每個創業方向與理念都能走完整輪（完整版）", () => {
  let steps = 0;
  for (let direction = 0; direction < DIRECTIONS.length; direction += 1) {
    for (let philosophy = 0; philosophy < PHILOSOPHIES.length; philosophy += 1) {
      const result = play(`S-${direction}-${philosophy}`, `P-${direction}-${philosophy}`, direction, philosophy, null);
      assert.ok(result.game.steps.length >= 19, "一輪應該包含四個階段的事件與結算");
      steps += result.game.steps.length;
    }
  }
  assert.ok(steps > 0);
});

test("七種初始身分都抽得到，也都能走完整輪（完整版）", () => {
  const seen = new Set();
  for (let index = 0; index < 200 && seen.size < IDENTITIES.length; index += 1) {
    seen.add(identityFor("S", `P-${index}`).id);
  }
  assert.equal(seen.size, IDENTITIES.length);

  for (const identity of IDENTITIES) {
    let sessionId = "";
    let playerId = "";
    for (let index = 0; index < 1000; index += 1) {
      const candidate = `P-${index}`;
      if (identityFor("S-id", candidate).id === identity.id) {
        sessionId = "S-id";
        playerId = candidate;
        break;
      }
    }
    assert.ok(playerId, `找不到會抽到 ${identity.id} 的玩家代碼`);
    play(sessionId, playerId, 0, 0, null);
  }
});

test("推薦路線：9 步、開場鎖死、每題只開放 allowed 選項", () => {
  const route = ACTIVE_ROUTE;
  assert.ok(route, "目前應有啟用的推薦路線");

  const { game, answers } = play("S-route", "P-route", 0, 0, route);

  assert.equal(game.steps.length, 9, "推薦路線應為 3 步開場 + 6 個事件");
  assert.equal(game.steps[0].kind, "direction");
  assert.equal(game.steps[0].locked, true);
  assert.equal(game.steps[0].answer, DIRECTIONS.findIndex((d) => d.id === route.direction));
  assert.equal(game.steps[1].kind, "philosophy");
  assert.equal(game.steps[1].locked, true);
  assert.equal(game.steps[1].answer, PHILOSOPHIES.findIndex((p) => p.id === route.philosophy));
  assert.equal(game.steps[2].kind, "identity");
  assert.equal(game.steps[2].identity.id, route.identity);

  const eventSteps = game.steps.filter((step) => step.kind === "event");
  assert.equal(eventSteps.length, route.events.length);
  for (const step of eventSteps) {
    assert.equal(step.allowed.length, 2, `${step.eventId} 應開放 2 個選項`);
    assert.equal(step.dimmed.length, step.options.length - step.allowed.length);
    assert.ok(step.allowed.includes(step.answer), `${step.eventId} 的答案應落在 allowed 內`);
  }

  const profile = finalProfile("S-route", "P-route", answers, "小美", route);
  assert.ok(profile, "走完路線應能產出最終報告");
  assert.equal(profile.direction.id, route.direction);
  assert.equal(profile.philosophy.id, route.philosophy);
  assert.equal(profile.identity.id, route.identity);
});

test("推薦路線：未開放的選項不會被當成答案", () => {
  const route = ACTIVE_ROUTE;
  const firstEvent = route.events[0];
  const game = buildGame(
    "S-dim",
    "P-dim",
    [
      { q_index: 0, choice: DIRECTIONS.findIndex((d) => d.id === route.direction) },
      { q_index: 1, choice: PHILOSOPHIES.findIndex((p) => p.id === route.philosophy) },
      { q_index: 3, choice: firstEvent.allowed[0] === 0 ? 1 : 0 } // 塞一個 dimmed 的答案
    ],
    route
  );
  const step = game.steps[3];
  if (step.dimmed.includes(0)) {
    assert.equal(step.answer, null, "dimmed 選項的答案應被忽略");
  }
});

test("最終報告包含六個標籤與雙向媒合（完整版）", () => {
  const { answers } = play("S-sample", "P-sample", 0, 0, null);
  const profile = finalProfile("S-sample", "P-sample", answers, "小美", null);
  assert.equal(profile.companyName, "小美");
  assert.equal(profile.direction.name, DIRECTIONS[0].name);
  assert.equal(profile.philosophy.name, PHILOSOPHIES[0].name);
  assert.equal(profile.tags.length, TAGS.length);
  assert.equal(profile.tags.reduce((sum, tag) => sum + tag.count, 0) > 0, true);
  assert.ok(profile.designer && profile.designer.name);
  assert.ok(profile.designer.lookingFor, "設計師也要有自己正在找的條件");
  assert.match(profile.matchReason, /兩邊都選了對方/);
});

test("未完成的一輪不會產生最終報告", () => {
  const profile = finalProfile("S-empty", "P-empty", [], "小美", null);
  assert.equal(profile, null);
});
