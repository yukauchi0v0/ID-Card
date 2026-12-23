# 開業模擬（單人分支版）

掃 QR code 加入 → 大螢幕顯示故事、選項與結果 → 手機只顯示選項 → 走完整個開業流程 → 大螢幕與手機同步顯示公司報告和設計師媒合。

原本的「即時問答」已改為這個單人分支版：一輪只有最早加入的玩家可以操作，其他加入者是可以一起看大螢幕的觀眾。大螢幕是主要的敘事畫面，手機只負責選擇；最後的報告兩邊都會出現。

**目前預設走推薦路線「祖傳機器線」，共 9 步**（`js/game/route.js` 的 `ACTIVE_ROUTE = ROUTES.heritage`）。想回完整隨機版，把 `ACTIVE_ROUTE` 改成 `null`，見〈推薦路線〉一節。

## 頁面

| 頁面 | 用途 |
| --- | --- |
| `quiz-host.html` | 大螢幕（主持人）：建立場次、顯示 QR、開始、時間讀條自動換題、結束、最終報告 |
| `quiz-join.html?s=<場次代碼>` | 手機：輸入名字加入、只顯示選項與作答讀條、等候、最終報告 |

大螢幕建立場次後，網址會帶上 `?s=<場次代碼>`；重新整理或重開同一個網址可以接回該場次。手機則用 `?s=<場次代碼>` 或掃大螢幕上的 QR 加入。

## 使用前準備（只需做一次）

1. Supabase Dashboard → **SQL Editor** → New query，貼上 `supabase/migrations/20261222_live_quiz.sql` 整份內容，按 **Run**。
2. 再開一次 New query，貼上 `supabase/migrations/20261222_quiz_publication.sql` 整份內容，按 **Run**。
   - 這份是把 `quiz_sessions` / `quiz_players` / `quiz_answers` 加進即時推送（`supabase_realtime`）。如果第一次就說 `already member`，略過即可。
3. 確認 `js/config.public.js` 的 Supabase URL 與 publishable key 是正確的。

## 操作方式

1. 用電腦或投影機開大螢幕頁：
   `https://yukauchi0v0.github.io/new-project-idcard/quiz-host.html`
2. 按「建立新場次」→ 畫面會出現場次代碼、加入頁網址與 QR code。（首頁會列出既有場次可接回；「沿用上一場」會接回最近一場，若已結束則用同一個名稱開新場次。）
3. 由一位玩家用手機掃 QR code，輸入名字後按「加入」。其他觀眾也可以加入，但只有最早加入的人能操作；其他人只會看到選項，不能點選。
4. 主持人按「開始這一輪」→ 大螢幕與手機進入第一步。
5. 每一步由操作者用手機選一個選項；大螢幕同步顯示故事、選項與結果。**手機上不顯示題目或故事文字**，只看大螢幕；操作者作答時手機也會同步顯示一條時間讀條。
6. 每一步都有時間讀條，時間到會自動換下一題；主持人不用按「下一步」。時間規則見下表。
7. 最後一步結束後，大螢幕與手機都會出現公司報告（以最早加入的操作者為準）。
8. 想再玩一次可按「再開一輪」建立新場次。

### 時間與逾時規則

| 步驟 | 秒數 | 時間到會怎樣 |
| --- | --- | --- |
| 有選項、未鎖定（作答） | 30 秒 | 未作答會自動送出**第一個開放選項**（`step.allowed[0]`；完整版是選項 A），再自動換題 |
| 選項已送出（揭示） | 3 秒 | 自動換下一步 |
| 沒有選項／已鎖定（身分、結算、開場鎖定） | 8 秒 | 自動前進 |

- 清單中的秒數是 `js/quiz/host.js` 上方的 `ANSWER_MS`、`REVEAL_MS`、`INFO_MS`；手機端的作答讀條使用 `js/quiz/join.js` 的 `ANSWER_MS`。
- 大螢幕的計時以 `quiz_sessions.q_started_at` + `q_duration_ms` 計算；分頁被切到背景時瀏覽器會節流計時器，因此 `host.js` 另有 2 秒輪詢與 `visibilitychange`／`focus` 重新對時，回到前景會自動補上。
- 以前逾時會硬送選項 A，但推薦路線的 A 常是反黑（不開放）選項，導致送不出去而卡關；現在逾時改送第一個開放選項，不再卡住。

## 流程內容

### 推薦路線（預設）：祖傳機器線

`js/game/route.js` 的 `ROUTES.heritage`：

- 開場三步鎖定（只顯示結果、不能改）：
  1. 創業方向：**科技研發**（`tech`）
  2. 核心理念：**創新至上**（`innovation`）
  3. 初始身分：**祖傳資產**（`heritage`）
- 接著六個事件，每題只開放 2 個選項，其餘選項反黑不可點但**不刪除**：

| 步驟 | 事件 | 開放選項（`allowed`） |
| --- | --- | --- |
| 4 | 事件 01 開業第一天（`e1`） | 0 購買高級設備、1 大量投入廣告 |
| 5 | 事件 03 星期三不要喝咖啡（`e3`） | 2 買一杯咖啡，找一位員工先試喝、3 把這件事做成行銷活動，宣傳「星期三無咖啡日」 |
| 6 | 特殊事件：倉庫裡的東西不能亂動（`special-heritage`） | 2 直接啟動機器，看看會發生什麼事、3 把機器改造成公司的新產品 |
| 7 | 事件 11：倉庫裡的機器寄來一封求職信（`11-E`） | 0 正式聘用它，讓它加入公司、2 把它改造成公司的自動化設備 |
| 8 | 事件 13：公司收到一份奇怪的收購邀請（`e13`） | 2 提出合作方案，不直接出售公司、3 拒絕收購，維持公司的自主性 |
| 9 | 事件 14：祖傳機器要求升職，還要求分紅（`14-D`） | 0 正式升任機器為部門主管，給予相應權限、2 讓機器負責管理其他設備，建立自動化部門 |

- 合計 3 + 6 = **9 步**。推薦路線不跑階段結算，事件依 `route.js` 的順序固定出現。
- 反黑選項只是 `dimmed`（不可點）；`buildGame()` 會給每個步驟 `allowed`（可選 index 陣列）與 `dimmed`（不可選 index 陣列）。
- 改推薦路線：改 `route.js` 的 `direction`、`philosophy`、`identity`、`events`（事件 id 與 `allowed`），或直接新增一條 `ROUTES.xxx` 再指 `ACTIVE_ROUTE` 過去。

### 完整隨機版

把 `js/game/route.js` 的 `ACTIVE_ROUTE = null` 即回到完整版：

1. **開業準備**：選擇創業方向 → 選擇核心理念 → 抽出初始身分（7 種，依 `sessionId`、`playerId` 決定）。
2. **第一階段**：創業初期事件與第一階段結算。
3. **第二階段**：依方向與前面的選擇抽取事件，再接第二階段結算。
4. **第三階段**：依前面選擇抽取事件，再接第三階段結算。
5. **第四階段**：依前面選擇抽取事件，最後進入最終報告。
6. **最終報告**：公司方向、理念、身分、六個核心標籤的公司體質、公司說明、選擇留下的重要事件，以及設計師媒合。

完整版的步數會依玩家選擇變動（通常 16–20 步以上）；一個人玩會比較長，這是目前預設改成推薦路線的原因。

## 最終報告與媒合

- 大螢幕與手機都顯示**操作者（最早加入者）**的公司報告；手機的 `renderDone()` 以 `state.target`（`activePlayer(players)`）計算。
- 報告包含：公司方向／理念／身分、六標籤體質、公司說明、留下的重要事件，以及設計師媒合。
- 最終媒合會呈現兩邊的需求：公司最缺的能力（`bottomTag`），以及設計師正在找的公司（`designers.js` 的 `lookingFor`）；報告上會顯示雙方為什麼選了對方。
- 設計師名單目前是 placeholder（設計師 A–F）；換真人時改 `js/game/designers.js`，並同步 `tv-display/config.js`。

## 修改內容

內容都在 `js/game/`，改完推上 GitHub 即可，不需要重新編譯：

| 檔案 | 內容 |
| --- | --- |
| `js/game/route.js` | 推薦路線（方向／理念／身分、事件順序、每題 `allowed`）；`ACTIVE_ROUTE` 開關 |
| `js/game/data.setup.js` | 六個創業方向、六個核心理念、七個初始身分、四個階段 |
| `js/game/events.stage1.js`～`events.stage4.js` | 各階段事件、選項與六個核心標籤、條件抽取 |
| `js/game/content.js` | 共用 `TAGS` 定義與 `event()`／`o()` 小工具 |
| `js/game/data.js` | 合併所有事件、匯出 `EVENTS`／`getEvent` |
| `js/game/designers.js` | 設計師名單（`tag`、`direction`、`lookingFor` 等） |
| `js/game/engine.js` | 分支規則、事件抽取條件、`buildGame()`／`finalProfile()` |
| `js/game/report.js` | 最終報告版面 |

六個核心標籤是「創新、分析、行動、合作、冒險、穩健」。每個選項可以帶多個標籤，最後會加總成公司體質。

`js/quiz/host.js`、`js/quiz/join.js` 只負責流程、計時、渲染與 Supabase 同步；**題目文案不要寫在這兩支**。`quiz-host.html`／`quiz-join.html` 只放版面骨架與 DOM id。

## 資料表

| 表 | 內容 |
| --- | --- |
| `quiz_sessions` | 每場活動：狀態（`lobby` / `question` / `ended`；schema 也接受 `reveal`）、目前第幾步（`q_index`，-1 = 尚未開始）、本步開始時間（`q_started_at`）、本步讀條長度（`q_duration_ms`） |
| `quiz_players` | 每位玩家：暱稱、加入時間（最早加入者為操作者） |
| `quiz_answers` | 每一步的選擇：`q_index` 對應 `buildGame().steps` 的 index，`choice` 是選了哪個選項 |

- `q_index` 在推薦路線是 0–8；完整版會依動態步數增加。
- 這個版本不使用速度分數：選擇只影響分支與最終報告，送出的分數固定為 0。
- 匿名（publishable）金鑰可以讀寫這三張表，沒有登入保護——適合活動現場短期使用，活動結束後可以到 Table Editor 清空。
- 要匯出數據：Supabase Dashboard → Table Editor → 選表 → 右上角匯出 CSV（或 SQL Editor 查詢）。
- 三張表需加入 `supabase_realtime` publication（`20261222_quiz_publication.sql`），大螢幕與手機才會即時收到變更。

## 與 tv-display 的關係

`tv-display/`（電視右半邊的 3D 開業小鎮）會讀同一組 `quiz_sessions` / `quiz_players` / `quiz_answers`，但它**目前還是對應舊的 3 題欄位**（`tv-display/config.js` 的 `QUESTION_MAP`），尚未改成新遊戲的 steps index；活動要開 `tv-display/?live` 前必須先更新 `tv-display/feed.js`，否則小鎮會播錯。詳見 `tv-display/README.md`。

## 測試

```powershell
node --test tests/*.test.js
```

- `tests/game-engine.test.js`：完整版各方向／理念／身分都能走完；推薦路線 9 步、開場鎖死、每題只開放 `allowed`、反黑選項不會被當成答案；最終報告含六標籤與雙向媒合。
- `tests/quiz-flow.test.js`：用假 DOM 與假 Supabase 跑完整輪大螢幕＋手機流程，並確認手機不顯示故事、觀眾不能操作、時間讀條會自動換題、逾時未作答會自動選「第一個開放選項」。
- 手動驗收：大螢幕建場次 → 手機掃 QR → 加入 → 開始 → 每題選項可點 → 作答後揭示 3 秒 → 自動換題 → 時間到自動選第一個開放選項 → 最終報告兩邊一致。
