# -*- coding: utf-8 -*-
"""輕量事件收集器：把「使用者在這場活動做了什麼」記下來。

設計原則
1) 不擋畫面：所有寫入都用 try/catch 包住，失敗只 console.warn，不 throw。
2) 先落地再到雲端：先寫 localStorage（斷網、改天再看都還在），
   有設定 Supabase 時再批次上傳。
3) 只用匿名 session_id：不記姓名、不記 IP（Supabase 端可另外開 RLS 限制）。
4) 事件名稱與欄位一律對齊「文案對照表 事件頁」的 11 種，不要自己發明。

用法（index.html 最上方、其他 script 之前）：
    <script src="./js/analytics/tracker.js"></script>
    <script>
      IDC.track.init({ event: 'idcard-expo-2026', supabase: window.IDC_SUPABASE_OPTIONAL });
    </script>

之後任何地方：
    IDC.track.pageEnter('S03');                 // 進站點
    IDC.track.pageExit('S03', { scrollPct: 0.8 });   // 離開（時間自動算）
    IDC.track.action('S03', '收藏', 'w-001');
    IDC.track.stamp('S03', '很喜歡這張卡');
    IDC.track.scan('S03', 'tag-01');
    IDC.track.workEnter('S03', 'w-001');
    IDC.track.workExit('S03', 'w-001');
    IDC.track.quiz('q1', 'A');
    IDC.track.report('v1');
    IDC.track.flush();                          // 立即上傳
 */
(function (global) {
  'use strict';

  var KEY = 'idc.track.v1';        // localStorage 佇列
  var KEYS_KEY = 'idc.track.keys'; // 目前儲存在本機的事件 id
  var SESSION_KEY = 'idc.track.session';
  var MAX_QUEUE = 2000;            // 本機最多存幾筆，避免爆容量

  var cfg = {
    event: 'idcard',
    supabase: null,   // 傳 { url, anonKey, table } 才會上傳；null 就是純本機
    debug: false
  };

  var state = {
    sid: null,
    queue: [],
    pageEnterAt: {},   // station_id -> 毫秒
    workEnterAt: {},   // station_id|work_id -> 毫秒
    lastStation: null
  };

  function now() { return Date.now(); }

  function log() {
    if (cfg.debug && global.console) {
      console.log.apply(console, ['[idc.track]'].concat([].slice.call(arguments)));
    }
  }

  function safeGet(k) {
    try { return global.localStorage.getItem(k); } catch (e) { return null; }
  }
  function safeSet(k, v) {
    try { global.localStorage.setItem(k, v); return true; } catch (e) { return false; }
  }

  // ---- session_id：同一個瀏覽器同一個活動只產生一次 ----
  function ensureSession() {
    if (state.sid) return state.sid;
    var raw = safeGet(SESSION_KEY);
    if (raw) {
      try {
        var obj = JSON.parse(raw);
        if (obj && obj.id) { state.sid = obj.id; return state.sid; }
      } catch (e) { /* 壞資料就重產 */ }
    }
    state.sid = 's_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    safeSet(SESSION_KEY, JSON.stringify({ id: state.sid, t: now() }));
    return state.sid;
  }

  // ---- 佇列 ----
  function loadQueue() {
    var raw = safeGet(KEY);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveQueue() {
    if (state.queue.length > MAX_QUEUE) {
      state.queue = state.queue.slice(-MAX_QUEUE);
    }
    safeSet(KEY, JSON.stringify(state.queue));
  }

  function push(name, payload) {
    var rec = {
      id: 'e_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
      event_key: cfg.event,
      session_id: ensureSession(),
      name: name,
      ts: new Date().toISOString(),
      /* 裝置與環境：只取「哪種裝置、螢幕多大」，不取可辨識個人的資訊 */
      ua: (global.navigator && navigator.userAgent || '').slice(0, 160),
      vw: (global.innerWidth || 0),
      payload: payload || {}
    };
    state.queue.push(rec);
    saveQueue();
    log(name, rec);
    if (cfg.supabase) scheduleFlush();
    return rec;
  }

  // ---- 上傳（Supabase REST；不需要載入 SDK） ----
  var flushTimer = null;
  function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(function () {
      flushTimer = null;
      flush();
    }, 3000);
  }

  function flush() {
    if (!cfg.supabase || !state.queue.length) return Promise.resolve(false);
    var s = cfg.supabase;
    var url = s.url.replace(/\/$/, '') + '/rest/v1/' + (s.table || 'events');
    var batch = state.queue.slice(0, 50);
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': s.anonKey,
        'Authorization': 'Bearer ' + s.anonKey,
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify(batch),
      keepalive: true
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var ids = {};
      batch.forEach(function (r) { ids[r.id] = 1; });
      state.queue = state.queue.filter(function (r) { return !ids[r.id]; });
      saveQueue();
      if (state.queue.length) scheduleFlush();
      return true;
    }).catch(function (err) {
      log('flush failed', err && err.message);
      return false;
    });
  }

  // ---- 離開頁面時補送（手機切 App、關分頁很容易漏 exit） ----
  function bindAutoFlush() {
    if (global.addEventListener) {
      global.addEventListener('pagehide', function () { flush(); });
      global.addEventListener('visibilitychange', function () {
        if (global.document && global.document.visibilityState === 'hidden') flush();
      });
    }
  }

  // ---- 對外 API ----
  var api = {
    init: function (options) {
      options = options || {};
      if (options.event) cfg.event = options.event;
      if (options.supabase) cfg.supabase = options.supabase;
      if (options.debug) cfg.debug = true;
      state.queue = loadQueue();
      ensureSession();
      bindAutoFlush();
      flush();
      return api;
    },

    scan: function (stationId, tagId) {
      var rec = push('nfc_scan', { station_id: stationId, tag_id: tagId });
      state.lastStation = stationId;
      return rec;
    },

    scanFail: function (tagId, reason) {
      return push('nfc_scan_fail', { tag_id: tagId, reason: reason });
    },

    pageEnter: function (stationId, pageId) {
      state.pageEnterAt[stationId] = now();
      return push('station_page_enter', {
        station_id: stationId,
        page_id: pageId || 'p1',
        from_station: state.lastStation || null
      });
    },

    pageExit: function (stationId, extra) {
      var t0 = state.pageEnterAt[stationId];
      var dwell = t0 ? now() - t0 : null;
      delete state.pageEnterAt[stationId];
      state.lastStation = stationId;
      return push('station_page_exit', {
        station_id: stationId,
        page_id: (extra && extra.pageId) || 'p1',
        dwell_ms: dwell,
        scroll_pct: (extra && extra.scrollPct) || 0
      });
    },

    workEnter: function (stationId, workId) {
      state.workEnterAt[stationId + '|' + workId] = now();
      return push('work_view_enter', { station_id: stationId, work_id: workId });
    },

    workExit: function (stationId, workId) {
      var k = stationId + '|' + workId;
      var t0 = state.workEnterAt[k];
      var dwell = t0 ? now() - t0 : null;
      delete state.workEnterAt[k];
      return push('work_view_exit', {
        station_id: stationId, work_id: workId, dwell_ms: dwell
      });
    },

    action: function (stationId, action, targetId) {
      return push('card_action', {
        station_id: stationId, action: action, target_id: targetId || null
      });
    },

    stamp: function (stationId, text) {
      return push('station_stamp', {
        station_id: stationId, text_len: (text || '').length
      });
    },

    quiz: function (questionId, optionId) {
      return push('quiz_answer', { q_id: questionId, option_id: optionId });
    },

    report: function (scoreVersion) {
      return push('report_view', { score_version: scoreVersion || 'v1' });
    },

    flush: flush,
    sessionId: function () { return ensureSession(); },
    /* 匯出本機全部記錄（JSON 字串），給「報告頁」或「手動收集」用 */
    dump: function () { return JSON.stringify(state.queue); }
  };

  global.IDC = global.IDC || {};
  global.IDC.track = api;
})(window);
