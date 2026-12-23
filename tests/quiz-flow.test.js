/**
 * 開業模擬的大螢幕（js/quiz/host.js）與手機（js/quiz/join.js）流程測試。
 *
 * 用最小 DOM 與假的 supabase-js 驗證：建立場次 → 玩家加入 → 大螢幕與手機
 * 同步同一步 → 手機只顯示選項 → 操作者送出選擇 → 走完整輪 → 兩邊都看到報告。
 *
 * 目前展場啟用「祖傳機器線」推薦路線：開場鎖死、每題只開放 2 個選項，
 * 其餘反黑不可點（但不刪）。
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { __reset, createClient } from "./mocks/supabase.js";
import * as cloud from "../js/quiz/cloud.js";
import { activePlayer } from "../js/quiz/players.js";
import { buildGame } from "../js/game/engine.js";

class FakeClassList {
  constructor() {
    this.set = new Set();
  }
  add(...names) {
    names.forEach((name) => this.set.add(name));
  }
  remove(...names) {
    names.forEach((name) => this.set.delete(name));
  }
  toggle(name, force) {
    if (force === undefined) {
      if (this.set.has(name)) this.set.delete(name);
      else this.set.add(name);
    } else if (force) {
      this.set.add(name);
    } else {
      this.set.delete(name);
    }
  }
  contains(name) {
    return this.set.has(name);
  }
}

class FakeElement {
  constructor(tag = "div", id = "") {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.hidden = false;
    this.disabled = false;
    this.textContent = "";
    this.value = "";
    this.children = [];
    this.handlers = {};
    this.attrs = {};
    this.dataset = {};
    this.style = {};
    this.className = "";
    this.classList = new FakeClassList();
    this.innerHTML = "";
    this.parentElement = null;
  }
  addEventListener(type, fn) {
    (this.handlers[type] ||= []).push(fn);
  }
  dispatch(type, event = {}) {
    for (const fn of this.handlers[type] || []) fn(event);
  }
  click() {
    this.dispatch("click", {});
  }
  append(...nodes) {
    for (let node of nodes) {
      if (typeof node === "string") {
        const text = new FakeElement("#text");
        text.textContent = node;
        node = text;
      }
      node.parentElement = this;
      this.children.push(node);
    }
  }
  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }
  focus() {}
  querySelector(selector) {
    if (!selector.startsWith(".")) return null;
    const cls = selector.slice(1);
    const walk = (node) => {
      for (const child of node.children) {
        if (child.className.split(/\s+/).includes(cls)) return child;
        const found = walk(child);
        if (found) return found;
      }
      return null;
    };
    return walk(this);
  }
}

let currentById = new Map();
globalThis.document = {
  getElementById: (id) => currentById.get(id) || null,
  createElement: (tag) => new FakeElement(tag),
  createTextNode: (text) => {
    const node = new FakeElement("#text");
    node.textContent = text;
    return node;
  }
};

const storage = new Map();
const localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key)
};

const realSetImmediate = setImmediate;
const pendingTimeouts = [];
let timeoutSeq = 0;
globalThis.setTimeout = (fn, ms) => {
  timeoutSeq += 1;
  pendingTimeouts.push({ id: timeoutSeq, ms, fn });
  return timeoutSeq;
};
globalThis.clearTimeout = (id) => {
  const index = pendingTimeouts.findIndex((item) => item.id === id);
  if (index >= 0) pendingTimeouts.splice(index, 1);
};
const tick = () => new Promise((resolve) => realSetImmediate(resolve));
const flush = async () => {
  for (let round = 0; round < 12; round += 1) {
    for (let i = 0; i < 20; i += 1) await tick();
    const queued = pendingTimeouts.splice(0);
    for (const item of queued) item.fn();
  }
  for (let i = 0; i < 20; i += 1) await tick();
};

const qrcodeStub = () => ({
  addData() {},
  make() {},
  getModuleCount: () => 21,
  isDark: (row, col) => (row + col) % 2 === 0
});

function makeWindow(url) {
  return {
    localStorage,
    supabase: { createClient },
    qrcode: qrcodeStub,
    location: new URL(url),
    history: { replaceState() {} },
    confirm: () => true
  };
}

function buildDom(html, kind) {
  const byId = new Map();
  for (const match of html.matchAll(/\sid="([^"]+)"/g)) {
    byId.set(match[1], new FakeElement("div", match[1]));
  }

  if (kind === "host") {
    for (let index = 0; index < 6; index += 1) {
      const item = byId.get(`hostOption${index}`);
      if (!item) continue;
      const letter = new FakeElement("span");
      letter.className = "quiz-option__letter";
      const body = new FakeElement("span");
      body.className = "quiz-option__body";
      const label = new FakeElement("span");
      label.className = "quiz-option__label";
      const hint = new FakeElement("span");
      hint.className = "quiz-option__hint";
      const votes = new FakeElement("span");
      votes.className = "quiz-option__votes";
      body.append(label, hint);
      item.append(letter, body, votes);
    }
    for (const id of ["hostHome", "hostLobby", "hostStage", "hostEnd", "hostJoinNotice", "hostSession", "hostError"]) {
      const element = byId.get(id);
      if (element) element.hidden = true;
    }
  }

  if (kind === "join") {
    for (let index = 0; index < 6; index += 1) {
      const button = byId.get(`joinOption${index}`);
      if (!button) continue;
      const item = new FakeElement("li");
      const letter = new FakeElement("span");
      letter.className = "quiz-option__letter";
      const label = new FakeElement("span");
      label.className = "quiz-option__label";
      button.append(letter, label);
      button.parentElement = item;
    }
    for (const id of ["joinWait", "joinPlay", "joinDone", "joinError"]) {
      const element = byId.get(id);
      if (element) element.hidden = true;
    }
  }

  return byId;
}

const hostHtml = await readFile("quiz-host.html", "utf8");
const joinHtml = await readFile("quiz-join.html", "utf8");

async function loadHost() {
  const byId = buildDom(hostHtml, "host");
  currentById = byId;
  globalThis.window = makeWindow("http://127.0.0.1:8799/quiz-host.html");
  await import(`../js/quiz/host.js?t=${Date.now()}-${Math.random()}`);
  await flush();
  return byId;
}

async function loadJoin(sessionId) {
  const byId = buildDom(joinHtml, "join");
  currentById = byId;
  globalThis.window = makeWindow(`http://127.0.0.1:8799/quiz-join.html?s=${sessionId}`);
  await import(`../js/quiz/join.js?t=${Date.now()}-${Math.random()}`);
  await flush();
  return byId;
}

async function joinAs(join, nickname) {
  join.get("joinNickname").value = nickname;
  join.get("joinFormEl").dispatch("submit", { preventDefault() {} });
  await flush();
}

async function currentGame(sessionId) {
  const players = (await cloud.fetchPlayers(sessionId)).data;
  const answers = (await cloud.fetchAllAnswers(sessionId)).data;
  const active = activePlayer(players);
  return buildGame(sessionId, active.id, answers);
}

async function waitFor(check, label) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await flush();
    const value = await check();
    if (value) return value;
  }
  throw new Error(`等待逾時：${label}`);
}

async function waitForReveal(sessionId) {
  return waitFor(async () => {
    const session = (await cloud.fetchSession(sessionId)).data;
    return Number(session.q_duration_ms) === 3000 ? session : null;
  }, "答題後進入 reveal 計時");
}

async function expireCurrentStep(sessionId) {
  const before = (await cloud.fetchSession(sessionId)).data;
  const beforeIndex = before.q_index;
  await cloud.updateSession(sessionId, {
    q_started_at: new Date(Date.now() - 120000).toISOString()
  });
  return waitFor(async () => {
    const after = (await cloud.fetchSession(sessionId)).data;
    if (after.status === "ended") return after;
    return after.q_index !== beforeIndex ? after : null;
  }, `第 ${beforeIndex} 步時間到後換題`);
}

test("大螢幕：建立場次顯示 QR，開始後鎖定開場、時間讀條自動換題", async () => {
  __reset();
  storage.clear();
  const host = await loadHost();
  assert.equal(host.get("hostHome").hidden, false);

  host.get("hostCreateBtn").click();
  await flush();
  const sessionId = host.get("hostCode").textContent;
  assert.match(sessionId, /^LQ-[A-Z2-9]{2}-[A-Z2-9]{4}$/);
  assert.ok(host.get("hostQr").innerHTML.startsWith("<svg"), "QR 要畫出來");
  assert.equal(host.get("hostLobby").hidden, false);
  assert.equal(host.get("hostStartBtn").disabled, true, "沒人加入時不能開始");

  await cloud.joinPlayer(sessionId, "p1", "小美");
  await flush();
  assert.equal(host.get("hostPlayerCount").textContent, "1");
  assert.equal(host.get("hostStartBtn").disabled, false);

  host.get("hostStartBtn").click();
  await flush();
  assert.equal(host.get("hostStage").hidden, false);
  assert.equal(host.get("stageHeading").textContent, "選擇創業方向");
  assert.equal(
    host.get("hostOption0").querySelector(".quiz-option__label").textContent,
    "科技研發"
  );
  assert.equal(host.get("hostOption0").classList.contains("is-chosen"), true, "推薦路線應鎖定科技研發");
  assert.equal(host.get("hostOption1").classList.contains("is-dimmed"), true, "其餘方向應反黑");
  assert.match(host.get("hostAnswered").textContent, /本路線已鎖定：科技研發/);
  assert.equal(hostHtml.includes("hostNextBtn"), false, "大螢幕不應再有下一步按鈕");
  assert.equal(host.get("hostTimer").hidden, false, "開始後應顯示時間讀條");
  assert.match(host.get("hostTimerText").textContent, /秒後自動換題/);
  assert.match(host.get("hostTimerBar").style.width || "", /%$/);
  const session = await cloud.fetchSession(sessionId);
  assert.equal(session.data.status, "question");
  assert.equal(session.data.q_index, 0);
  assert.equal(session.data.q_duration_ms, 8000, "鎖定的開場用較短的資訊讀條");
});

test("手機：開場鎖定只顯示選項；操作者送出後大螢幕同步，走完整輪有報告", async () => {
  __reset();
  storage.clear();
  const host = await loadHost();
  host.get("hostCreateBtn").click();
  await flush();
  const sessionId = host.get("hostCode").textContent;

  const join = await loadJoin(sessionId);
  await joinAs(join, "小美");
  assert.equal(join.get("joinError").hidden, true, join.get("joinError").textContent);
  assert.equal(join.get("joinWait").hidden, false);
  assert.equal(join.get("joinForm").hidden, true);

  host.get("hostStartBtn").click();
  await flush();
  assert.equal(join.get("joinPlay").hidden, false);
  assert.equal(join.get("joinAnswered").textContent, "本題已鎖定，請看大螢幕。");
  assert.equal(joinHtml.includes("narrative"), false, "手機頁不應放故事內容");
  assert.equal(join.get("joinTimer").hidden, true, "鎖定的開場手機不顯示讀條");
  assert.equal(
    join.get("joinOption0").querySelector(".quiz-option__label").textContent,
    "科技研發"
  );
  assert.equal(
    join.get("joinOption1").querySelector(".quiz-option__label").textContent,
    "娛樂創意"
  );
  assert.equal(join.get("joinOption0").disabled, true, "鎖定的方向不可改");
  assert.equal(join.get("joinOption0").classList.contains("quiz-option--chosen"), true);

  let guard = 0;
  while (guard < 80) {
    const session = (await cloud.fetchSession(sessionId)).data;
    if (session.status === "ended") break;
    const game = await currentGame(sessionId);
    const step = game.steps[Number(session.q_index)];
    assert.ok(step, `q_index ${session.q_index} 要有對應步驟`);

    if (step.options.length > 0 && step.answer === null) {
      const index = step.allowed && step.allowed.length ? step.allowed[0] : 0;
      const button = join.get(`joinOption${index}`);
      assert.equal(button.disabled, false, `第 ${step.index} 步操作者應能作答（選項 ${index}）`);
      assert.equal(button.classList.contains("is-dimmed"), false, "開放選項不應反黑");
      button.click();
      await flush();
      await waitForReveal(sessionId);
      assert.match(host.get("hostTimerText").textContent, /答案已送出.*自動換題/);
    }

    await expireCurrentStep(sessionId);
    guard += 1;
    if (maybeEnded(await cloud.fetchSession(sessionId))) break;
  }

  const finalSession = await cloud.fetchSession(sessionId);
  assert.equal(finalSession.data.status, "ended");
  assert.equal(host.get("hostEnd").hidden, false);
  assert.equal(join.get("joinDone").hidden, false);
  assert.ok(host.get("hostReport").textContent !== "" || host.get("hostReport").children.length > 0);
  assert.ok(join.get("joinReport").children.length > 0);
});

test("大螢幕：時間到未作答會自動選「第一個開放選項」，再自動換題", async () => {
  __reset();
  storage.clear();
  const host = await loadHost();
  host.get("hostCreateBtn").click();
  await flush();
  const sessionId = host.get("hostCode").textContent;

  const join = await loadJoin(sessionId);
  await joinAs(join, "小美");
  host.get("hostStartBtn").click();
  await flush();

  // 跳過 3 步鎖定的開場（方向／理念／身分），進入第一個事件
  for (let i = 0; i < 3; i += 1) {
    await expireCurrentStep(sessionId);
  }

  const game = await currentGame(sessionId);
  const step = game.steps[3];
  assert.equal(step.kind, "event");
  assert.ok(step.allowed && step.allowed.length >= 1);

  await cloud.updateSession(sessionId, {
    q_started_at: new Date(Date.now() - 120000).toISOString()
  });
  const rows = await waitFor(async () => {
    const r = (await cloud.fetchAllAnswers(sessionId)).data;
    return r.length === 1 ? r : null;
  }, "時間到自動送出的答案");
  assert.equal(rows[0].q_index, 3);
  assert.equal(rows[0].choice, step.allowed[0]);
  assert.equal(rows[0].points, 0);
  assert.equal(host.get("hostAnswered").textContent, "玩家已選擇 A");
});

test("第二位加入者是觀眾：看得到選項但不能操作", async () => {
  __reset();
  storage.clear();
  const host = await loadHost();
  host.get("hostCreateBtn").click();
  await flush();
  const sessionId = host.get("hostCode").textContent;

  const first = await loadJoin(sessionId);
  await joinAs(first, "小美");

  const saved = storage.get("idc.game.player");
  storage.clear();
  await delay(5);
  const second = await loadJoin(sessionId);
  await joinAs(second, "阿明");
  assert.equal(host.get("hostPlayerCount").textContent, "2");
  assert.equal(host.get("hostRoster").children.length, 2);
  assert.match(host.get("hostRoster").children[0].textContent, /小美.*操作者/);

  host.get("hostStartBtn").click();
  await flush();
  assert.equal(second.get("joinOption0").disabled, true);
  assert.match(second.get("joinRole").textContent, /小美/);
  assert.match(first.get("joinRole").textContent, /操作者/);

  storage.set("idc.game.player", saved);
});

function maybeEnded(result) {
  return result && result.data && result.data.status === "ended";
}
