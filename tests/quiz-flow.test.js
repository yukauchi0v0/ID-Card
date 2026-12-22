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
  querySelector(selector) {
    const cls = selector.startsWith(".") ? selector.slice(1) : "";
    const tag = cls ? "" : selector.toUpperCase();
    return (
      this.children.find((c) => (cls && c.className === cls) || (tag && c.tagName === tag)) || null
    );
  }
}

function buildDom(html, { optionIds = [], scoreIds = [], hiddenIds = [] } = {}) {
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
  for (const id of hiddenIds) {
    const el = byId.get(id);
    if (el) el.hidden = true;
  }
  for (const id of scoreIds) {
    const el = byId.get(id);
    if (!el) continue;
    for (const tag of ["strong", "span"]) {
      const child = new FakeElement(tag);
      child.textContent = "0";
      el.append(child);
    }
    continue;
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
const pendingTimeouts = [];
let timeoutSeq = 0;
// 彈出名字收回的 3 秒計時不算進 flush，讓測試看得到彈出狀態
const realSetImmediate = setImmediate;
globalThis.setTimeout = (fn, ms) => {
  // 測試裡不真的等，排進 pendingTimeouts，由 flush() 一次跑完
  if (Number(ms) >= 3000) return 0;
  timeoutSeq += 1;
  pendingTimeouts.push({ id: timeoutSeq, fn });
  return timeoutSeq;
};
globalThis.clearTimeout = (id) => {
  const i = pendingTimeouts.findIndex((t) => t.id === id);
  if (i >= 0) pendingTimeouts.splice(i, 1);
};
const tick = () => new Promise((resolve) => realSetImmediate(resolve));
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
  for (let round = 0; round < 3; round += 1) {
    // 先讓非同步工作跑完，再跑這個時間點排入的 setTimeout（debounce 刷新）
    for (let i = 0; i < 15; i += 1) await tick();
    const queued = pendingTimeouts.splice(0);
    for (const { fn } of queued) fn();
  }
  for (let i = 0; i < 15; i += 1) await tick();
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
  const byId = buildDom(hostHtml, {
    optionIds: HOST_OPTIONS,
    hiddenIds: ["hostJoinNotice", "hostSession", "hostLobby", "hostStage", "hostBoard", "hostEnd"]
  });
  currentById = byId;
  globalThis.window = { supabase: { createClient }, qrcode: qrcodeStub };
  globalThis.location = new URL("http://127.0.0.1:8799/quiz-host.html");
  await import(`../js/quiz/host.js?t=${Date.now()}-${Math.random()}`);
  await flush();
  return byId;
}

async function loadJoin(sessionId) {
  for (const id of intervals.keys()) intervals.delete(id);
  const byId = buildDom(joinHtml, {
    optionIds: JOIN_OPTIONS,
    scoreIds: JOIN_SCORES,
    hiddenIds: ["joinNotice"]
  });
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
  assert.equal(byId.get("hostHome").hidden, true, "建立活動後要進到等候畫面");
  assert.equal(byId.get("hostLobby").hidden, false);

  byId.get("hostStartBtn").click();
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
  host.get("hostStartBtn").click();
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

test("大螢幕首頁：列出可選的活動，點選才進入；建立活動與開始活動是兩步", async () => {
  __reset();
  storage.clear();
  const host = await loadHost();
  // 開頁在首頁，沒有自動接回上一場
  assert.equal(host.get("hostHome").hidden, false);
  assert.equal(host.get("hostLobby").hidden, true);
  // 先建一場、回首頁，再建一場，確認清單有列出來
  host.get("hostCreateBtn").click();
  await flush();
  const firstId = host.get("hostCode").textContent;
  const host2 = await loadHost();
  await flush();
  const items = host2.get("hostSessionList").children;
  assert.ok(items.length >= 1, "首頁要列出最近的活動");
  assert.ok(
    items[0].children.map((c) => c.textContent).join("").includes(firstId),
    "清單要顯示活動代碼"
  );
  items[0].click();
  await flush();
  assert.equal(host2.get("hostHome").hidden, true);
  assert.equal(host2.get("hostLobby").hidden, false);
  assert.equal(host2.get("hostCode").textContent, firstId);
  // 進到等候畫面還不算開始：資料庫狀態仍是 lobby
  const session = await cloud.fetchSession(firstId);
  assert.equal(session.data.status, "lobby");
  // 按開始活動才切到第一題
  host2.get("hostStartBtn").click();
  await flush();
  const started = await cloud.fetchSession(firstId);
  assert.equal(started.data.status, "question");
  assert.equal(host2.get("stageHeading").textContent, QUESTIONS[0].text);
});

test("等候畫面：有人加入時人數更新、名單出現並彈出名字", async () => {
  __reset();
  storage.clear();
  const host = await loadHost();
  host.get("hostCreateBtn").click();
  await flush();
  const sessionId = host.get("hostCode").textContent;
  assert.equal(host.get("hostPlayerCount").textContent, "0");
  assert.equal(host.get("hostRoster").hidden, true);

  // 手機加入 → mock 的即時推送通知大螢幕 → 人數、名單、彈出名字
  const join = await loadJoin(sessionId);
  join.get("joinNickname").value = "阿明";
  join.get("joinBtn").click();
  await flush();
  assert.equal(host.get("hostPlayerCount").textContent, "1");
  assert.equal(host.get("hostRoster").children.length, 1);
  assert.equal(host.get("hostRoster").children[0].textContent, "阿明");
  assert.equal(host.get("hostJoinNotice").hidden, false, "要彈出名字");
  assert.ok(host.get("hostJoinNotice").textContent.includes("阿明"));

  // 再一個人加入 → 人數 2、名單 2 筆、彈出第二個名字
  // 直接寫進資料庫（模擬手機），大螢幕靠 mock 的即時推送刷新
  await cloud.joinPlayer(sessionId, "player2", "小華");
  await flush();
  assert.equal(host.get("hostPlayerCount").textContent, "2");
  assert.equal(host.get("hostRoster").children.length, 2);
  assert.equal(host.get("hostRoster").children[1].textContent, "小華");
  assert.ok(host.get("hostJoinNotice").textContent.includes("小華"));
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
  const q = { answer: 0, durationMs: 30000 };
  assert.equal(scoreAnswer(q, 0, 0).points, 1000);
  assert.equal(scoreAnswer(q, 0, 30000).points, 500);
});
