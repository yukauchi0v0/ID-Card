/**
 * 主持人（js/quiz/host.js）與手機（js/quiz/join.js）的流程煙霧測試。
 *
 * 用最小 DOM 模擬 quiz-host.html / quiz-join.html 的元素，配上假的 supabase-js，
 * 驗證：建立活動 → 顯示 QR/代碼 → 加入 → 下一題 → 作答送分 → 公布答案 → 結束。
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { __reset, createClient } from "./mocks/supabase.js";
import { QUESTIONS, scoreAnswer } from "../js/quiz/state.js";
import * as cloud from "../js/quiz/cloud.js";

// ---- 最小 DOM 模擬 ---------------------------------------------------------
class FakeClassList {
  constructor() {
    this.set = new Set();
  }
  add(...names) {
    names.forEach((n) => this.set.add(n));
  }
  remove(...names) {
    names.forEach((n) => this.set.delete(n));
  }
  toggle(name, force) {
    if (force === undefined) {
      if (this.set.has(name)) this.set.delete(name);
      else this.set.add(name);
    } else if (force) this.set.add(name);
    else this.set.delete(name);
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
    for (const node of nodes) {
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
  querySelector(selector) {
    const cls = selector.startsWith(".") ? selector.slice(1) : "";
    const tag = cls ? "" : selector.toUpperCase();
    return (
      this.children.find((c) => (cls && c.className === cls) || (tag && c.tagName === tag)) || null
    );
  }
}

function buildDom(html, { optionIds = [], scoreIds = [] } = {}) {
  const byId = new Map();
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) {
    byId.set(m[1], new FakeElement("div", m[1]));
  }
  for (const id of optionIds) {
    const el = byId.get(id);
    if (!el) continue;
    const letter = new FakeElement("span");
    letter.className = "quiz-option__letter";
    const label = new FakeElement("span");
    label.className = "quiz-option__label";
    const votes = new FakeElement("span");
    votes.className = "quiz-option__votes";
    el.append(letter, label, votes);
  }
  for (const id of ["hostTimerBar", "joinTimerBar"]) {
    const bar = byId.get(id);
    if (bar) bar.parentElement = new FakeElement("div");
  }
  for (const id of scoreIds) {
    const el = byId.get(id);
    if (!el) continue;
    const strong = new FakeElement("strong");
    strong.textContent = "0";
    el.append(strong);
  }
  return byId;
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
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key)
};
globalThis.setTimeout = (fn) => {
  // 測試裡不真的等 debounce，直接排進 microtask 之外的下一個 tick
  Promise.resolve().then(fn);
  return 1;
};
globalThis.clearTimeout = () => {};
const intervals = new Map();
let intervalSeq = 0;
globalThis.setInterval = (fn) => {
  intervalSeq += 1;
  intervals.set(intervalSeq, fn);
  return intervalSeq;
};
globalThis.clearInterval = (id) => {
  intervals.delete(id);
};

const hostHtml = await readFile("quiz-host.html", "utf8");
const joinHtml = await readFile("quiz-join.html", "utf8");
const HOST_OPTIONS = [0, 1, 2, 3].map((i) => `hostOption${i}`);
const JOIN_OPTIONS = [0, 1, 2, 3].map((i) => `joinOption${i}`);
const JOIN_SCORES = ["joinScore", "joinScoreNow", "joinFinalScore"];

const flush = async () => {
  for (let i = 0; i < 60; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

const qrcodeStub = () => ({
  addData() {},
  make() {},
  getModuleCount: () => 21,
  isDark: (row, col) => (row + col) % 2 === 0
});

/** 載入 host.js，並換一個新的 window（讓 supabase client 重新使用假的 createClient）。 */
async function loadHost() {
  for (const id of intervals.keys()) intervals.delete(id);
  const byId = buildDom(hostHtml, { optionIds: HOST_OPTIONS });
  currentById = byId;
  globalThis.window = { supabase: { createClient }, qrcode: qrcodeStub };
  globalThis.location = new URL("http://127.0.0.1:8799/quiz-host.html");
  await import(`../js/quiz/host.js?t=${Date.now()}-${Math.random()}`);
  await flush();
  return byId;
}

async function loadJoin(sessionId) {
  for (const id of intervals.keys()) intervals.delete(id);
  const byId = buildDom(joinHtml, { optionIds: JOIN_OPTIONS, scoreIds: JOIN_SCORES });
  currentById = byId;
  globalThis.window = { supabase: { createClient } };
  globalThis.location = new URL(`http://127.0.0.1:8799/quiz-join.html?session=${sessionId}`);
  await import(`../js/quiz/join.js?t=${Date.now()}-${Math.random()}`);
  await flush();
  return byId;
}

test("主持人：建立活動、顯示 QR 與活動代碼，按下一題出現題目", async () => {
  __reset();
  storage.clear();
  const byId = await loadHost();
  byId.get("hostCreateBtn").click();
  await flush();

  const code = byId.get("hostCode").textContent;
  assert.match(code, /^LQ-[A-Z2-9]{2}-[A-Z2-9]{4}$/);
  assert.equal(
    byId.get("hostJoinUrl").textContent,
    `http://127.0.0.1:8799/quiz-join.html?session=${code}`
  );
  assert.ok(byId.get("hostQr").innerHTML.startsWith("<svg"), "QR 要畫出來");
  assert.equal(byId.get("hostError").hidden, true);

  byId.get("hostNextBtn").click();
  await flush();
  assert.equal(byId.get("hostQuestionMeta").textContent, `第 1 / ${QUESTIONS.length} 題`);
  assert.equal(byId.get("stageHeading").textContent, QUESTIONS[0].text);
  assert.equal(
    byId.get("hostOption0").querySelector(".quiz-option__label").textContent,
    QUESTIONS[0].options[0]
  );

  const session = await cloud.fetchSession(code);
  assert.equal(session.data.status, "question");
  assert.equal(session.data.q_index, 0);
});

test("手機：加入、作答送分，主持端看得到票數；再公布答案、結束", async () => {
  __reset();
  storage.clear();
  const host = await loadHost();
  host.get("hostCreateBtn").click();
  await flush();
  const sessionId = host.get("hostCode").textContent;
  host.get("hostNextBtn").click();
  await flush();

  const join = await loadJoin(sessionId);
  join.get("joinNickname").value = "小美";
  join.get("joinBtn").click();
  await flush();
  assert.equal(
    join.get("joinError").hidden,
    true,
    "joinError 應為空：" + join.get("joinError").textContent
  );
  assert.equal(join.get("joinTitle").textContent, "嗨，小美");

  // 手機開始作答：直接按選項（正解）
  join.get("joinOption0").click();
  await flush();
  const answers = await cloud.fetchAnswers(sessionId, 0);
  assert.equal(answers.data.length, 1);
  assert.equal(answers.data[0].choice, QUESTIONS[0].answer);
  assert.equal(answers.data[0].correct, true);
  assert.ok(answers.data[0].points > 0);

  // 主持端按公布答案 → 顯示正確選項與票數
  host.get("hostRevealBtn").click();
  await flush();
  assert.ok(
    host.get("hostOption0").classList.contains("quiz-option--correct"),
    "公布答案後正解選項要標示"
  );
  assert.equal(host.get("hostOption0").querySelector(".quiz-option__votes").textContent, "1 票");
  const session = await cloud.fetchSession(sessionId);
  assert.equal(session.data.status, "reveal");

  // 主持端結束活動 → 手機顯示總分
  host.get("hostEndBtn").click();
  await flush();
  assert.equal(host.get("hostEnd").hidden, false);
});

test("兩個頁面匯入的 cloud 函式都存在", () => {
  for (const name of [
    "createSession",
    "listRecentSessions",
    "fetchSession",
    "updateSession",
    "joinPlayer",
    "fetchPlayers",
    "fetchPlayer",
    "fetchAnswers",
    "submitAnswer",
    "subscribe"
  ]) {
    assert.equal(typeof cloud[name], "function", `cloud.${name}`);
  }
});

test("客端計分與分數上限一致", () => {
  const q = { answer: 0, durationMs: 15000 };
  assert.equal(scoreAnswer(q, 0, 0).points, 1000);
  assert.equal(scoreAnswer(q, 0, 15000).points, 500);
});
