/**
 * 即時問答的共用狀態與純運算（不碰 DOM、不碰網路，可在 Node 測試）。
 *
 * 1) 題庫與計分：每一題四個選項，選對得分、答得越快分越高。
 * 2) 把資料表列轉成頁面要顯示的狀態（大螢幕、手機、結果頁共用）。
 */

// ---- 每一題的題庫（要換成正式題目就改這裡）--------------------------------
export const QUESTIONS = [
  {
    id: "q1",
    text: "以下哪一個是互動體驗最常見的「接觸點」？",
    options: ["手機相機", "紙本問卷", "報紙廣告", "便利商店發票"],
    answer: 0,
    durationMs: 30000
  },
  {
    id: "q2",
    text: "NFC 感應最方便的地方是？",
    options: ["要下載 APP", "手機靠上去就能開網頁", "一定要用電腦", "需要先輸入帳號"],
    answer: 1,
    durationMs: 15000
  },
  {
    id: "q3",
    text: "做沉浸式體驗，最重要的第一步是？",
    options: ["先做出很酷的畫面", "先讓觀眾願意停下來", "先寫好新聞稿", "先印名片"],
    answer: 1,
    durationMs: 15000
  },
  {
    id: "q4",
    text: "「媒合」的概念，比較接近下列哪一種？",
    options: ["單方面選人", "雙方互相認識後配對", "抽獎", "填問卷"],
    answer: 1,
    durationMs: 15000
  },
  {
    id: "q5",
    text: "哪一種方式最能讓觀眾離開展場後還記得？",
    options: ["傳單塞滿手", "掃 QR 留下自己的頁面", "什麼都不留", "一直放音樂"],
    answer: 1,
    durationMs: 15000
  }
];

export const OPTION_LETTERS = ["A", "B", "C", "D"];

// ---- 計分 -----------------------------------------------------------------
export const MAX_QUESTION_MS = 20000;

/**
 * 答對得幾分：分數從 1000（瞬間作答）到 500（壓線作答）線性往下。
 * 答錯得 0 分；太慢或超過時限也算 0。
 */
export function scoreAnswer(question, choice, elapsedMs) {
  const correct = Number(choice) === Number(question.answer);
  const limit = Math.max(1, question.durationMs || 15000);
  const ms = Math.min(Math.max(elapsedMs, 0), limit);
  if (!correct || elapsedMs > limit) {
    return { correct, points: 0 };
  }
  const points = 500 + Math.round(500 * (1 - ms / limit));
  return { correct, points };
}

/** 把玩家依分數、再依答對題數排序，回傳新的陣列（不改原本）。 */
export function rankPlayers(players) {
  return [...players].sort(
    (a, b) => (b.score - a.score) || (b.correct_count - a.correct_count) || (a.joined_at < b.joined_at ? -1 : 1)
  );
}

/** 把 answers 列換算成每個選項的票數。 */
export function countVotes(answers) {
  const votes = [0, 0, 0, 0];
  for (const row of answers) {
    if (row && row.choice >= 0 && row.choice < 4) votes[row.choice] += 1;
  }
  return votes;
}

/** 題目目前顯示的階段：lobby / question / reveal / ended 之外，認不得就走 lobby。 */
export function normalizeStatus(status) {
  return ["lobby", "question", "reveal", "ended"].includes(status) ? status : "lobby";
}

/**
 * 計算這一題還剩幾毫秒（依開始時間與伺服器偏移校正）。
 * offsetMs = 本機時間相對伺服器的落差；回傳 0..durationMs。
 */
export function remainingMs(question, nowMs, offsetMs = 0) {
  if (!question || !question.startedAt) return 0;
  const started = new Date(question.startedAt).getTime() - offsetMs;
  const elapsed = nowMs - started;
  const duration = question.durationMs || 15000;
  return Math.min(Math.max(duration - elapsed, 0), duration);
}

/** 代碼產生器（大寫英數字，避開 0/O/1/I/L）。 */
export function makeCode(prefix = "LQ", length = 6) {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let body = "";
  for (let i = 0; i < length; i += 1) {
    body += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${body.slice(0, 2)}-${body.slice(2)}`;
}

/** 玩家的本機代碼（小寫英數字）。 */
export function makePlayerId() {
  const alphabet = "abcdefghijkmnopqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 12; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}
