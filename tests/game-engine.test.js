import test from "node:test";
import assert from "node:assert/strict";
import { DIRECTIONS, PHILOSOPHIES, TAGS, IDENTITIES } from "../js/game/data.js";
import { buildGame, finalProfile, identityFor } from "../js/game/engine.js";

function play(sessionId, playerId, direction, philosophy) {
  const answers = [];
  let game = buildGame(sessionId, playerId, answers);
  let guard = 0;
  while (!game.completed && guard < 100) {
    guard += 1;
    const step = game.steps.find((item) => item.options.length > 0 && item.answer === null);
    if (!step) throw new Error("找不到可回答的步驟");
    let choice;
    if (step.kind === "direction") choice = direction;
    else if (step.kind === "philosophy") choice = philosophy;
    else choice = (step.index + direction + philosophy) % step.options.length;
    answers.push({ q_index: step.index, choice });
    game = buildGame(sessionId, playerId, answers);
  }
  assert.equal(game.completed, true);
  return { answers, game };
}

test("每個創業方向與理念都能走完整輪", () => {
  let steps = 0;
  for (let direction = 0; direction < DIRECTIONS.length; direction += 1) {
    for (let philosophy = 0; philosophy < PHILOSOPHIES.length; philosophy += 1) {
      const result = play(`S-${direction}-${philosophy}`, `P-${direction}-${philosophy}`, direction, philosophy);
      assert.ok(result.game.steps.length >= 19, "一輪應該包含四個階段的事件與結算");
      steps += result.game.steps.length;
    }
  }
  assert.ok(steps > 0);
});

test("七種初始身分都抽得到，也都能走完整輪", () => {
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
    play(sessionId, playerId, 0, 0);
  }
});

test("最終報告包含六個標籤與雙向媒合", () => {
  const { answers } = play("S-sample", "P-sample", 0, 0);
  const profile = finalProfile("S-sample", "P-sample", answers, "小美");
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
  const profile = finalProfile("S-empty", "P-empty", [], "小美");
  assert.equal(profile, null);
});
