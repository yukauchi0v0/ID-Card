// 測試用的假 supabase-js：只實作 quiz cloud.js 用到的表、欄位與即時推送介面。
// 目的：不連線也能驗證「前端送出的資料形狀」與「migration 的欄位」對得上。
const tables = { quiz_sessions: [], quiz_players: [], quiz_answers: [] };
let listeners = [];

const COLS = {
  quiz_sessions: [
    "id", "title", "status", "q_index", "q_started_at", "q_duration_ms", "created_at", "updated_at"
  ],
  quiz_players: [
    "id", "session_id", "nickname", "score", "correct_count", "joined_at", "last_seen_at"
  ],
  quiz_answers: [
    "player_id", "session_id", "q_index", "choice", "correct", "elapsed_ms", "points", "answered_at"
  ]
};

function nowIso() {
  return new Date().toISOString();
}

function makeQuery(table) {
  const filters = [];
  let mode = "select";
  let payload = null;
  let orderBy = null;
  let limitN = null;

  function matches(row, [col, val]) {
    return String(row[col]) === String(val);
  }

  function notify(eventType, row) {
    for (const cb of listeners) cb({ eventType, table, new: row, old: {} });
  }

  function run() {
    const rows = tables[table];
    if (mode === "insert") {
      const list = Array.isArray(payload) ? payload : [payload];
      const out = [];
      for (const raw of list) {
        for (const key of Object.keys(raw)) {
          if (!COLS[table].includes(key)) {
            return { data: null, error: new Error(`column ${table}.${key} does not exist`) };
          }
        }
        const row = { ...raw };
        if (table === "quiz_sessions") {
          if (rows.some((r) => r.id === row.id)) {
            return { data: null, error: { message: "duplicate key value violates unique constraint" } };
          }
          row.status = row.status || "lobby";
          row.q_index = row.q_index ?? -1;
          row.q_duration_ms = row.q_duration_ms ?? 15000;
          row.created_at = row.created_at || nowIso();
        }
        if (table === "quiz_players") {
          row.score = row.score ?? 0;
          row.correct_count = row.correct_count ?? 0;
          row.joined_at = row.joined_at || nowIso();
        }
        if (table === "quiz_answers") {
          if (rows.some((r) => r.player_id === row.player_id && r.q_index === row.q_index)) {
            return { data: null, error: { message: "duplicate key value violates unique constraint" } };
          }
        }
        rows.push(row);
        out.push(row);
        notify("INSERT", row);
      }
      return { data: out, error: null };
    }

    if (mode === "upsert") {
      let row = rows.find((r) => r.id === payload.id);
      if (row) {
        Object.assign(row, payload);
      } else {
        row = { ...payload, score: 0, correct_count: 0, joined_at: nowIso() };
        rows.push(row);
      }
      notify("UPSERT", row);
      return { data: [row], error: null };
    }

    if (mode === "update") {
      const hit = rows.filter((r) => filters.every((f) => matches(r, f)));
      for (const row of hit) {
        Object.assign(row, payload);
        notify("UPDATE", row);
      }
      return { data: hit, error: null };
    }

    let data = rows.filter((r) => filters.every((f) => matches(r, f)));
    if (orderBy) {
      const [col, opts] = orderBy;
      const dir = opts && opts.ascending === false ? -1 : 1;
      data = [...data].sort((a, b) => {
        if (a[col] < b[col]) return -dir;
        if (a[col] > b[col]) return dir;
        return 0;
      });
    }
    if (limitN) data = data.slice(0, limitN);
    return { data, error: null };
  }

  const builder = {};
  builder.select = () => builder;
  builder.eq = (col, val) => {
    filters.push([col, val]);
    return builder;
  };
  builder.order = (col, opts) => {
    orderBy = [col, opts];
    return builder;
  };
  builder.limit = (n) => {
    limitN = n;
    return builder;
  };
  builder.insert = (value) => {
    mode = "insert";
    payload = value;
    return builder;
  };
  builder.update = (value) => {
    mode = "update";
    payload = value;
    return builder;
  };
  builder.upsert = (value) => {
    mode = "upsert";
    payload = value;
    return builder;
  };
  builder.maybeSingle = async () => {
    const result = run();
    if (result.error) return { data: null, error: result.error };
    return { data: result.data[0] || null, error: null };
  };
  builder.then = (resolve, reject) => {
    Promise.resolve(run()).then(resolve, reject);
    return builder;
  };
  return builder;
}

// 記錄每個 channel 實際訂閱的內容，讓測試可以驗證過濾條件與名稱。
let channelLog = [];
let activeChannelNames = new Set();

export function createClient() {
  return {
    from(table) {
      return makeQuery(table);
    },
    channel(name) {
      if (activeChannelNames.has(name)) {
        throw new Error(
          `cannot add \`postgres_changes\` callbacks for realtime:${name} after \`subscribe()\`.`
        );
      }
      activeChannelNames.add(name);
      const record = { name, filters: [], subscribed: false, removed: false };
      channelLog.push(record);
      const ch = {
        record,
        on(_type, filter, cb) {
          if (record.subscribed) {
            throw new Error(
              `cannot add \`postgres_changes\` callbacks for realtime:${name} after \`subscribe()\`.`
            );
          }
          if (filter && filter.table === "quiz_sessions" && filter.filter?.startsWith("session_id=")) {
            throw new Error("invalid column filter: session_id does not exist on quiz_sessions");
          }
          record.filters.push(filter);
          listeners.push(cb);
          return ch;
        },
        subscribe() {
          record.subscribed = true;
          return ch;
        }
      };
      return ch;
    },
    removeChannel(ch) {
      if (ch?.record) {
        ch.record.removed = true;
        activeChannelNames.delete(ch.record.name);
      }
      return ch;
    }
  };
}

export function __reset() {
  for (const key of Object.keys(tables)) tables[key].length = 0;
  listeners = [];
  channelLog = [];
  activeChannelNames = new Set();
}

export function __channelLog() {
  return channelLog;
}
