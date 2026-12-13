# -*- coding: utf-8 -*-
"""產生「收數據」三份東西：
1. supabase/migrations/20261210_experience_events.sql（建表 + RLS）
2. docs/使用說明書.md（給現場／文案人看的）
3. docs/收數據說明.md（給工程看的：欄位、匯出、檢查）
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ROOT.joinpath("supabase", "migrations").mkdir(parents=True, exist_ok=True)

SQL = r"""-- ---------------------------------------------------------------------------
-- 相遇體質（IDCARD 小測驗）：活動現場的行為事件
-- 對齊 docs/IDCARD_文案對照表.xlsx →「事件」頁的 11 種事件。
-- 前端收集器：js/analytics/tracker.js（匿名 session_id，不記姓名）
-- ---------------------------------------------------------------------------
create table if not exists public.experience_events (
  id          text primary key,                    -- 前端產生的 e_xxxx（重送不會重複）
  event_key   text not null default 'idcard',      -- 哪一場活動
  session_id  text not null,                       -- 同一個瀏覽器 = 同一個 session
  name        text not null,                       -- 事件名稱（見下方 check）
  ts          timestamptz not null,                -- 事件時間（使用者手機時間）
  ua          text,                                -- 裝置 UA（只取前 160 字）
  vw          int,                                 -- 視窗寬度，用來分手機／桌面
  payload     jsonb not null default '{}'::jsonb,  -- 各事件自己的欄位
  server_ts   timestamptz not null default now()   -- 收件時間（可信時鐘）
);

create index if not exists experience_events_event_idx
  on public.experience_events (event_key, name);
create index if not exists experience_events_session_idx
  on public.experience_events (event_key, session_id, ts);

alter table public.experience_events
  drop constraint if exists experience_events_name_check;
alter table public.experience_events
  add constraint experience_events_name_check check (name in (
    'nfc_scan', 'nfc_scan_fail',
    'station_page_enter', 'station_page_exit',
    'work_view_enter', 'work_view_exit',
    'card_action', 'station_stamp',
    'route_step', 'quiz_answer', 'report_view'
  ));

alter table public.experience_events enable row level security;

-- 任何人（含沒登入的觀眾）都能「寫入」一筆事件
drop policy if exists "experience_events insert anyone" on public.experience_events;
create policy "experience_events insert anyone" on public.experience_events
  for insert to anon, authenticated with check (true);

-- 只有登入者（主辦、文案人）能讀取；匿名金鑰讀不到任何資料
drop policy if exists "experience_events read staff" on public.experience_events;
create policy "experience_events read staff" on public.experience_events
  for select to authenticated using (true);
"""


USAGE = """# IDCARD 相遇體質｜使用說明書（給文案人、現場夥伴）

> 這份說明只講兩件事：**表格怎麼填**、**現場怎麼跑**。
> 工程要看欄位與匯出，請看 〈[收數據說明](收數據說明.md)〉。

---

## 0. 一頁搞懂

```
觀眾掃 NFC ─→ 看展場網頁 ─→ 走到最後 ─→ 生成「相遇體質」報告
                   │                              │
                   └── 每一下都被記下來 ──────────┘
                        （停多久、點了什麼、看了哪件作品）

你負責的只有兩件事：
  ① 在 Excel 把「句子」寫好         （文案對照表）
  ② 現場讓觀眾掃得到、走得完         （動線與標籤）
```

---

## 1. 你要填的是哪個檔案

| 檔案 | 誰在看 | 做什麼 |
|---|---|---|
| [IDCARD_文案對照表.xlsx](IDCARD_文案對照表.xlsx) | 文案人、設計、企劃 | 寫結果頁要用的每一句文案 |
| 本檔案 | 所有人 | 知道怎麼用上面那份、現場怎麼跑 |

**打開 Excel 後，只看三頁**：`設定` → `文案` → `進度`，其他頁是給工程與設計對照用。

---

## 2. 第一步：設定頁（只有 5 個藍框要改）

打開 `設定` 頁，從左邊數第 3 欄（C 欄）的藍框填數字：

| 項目 | 意思 | 預設 | 改了會影響什麼 |
|---|---|---|---|
| 站點數 | 現場有幾組／幾個攤位 | 22 | 要寫幾份「停留句」 |
| 每組作品數 | 平均每組幾件作品 | 3 | 只影響範例，不增加段數 |
| 每組在場人數 | 一組 1～4 人 | 3 | 真人卡預留幾個名字 |
| 按鈕種類數 | 收藏／語音／留言這類 | 4 | 要寫幾句「偏好句」 |
| 問卷題數 | 結尾問卷，0 就是不做 | 0 | 有題目才多寫問卷句 |

改完看同頁下方的 **總段位數**：那個數字就是「你要寫幾段」。
**每個藍框都有範圍限制**（例：站點 1–200），打錯會被 Excel 擋下來並提示。

> 下面「選填：語感設定」四格（活動名稱、總結名稱、站點叫什麼、作品叫什麼）不影響段數，
> 只是讓範例句更貼近你們的說法。

---

## 3. 第二步：文案頁（真正要動腦的地方）

`文案` 頁只有 **兩欄可以打字**：`文案`（I 欄）、`填寫者`（J 欄）。其他格子都鎖住了，點不動是正常的。

| 欄 | 你要看的內容 |
|---|---|
| A 段位 ID | A001、B008… 對照用的編號，簡報、討論都報這個 |
| C 段位名稱 | 這段是「類型名」還是「停留句」 |
| D 用哪個資料 | 這段會被塞進什麼數字／名字 |
| E 段數 | 這個段位要寫幾份 |
| F 字數上限 | 超過會變粉紅 |
| H 優先度 | **必寫**的先寫，可寫的能省 |
| I 文案 | ✎ 你在這裡打字 |
| J 填寫者 | ✎ 下拉選自己的名字，方便追進度 |
| K 範例 | 可以直接複製到 I 欄再改 |
| L 判準 / 備註 | 什麼情況下這句會被用到 |

### 三條寫作規則（最重要的）

1. **不要寫死數字與名字**，用〈站點名〉〈作品名〉這類尖括號；系統會自動換掉。
   - ✗ 你在第三組停了 2 分 41 秒
   - ✓ 你在〈站點名〉停了 2 分 41 秒
2. **字數守住 F 欄上限**：打完會變淺綠＝合格，粉紅＝太長。
   系統給的是「顯示上限」，手機上會換行，寧可短一點。
3. **照順序寫**：先寫 `必寫` 的第一層（六型說法，最影響報告），
   再寫第二層（站點限定），最後補第三層。

### 怎麼看顏色

| 顏色 | 意思 |
|---|---|
| 淡紫橫列 | 分層小標，不是要填的格子 |
| 淺藍底 | 可以打字（只有 I、J 兩欄） |
| 淺綠 | 這格的字數在範圍內，完成 |
| 粉紅 | 超過字數上限，要縮短 |

---

## 4. 第三步：進度頁（看還差多少）

`進度` 頁會自動算：

- **總段位數 / 必寫段位數**：一共幾段、其中必寫幾段
- **已填段數 / 完成率**：你填了幾格
- **必寫完成率**：先看這個數字，它比整體完成率重要
- **預估剩餘工時**：難度分級計算（輕 5 分鐘／段、中 10、重 18），
  只是粗估，用來排時間，不代表品質

---

## 5. 現場怎麼跑（給現場夥伴）

1. **標籤**：每一組桌面上放一個 NFC 標籤（或桌面小卡上的 QR），
   標籤只要「嗶一下」就能開該組頁面，不用裝 App。
2. **不要催人掃完**：報告的趣味來自「他自己選了哪些」。
   掃得少的人會拿到「你挑得很仔細」的句子，不是「你漏看很多」。
3. **同一組會重複掃**：系統會記成「回訪」與「再相遇」，這是刻意的，不用阻止。
4. **不想被記錄的人**：活動入口要有一行說明（見下方範本），
   並在現場備一份紙本名片；不想掃的人可以單純逛展。

### 入口說明文字（可直接放）

> 這場展覽會記下你「停留多久、看了哪幾組」，
> 用來在最後給你一份「相遇體質」。
> 只記行為、不記姓名；不想被記也能單純逛展，不影響你參觀。

---

## 6. 常見問題

**Q：Excel 打不進去？**
A：只有 `I`、`J` 兩欄能打字。整頁是保護狀態，這是故意的，避免公式被改壞。
若你真的要改結構，跟工程說，改 `tools/brief_model.py` 後重跑產生器。

**Q：改了設定頁的數字，句子會變嗎？**
A：不會自動長出新句子，但「段數」與「要寫幾份」會跟著變。
站點數量變多時，第二層請照新數量多寫幾份（同一模板可以沿用）。

**Q：問卷題數寫 0 可以嗎？**
A：可以，整份體驗 0 題也能跑完；有題目時會多出「問卷句」那一段。

**Q：填了但計算沒變？**
A：Excel 有時不會即時重算。按 `Ctrl` + `Alt` + `F9`（強制重算）再存檔。

**Q：檔案被我改壞了？**
A：原始檔還在 git 裡；也可以請工程重跑 `python tools/build-copy-brief.py` 重新產生。

**Q：能不能兩個人同時填？**
A：可以。請一人填一半（依段位 ID 分），填完把自己的名字打在 J 欄。
不要兩個人同時開同一份檔案存檔，後存的會蓋掉前面的。

---

## 7. 名詞對照

| 名詞 | 意思 |
|---|---|
| 段位 | 一句可以被系統挑中放進報告的文案 |
| 必寫 / 可寫 | 必寫＝每次報告都可能用到；可寫＝符合條件才出現 |
| 六型 | 留下派／掃描派／收集派／探索派／動手派／共鳴派 |
| 四維 | 停留／掃描／互動／路線，決定你是哪一型 |
| 站點 | 現場的一組攤位（NFC 標籤就是「遇到這個人」） |
| 報告 | 最後生成的「相遇體質」頁面，以及推薦你認識的幾組人 |
"""


DATA = """# 收數據說明（給工程）

> 目標：把使用者在展場網頁裡的**停留、點擊、看了哪件作品**記下來，
> 最後用來生成「相遇體質」報告，並推薦他適合認識哪一組。
> 這份文件只講「怎麼收、存在哪、怎麼拿出來」。

---

## 1. 整體流程

```
觀眾手機                         Supabase                      你的電腦
──────────────────────────────────────────────────────────────────────
js/analytics/tracker.js
  push(event)
      │  先寫 localStorage（斷網也留著）
      │
      └── flush() ──POST──▶ public.experience_events ──CSV 匯出──▶ Excel / 分析
                                  │
                                  └── SQL（本文件第 6 節）──▶ 報告要用的百分比
```

三個關鍵決定：

1. **匿名**：只用 `session_id`（瀏覽器本機產生），不記姓名、電話、Email。
2. **先落地再到雲端**：localStorage 當佇列，`pagehide` / 切到背景時補送，
   訊號不好也不會掉資料；送不出去的會留在本機，下次開頁再送。
3. **事件名稱對齊 Excel**：11 種事件與「文案對照表 → 事件頁」一一對應，
   前端不要自己改名，否則對不上文案。

---

## 2. 前端怎麼接（3 行）

`index.html`（或其他會出現的頁面）最上面，其他 script 之前：

```html
<script src="./js/analytics/tracker.js"></script>
<script>
  IDC.track.init({
    event: 'idcard-expo-202612',     // 每一場活動一個代碼
    supabase: {                       // 沒有這段就只存在本機
      url: 'https://<你的專案>.supabase.co',
      anonKey: '<可公開的 anon/publishable key>',
      table: 'events'                 // ⚠️ 建表後請改成 'experience_events'
    },
    debug: false
  });
</script>
```

> 注意：`tracker.js` 預設表名是 `events`，本專案實際表名是 **`experience_events`**，
> 請在上方程式裡明確指定。

### 埋點位置（照 Excel 的事件頁做就好）

| 事件 | 呼叫 | 放在哪 |
|---|---|---|
| `nfc_scan` | `IDC.track.scan('S03','tag-01')` | 掃到 NFC／QR 後、進站點頁前 |
| `nfc_scan_fail` | `IDC.track.scanFail('tag-01','no_support')` | 讀不到標籤時 |
| `station_page_enter` | `IDC.track.pageEnter('S03')` | 站點頁 DOMContentLoaded |
| `station_page_exit` | `IDC.track.pageExit('S03',{scrollPct:.8})` | 離開站點頁（內部會算秒數） |
| `work_view_enter/exit` | `IDC.track.workEnter('S03','w-001')` / `workExit(...)` | 作品卡展開／收起 |
| `card_action` | `IDC.track.action('S03','收藏','w-001')` | 收藏／語音／留言／展開作品 |
| `station_stamp` | `IDC.track.stamp('S03', text)` | 送出留言時（只記長度） |
| `quiz_answer` | `IDC.track.quiz('q1','A')` | 結尾問卷選項 |
| `report_view` | `IDC.track.report('v1')` | 報告頁開啟 |
| `route_step` | 不用埋 | 由 `station_page_enter.from_station` 事後推導 |

`tracker.js` 已經處理好：`pagehide` 補送、可見性切換補送、3 秒批次上傳、
同一事件 id 不重複寫入（資料庫主鍵就是事件 id）。

---

## 3. 資料庫怎麼建

跑一次 migration：

```bash
supabase db push        # 或到 Dashboard → SQL Editor 貼上整份 SQL
```

檔案：[`supabase/migrations/20261210_experience_events.sql`](../supabase/migrations/20261210_experience_events.sql)

重點：

- 主鍵 `id` 是前端產生的事件 id → **重送不會產生重複列**。
- `name` 有 CHECK 限制，只接受那 11 種事件（打錯字會在寫入時就被擋）。
- RLS：**匿名者可寫、不可讀**；只有登入帳號能讀（主辦後台）。
- `ts` 用使用者手機時間，`server_ts` 用伺服器時間；差很多代表手機時鐘不準，
  做「停留時間」統計時**一律用 `dwell_ms`，不要用兩個 ts 相減**。

---

## 4. 怎麼把資料拿出來

### 4-1 最快：Supabase Dashboard

Table Editor → `experience_events` → 右上 Export → **CSV**。
適合現場結束後抓一次全場資料。

### 4-2 只要某一場

```sql
select * from public.experience_events
where event_key = 'idcard-expo-202612'
order by session_id, ts;
```

### 4-3 用程式抓（Node / Python 都可以）

```bash
curl "https://<專案>.supabase.co/rest/v1/experience_events?event_key=eq.idcard-expo-202612&select=*" \\
  -H "apikey: <anon key>" \\
  -H "Authorization: Bearer <登入後的 access token>"
```

> 匿名 key 讀不到資料（RLS），要用登入後的 token；或直接在 Dashboard 匯出。

### 4-4 本機備援

就算完全沒接雲端，`IDC.track.dump()` 會回傳該台手機的全部事件 JSON，
可以用「下載報告」的按鈕順便讓使用者存一份，或現場用同一台裝置匯出。

---

## 5. 匯出之後怎麼變成報告

一個 `session_id` 就是「一個人的一趟旅程」。把同一 session 的事件排好時間軸，
照 Excel「分數」頁算四維，再用「規則」頁判型。

```sql
-- 5-1 每個人的四維原料
select
  session_id,
  sum((payload->>'dwell_ms')::int) filter (where name = 'station_page_exit')  as total_dwell_ms,
  count(distinct payload->>'station_id') filter (where name = 'nfc_scan')      as stations_touched,
  count(*) filter (where name in ('card_action','station_stamp'))             as interactions,
  count(*) filter (where name = 'station_page_enter')                         as enters
from public.experience_events
where event_key = 'idcard-expo-202612'
group by session_id
order by total_dwell_ms desc;
```

```sql
-- 5-2 推薦「適合認識的人」：兩人的共同停留站點越多，越適合互相介紹
with s as (
  select session_id, payload->>'station_id' as st,
         sum((payload->>'dwell_ms')::int) as ms
  from public.experience_events
  where event_key = 'idcard-expo-202612' and name = 'station_page_exit'
  group by 1, 2
)
select a.session_id as who, b.session_id as meet,
       count(*) as shared_stations,
       sum(least(a.ms, b.ms)) as shared_ms
from s a join s b on a.st = b.st and a.session_id < b.session_id
group by 1, 2
having count(*) >= 2
order by shared_ms desc
limit 50;
```

> 對應文案表：`有共同的偏好句`（C018）與第二層「停留句」。
> 也別忘了——**主辦自己知道的「人」**（哪一組氣質接近）可以當第三方資料，
> 用 `station_id` 對到組別，混進推薦權重。

---

## 6. 現場結束的檢查清單

1. `select count(*) from experience_events where event_key = '...'` 有數字 → 有收到。
2. 抽查 3 個 session：時間軸是不是「scan → enter → exit」順序合理。
3. `dwell_ms` 有沒有負值或 0（有代表 exit 沒送對，通常是切頁面時沒 flush）。
4. 看 `nfc_scan_fail` 集中在哪個 tag → 現場補標籤。
5. 匯一份 CSV 存進活動雲端硬碟，並記下 `event_key` 與日期。

---

## 7. 隱私與合規

- 只蒐集**行為**（停留、點擊、裝置尺寸），不蒐集姓名、電話、Email。
- 入口頁要寫明「會被記錄」，並提供不參與的方式（單純逛展）。
- `session_id` 只用來串同一趟旅程，**不要**再跟會員帳號做關聯。
- 活動結束後依主辦規定刪除，或至少去識別化只留統計。
"""


def main():
    (ROOT / "supabase" / "migrations" / "20261210_experience_events.sql").write_text(
        SQL, encoding="utf-8")
    (ROOT / "docs" / "使用說明書.md").write_text(USAGE, encoding="utf-8")
    (ROOT / "docs" / "收數據說明.md").write_text(DATA, encoding="utf-8")
    print("written: sql + 2 docs")


if __name__ == "__main__":
    main()
