// 開業模擬：把「玩家答案」變成完整的公司歷程。
// 全部都是純函式；大螢幕與手機用同一份答案即可算出同一個畫面。
import { TAGS, DIRECTIONS, PHILOSOPHIES, IDENTITIES, STAGES, EVENTS } from "./data.js";
import { DESIGNERS } from "./designers.js";
import { ACTIVE_ROUTE } from "./route.js";

export const SETUP_STEPS = 3;

export function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function toAnswerMap(answers) {
  const map = new Map();
  if (!answers) return map;
  if (answers instanceof Map) {
    for (const [key, value] of answers) map.set(Number(key), Number(value));
    return map;
  }
  if (Array.isArray(answers)) {
    for (const answer of answers) {
      if (!answer) continue;
      map.set(Number(answer.q_index), Number(answer.choice));
    }
    return map;
  }
  for (const [key, value] of Object.entries(answers)) {
    map.set(Number(key), Number(value));
  }
  return map;
}

function validChoice(value, length) {
  return Number.isInteger(value) && value >= 0 && value < length ? value : null;
}

export function identityFor(sessionId, playerId) {
  if (!playerId) return null;
  const index = hashString(`${sessionId}|${playerId}|identity`) % IDENTITIES.length;
  return IDENTITIES[index];
}

// 事件 11：初始身分留下的事件優先；其次是第二階段固定事件留下的事件。
const TRIGGERS_11 = [
  { id: "11-A", identity: "genius", when: [{ eventId: "special-genius", choice: 2 }] },
  { id: "11-B", identity: "investor", when: [{ eventId: "special-investor", choice: 0 }] },
  { id: "11-C", identity: "debt", when: [{ eventId: "special-debt", choice: 3 }] },
  { id: "11-D", identity: "viral", when: [{ eventId: "special-viral", choice: 3 }] },
  { id: "11-E", identity: "heritage", when: [{ eventId: "special-heritage", choice: 2 }] },
  { id: "11-F", identity: "interns", when: [{ eventId: "special-interns", choice: 2 }] },
  { id: "11-G", identity: "subsidy", when: [{ eventId: "special-subsidy", choice: 2 }] },
  { id: "11-H", when: [{ eventId: "e5", choice: 0 }] },
  { id: "11-I", when: [{ eventId: "e6", choice: 0 }] },
  { id: "11-J", when: [{ eventId: "e7", choice: 0 }] }
];

// 事件 14：從第三階段（與更早）留下的事件再長出來。
const TRIGGERS_14 = [
  { id: "14-A", kind: "identity", whenAny: [{ eventId: "11-A", choice: 3 }] },
  { id: "14-B", kind: "fixed", whenAny: [{ eventId: "11-I", choice: 2 }] },
  { id: "14-C", kind: "fixed", whenAny: [{ eventId: "11-H", choice: 2 }] },
  {
    id: "14-D",
    kind: "identity",
    whenAny: [
      { eventId: "11-E", choice: 0 },
      { eventId: "11-E", choice: 2 }
    ]
  },
  { id: "14-E", kind: "identity", whenAny: [{ eventId: "special-interns", choice: 2 }] },
  { id: "14-F", kind: "identity", whenAny: [{ eventId: "11-G", choice: 2 }] },
  { id: "14-G", kind: "fixed", whenAny: [{ eventId: "11-J", choice: 2 }] }
];

function pick(list, seed) {
  return list[hashString(seed) % list.length];
}

export function selectConditional11(identity, choices, seed = "") {
  const identityId = typeof identity === "string" ? identity : identity && identity.id;
  const candidates = TRIGGERS_11.filter((trigger) => {
    if (trigger.identity && trigger.identity !== identityId) return false;
    return trigger.when.every((rule) => choices[rule.eventId] === rule.choice);
  });
  const identityMatches = candidates.filter((trigger) => Boolean(trigger.identity));
  const fixedMatches = candidates.filter((trigger) => !trigger.identity);
  const pool = identityMatches.length ? identityMatches : fixedMatches;
  return pool.length ? pick(pool, `${seed}|11`).id : null;
}

export function selectConditional14(choices, seed = "") {
  const candidates = TRIGGERS_14.filter((trigger) =>
    trigger.whenAny.some((rule) => choices[rule.eventId] === rule.choice)
  );
  const identityMatches = candidates.filter((trigger) => trigger.kind === "identity");
  const fixedMatches = candidates.filter((trigger) => trigger.kind === "fixed");
  const pool = identityMatches.length ? identityMatches : fixedMatches;
  return pool.length ? pick(pool, `${seed}|14`).id : null;
}

export function optionLabel(step, option) {
  if (!step || !option) return "";
  if (step.kind === "direction" || step.kind === "philosophy") return option.name;
  return option.text;
}

export function optionDetail(step, option) {
  if (!step || !option) return "";
  if (step.kind === "direction") return option.description || "";
  if (step.kind === "philosophy") return option.text || "";
  return option.hint || "";
}

export function buildGame(sessionId, playerId, answers, route = ACTIVE_ROUTE) {
  const map = toAnswerMap(answers);
  const steps = [];
  const stages = [];

  let directionIndex;
  let philosophyIndex;
  let identity;

  if (route) {
    directionIndex = DIRECTIONS.findIndex((item) => item.id === route.direction);
    philosophyIndex = PHILOSOPHIES.findIndex((item) => item.id === route.philosophy);
    identity = IDENTITIES.find((item) => item.id === route.identity) || null;
    if (directionIndex < 0) directionIndex = null;
    if (philosophyIndex < 0) philosophyIndex = null;
  } else {
    directionIndex = validChoice(map.get(0), DIRECTIONS.length);
    philosophyIndex = validChoice(map.get(1), PHILOSOPHIES.length);
    identity = identityFor(sessionId, playerId);
  }

  const direction = directionIndex === null ? null : DIRECTIONS[directionIndex];
  const philosophy = philosophyIndex === null ? null : PHILOSOPHIES[philosophyIndex];

  function allExcept(length, chosen) {
    const result = [];
    for (let index = 0; index < length; index += 1) {
      if (index !== chosen) result.push(index);
    }
    return result;
  }

  const locked = Boolean(route);

  steps.push({
    index: 0,
    kind: "direction",
    stage: 0,
    title: "選擇創業方向",
    kicker: "開業準備 · 第一步",
    narrative: locked
      ? "本路線已為你鎖定創業方向。"
      : "你想開一間什麼樣的公司？",
    options: DIRECTIONS,
    answer: directionIndex,
    locked,
    dimmed: locked ? allExcept(DIRECTIONS.length, directionIndex) : []
  });
  steps.push({
    index: 1,
    kind: "philosophy",
    stage: 0,
    title: "選擇核心理念",
    kicker: "開業準備 · 第二步",
    narrative: locked
      ? "本路線已為你鎖定核心理念。"
      : "你的公司相信什麼？",
    options: PHILOSOPHIES,
    answer: philosophyIndex,
    locked,
    dimmed: locked ? allExcept(PHILOSOPHIES.length, philosophyIndex) : []
  });
  steps.push({
    index: 2,
    kind: "identity",
    stage: 0,
    title: "隨機抽取身分",
    kicker: "開業準備 · 第三步",
    narrative: identity
      ? "每個創辦人都有自己的起點。\n\n你的初始身分是："
      : "等玩家加入後，系統會抽出初始身分。",
    options: [],
    answer: null,
    identity,
    locked
  });

  function addStage(stageId, eventIds) {
    const stage = STAGES.find((item) => item.id === stageId);
    const startIndex = steps.length;
    eventIds.forEach((eventId, position) => {
      const event = EVENTS[eventId];
      if (!event) throw new Error(`找不到事件：${eventId}`);
      const index = steps.length;
      steps.push({
        index,
        kind: "event",
        stage: stageId,
        stageName: stage.name,
        stageTitle: stage.title,
        stagePos: position,
        stageLength: eventIds.length,
        isLastOfStage: position === eventIds.length - 1,
        eventId,
        number: event.number,
        kicker: event.kicker,
        title: event.title,
        narrative: event.narrative,
        options: event.options,
        answer: validChoice(map.get(index), event.options.length)
      });
    });
    stages.push({
      id: stageId,
      name: stage.name,
      title: stage.title,
      events: eventIds,
      startIndex,
      endIndex: steps.length - 1
    });
  }

  function addSettlement(stageId) {
    const stage = STAGES.find((item) => item.id === stageId);
    if (!stage || !stage.settlement) return;
    steps.push({
      index: steps.length,
      kind: "settlement",
      stage: stageId,
      stageName: stage.name,
      stageTitle: stage.title,
      kicker: stage.settlement.kicker,
      title: stage.settlement.headline,
      narrative: stage.settlement.body.join("\n\n"),
      settlement: stage.settlement,
      options: [],
      answer: null
    });
  }

  function eventChoices() {
    const choices = {};
    for (const step of steps) {
      if (step.kind === "event" && step.answer !== null) choices[step.eventId] = step.answer;
    }
    return choices;
  }

  function stageComplete(stageId) {
    const eventSteps = steps.filter((step) => step.kind === "event" && step.stage === stageId);
    return eventSteps.length > 0 && eventSteps.every((step) => step.answer !== null);
  }

  if (route) {
    // 推薦路線：只跑指定事件，跳過結算與條件觸發，保持故事線不中斷。
    route.events.forEach((item, position) => {
      const event = EVENTS[item.id];
      if (!event) throw new Error(`找不到事件：${item.id}`);
      const allowed = (item.allowed || []).filter(
        (index) => Number.isInteger(index) && index >= 0 && index < event.options.length
      );
      const dimmed = event.options
        .map((_, index) => index)
        .filter((index) => !allowed.includes(index));
      const rawAnswer = validChoice(map.get(steps.length), event.options.length);
      const index = steps.length;
      steps.push({
        index,
        kind: "event",
        stage: "route",
        stageName: route.name,
        stageTitle: route.name,
        stagePos: position,
        stageLength: route.events.length,
        isLastOfStage: position === route.events.length - 1,
        eventId: item.id,
        number: event.number,
        kicker: event.kicker,
        title: event.title,
        narrative: event.narrative,
        options: event.options,
        allowed,
        dimmed,
        answer: allowed.includes(rawAnswer) ? rawAnswer : null
      });
    });
    stages.push({
      id: "route",
      name: route.name,
      title: route.name,
      events: route.events.map((item) => item.id),
      startIndex: SETUP_STEPS,
      endIndex: steps.length - 1
    });
  } else {
    if (direction) {
      addStage(1, ["e1", direction.eventId, "e3", "e4"]);
      addSettlement(1);
    }
    if (direction && identity) {
      addStage(2, ["e5", "e6", "e7", identity.eventId]);
      addSettlement(2);
    }
    if (direction && identity && stageComplete(2)) {
      const conditional = selectConditional11(identity, eventChoices(), `${sessionId}|${playerId}`);
      addStage(3, ["e8", "e9", "e10", ...(conditional ? [conditional] : [])]);
      addSettlement(3);
    }
    if (direction && identity && stageComplete(3)) {
      const conditional = selectConditional14(eventChoices(), `${sessionId}|${playerId}`);
      addStage(4, ["e12", "e13", ...(conditional ? [conditional] : [])]);
    }
  }

  const choicesByEvent = {};
  const tagCounts = {};
  for (const tag of TAGS) tagCounts[tag.name] = 0;
  for (const step of steps) {
    if (step.kind !== "event" || step.answer === null) continue;
    const option = step.options[step.answer];
    choicesByEvent[step.eventId] = step.answer;
    for (const name of option.tags) {
      tagCounts[name] = (tagCounts[name] || 0) + 1;
    }
  }

  const eventSteps = steps.filter((step) => step.kind === "event");
  const completed = eventSteps.length > 0 && eventSteps.every((step) => step.answer !== null);

  return {
    sessionId,
    playerId,
    direction,
    philosophy,
    identity,
    steps,
    stages,
    choicesByEvent,
    tagCounts,
    completed,
    route: route || null
  };
}

export function finalProfile(sessionId, playerId, answers, playerName = "", route = ACTIVE_ROUTE) {
  const game = buildGame(sessionId, playerId, answers, route);
  if (!game.completed) return null;

  const order = new Map(TAGS.map((tag, index) => [tag.name, index]));
  const sortedDesc = [...TAGS].sort((a, b) => {
    const diff = (game.tagCounts[b.name] || 0) - (game.tagCounts[a.name] || 0);
    return diff !== 0 ? diff : order.get(a.name) - order.get(b.name);
  });
  const sortedAsc = [...TAGS].sort((a, b) => {
    const diff = (game.tagCounts[a.name] || 0) - (game.tagCounts[b.name] || 0);
    return diff !== 0 ? diff : order.get(a.name) - order.get(b.name);
  });

  const topTag = sortedDesc[0];
  let bottomTag = sortedAsc[0];
  if (bottomTag.name === topTag.name) bottomTag = sortedAsc[sortedAsc.length - 1];

  const designer =
    DESIGNERS.find((item) => item.tag === bottomTag.name) || DESIGNERS[0];
  const lookingFor = designer.lookingFor || `需要「${designer.tag}」的公司`;
  let matchReason = `你的公司最缺「${bottomTag.name}」，而 ${designer.name} 正在找${lookingFor}——兩邊都選了對方。`;
  if (game.direction && designer.direction === game.direction.id) {
    matchReason += `他／她也熟悉你選的「${game.direction.name}」領域。`;
  }

  const importantEvents = game.steps
    .filter((step) => step.kind === "event" && step.answer !== null)
    .filter(
      (step) =>
        step.eventId.startsWith("e2-") ||
        step.eventId.startsWith("special-") ||
        step.eventId.startsWith("11-") ||
        step.eventId.startsWith("14-")
    )
    .map((step) => ({
      number: step.number,
      title: step.title,
      kicker: step.kicker,
      eventId: step.eventId
    }));

  return {
    companyName: playerName || "你的公司",
    direction: game.direction,
    philosophy: game.philosophy,
    identity: game.identity,
    tags: TAGS.map((tag) => ({ name: tag.name, count: game.tagCounts[tag.name] || 0 })),
    topTag,
    bottomTag,
    style: topTag.style,
    strength: topTag.strength,
    gap: bottomTag.gap,
    need: bottomTag.need,
    designer: { ...designer },
    matchReason,
    importantEvents
  };
}
