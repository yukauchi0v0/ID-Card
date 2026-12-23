# 新版專題 · IDCARD

> NFC 名片 × WebAR × 展場互動  
> 全部是靜態前端（native ESM，無 build step），後端只用 Supabase；push 到 `main` 後由 GitHub Pages 自動部署。

**第一次接手，照這個順序看：**

1. **這份 README** — 有哪些入口、怎麼跑、資料在哪、怎麼改、怎麼上線（約 15 分鐘）。
2. **[docs/QUIZ.md](docs/QUIZ.md)** — 開業模擬（大螢幕＋手機）的完整操作、內容檔案、資料表與測試。
3. **[docs/使用說明書.md](docs/使用說明書.md)**、**[docs/收數據說明.md](docs/收數據說明.md)** — 展場「相遇體質」的文案填寫與匿名數據收集（規劃中，尚未接進頁面）。
4. **`docs/superpowers/`** — 名片、雲端存檔、社群聯絡卡的原始設計文件與實作計畫（要看「為什麼這樣做」時翻）。

---

## 1. 這個專案有什麼

| 體驗 | 入口 | 說明 | 狀態 |
| --- | --- | --- | --- |
| **ID Card 名片** | `/`、`/studio.html`、`/viewer.html` | 上傳卡蓋圖、編輯名片、編譯 AR、存到雲端、發布、產生 QR | 完成 |
| **主網頁** | `/主網頁/index.html` | 品牌形象站（Hero、Solutions、作品集 12 個案例、FAQ、CTA） | 完成 |
| **開業模擬（單人分支版）** | `/quiz-host.html`、`/quiz-join.html?s=` | 大螢幕說故事、手機只選選項；走完 9 步推薦路線後做公司體質與設計師雙向媒合 | 完成，目前活動主推 |
| **開業小鎮（tv-display）** | `/tv-display/`、`?live`、`?session=` | 電視右半邊的 Three.js 小鎮，讀 `quiz_*` 資料表把每位玩家的公司演出來 | 可用；目前仍接舊 3 題欄位，**活動前需更新**（見 §5.4） |
| **相遇體質（analytics）** | `js/analytics/tracker.js`、`docs/` | 匿名停留／點擊事件收集與報告 | 規劃中，**尚未接進任何頁面** |

> 名片體驗與開業模擬共用同一個 Supabase 專案，但**資料表完全分開**（`cards` / `card_versions` 與 `quiz_*`）。  
> `tv-display` 只讀 `quiz_*`，不會改到名片資料。

---

## 2. 線上網址

| 入口 | 網址 |
| --- | --- |
| 首頁（觀看名片／製作名片兩入口） | https://yukauchi0v0.github.io/new-project-idcard/ |
| **ID Card 製作端**（studio） | https://yukauchi0v0.github.io/new-project-idcard/studio.html |
| **主網頁**（形象站） | [https://yukauchi0v0.github.io/new-project-idcard/主網頁/index.html](https://yukauchi0v0.github.io/new-project-idcard/%E4%B8%BB%E7%B6%B2%E9%A0%81/index.html) |
| 觀看端（掃 QR 後的頁面） | `https://yukauchi0v0.github.io/new-project-idcard/viewer.html?card=<8 碼代碼>` |
| **開業模擬・大螢幕**（主持人） | https://yukauchi0v0.github.io/new-project-idcard/quiz-host.html |
| 開業模擬・手機 | 由大螢幕 QR 加入：`https://yukauchi0v0.github.io/new-project-idcard/quiz-join.html?s=<場次代碼>` |
| 開業小鎮（電視右半邊） | https://yukauchi0v0.github.io/new-project-idcard/tv-display/`（`?live` 跟最新場次） |

- 目前 **`new-project-idcard` 與 `ID-Card` 兩個 repo 的 `main` 同步**；`https://yukauchi0v0.github.io/ID-Card/` 也會看到同一份內容。對外請用 `new-project-idcard`。
- `主網頁` 資料夾是中文，網址會顯示 `%E4%B8%BB%E7%B6%B2%E9%A0%81`；上表連結可直接點。
- 手機觀看名片一定要走 `viewer.html?card=<代碼>`；直接開首頁不會有卡片資料。

---

## 3. 最快上手

```bash
# 1. 本機靜態伺服器（相機需要 HTTPS 或 localhost；不要用 file:// 開）
python -m http.server 8767

# 2. 測試（Windows PowerShell 若擋 npm.ps1，用 npm.cmd）
node --test tests/*.test.js     # 或 npm.cmd test
```

- 本機入口：`http://127.0.0.1:8767/`、`/studio.html`、`/viewer.html?card=<代碼>`、`/quiz-host.html`、`/quiz-join.html?s=<場次代碼>`、`/tv-display/`。
- 測試目前 **65 個，全部會過**（約 1.3 秒）；不需要瀏覽器、不需要 build。
- 沒有 build step；改完檔案直接 push `main`，GitHub Actions 會把整個 repo 部署成 GitHub Pages（`.github/workflows/deploy-pages.yml`）。
- Supabase 已經接好（`js/config.public.js`）。`supabase/README.md` 寫的是最初雲端存檔的步驟；**完整 migrations 清單與目前登入方式**看 §6。

**幾個接手時一定要知道的事：**

- **改 `js/studio/**` 或 `js/viewer/**` 的程式時，要一起調高 `js/version.js` 的 `APP_VERSION`**，否則使用者的瀏覽器快取會繼續跑舊模組（見 §9 疑難排解）。
- **展示的文案不要寫在 `quiz-host.html` / `quiz-join.html` 裡**；開業模擬的題目、選項、事件都在 `js/game/`。
- 開業模擬的「手機只顯示選項、不顯示題目」是**刻意的設計**（讓現場觀眾看大螢幕）；不要為了方便把故事搬到手機。
- 開業模擬目前預設走**推薦路線（祖傳機器線）**，由 `js/game/route.js` 控制；要回完整隨機版把 `ACTIVE_ROUTE` 改成 `null`（見 §5.3）。

---

## 4. 目錄結構

```text
index.html / studio.html / viewer.html         名片三入口（首頁、製作端、觀看端）
quiz-host.html / quiz-join.html                開業模擬（大螢幕／手機）
styles.css                                     CSS entry，只負責 @import
styles/                                        tokens、base、landing、setup、studio、viewer、ar、quiz 等
images/                                        根目錄共用圖（card.webp、placeholder.jpg…）
主網頁/                                         形象站（index.html、case.html、styles.css、js/、images/）
                                               _shots/ 是本機截圖工具產物，已被 .gitignore 排除
tv-display/                                     開業小鎮（Three.js）：index.html、world.js、config.js、route.js、feed.js
docs/
  QUIZ.md                                       開業模擬完整說明（操作、內容、資料表、測試）
  使用說明書.md / 收數據說明.md                  相遇體質的文案、現場流程與匿名數據管線
  IDCARD_文案對照表.xlsx                          相遇體質文案表（Excel）
  superpowers/                                  plans/ 與 specs/（名片拆分、雲端存檔、社群連結）
supabase/
  README.md                                     最初 Supabase 設定文件（部分內容已過時，見 §6）
  migrations/                                   5 份 SQL，依 §6 順序執行
js/
  studio/        製作端：main/app/state/dom/auth/cloud/cloud-ui/profile/social-ui/manifest/share/session…
  viewer/        觀看端：main/app/contact/dom/manifest
  ar/            AR 共用核心：state/dom/shell/runtime/scene/content/panel/hud/gestures
  media/         compiler（MindAR）、textures、embeds
  shared/        toast、supabase client、social（社群連結、vCard）
  game/          開業模擬內容與規則：content、data、data.setup、events.stage1~4、designers、engine、report、route
  quiz/          開業模擬流程與後端：cloud（Supabase）、host（大螢幕）、join（手機）、players、qr、state
  analytics/     tracker.js（相遇體質，尚未接頁面）
  utils/         files、format、slug、signature、extension、canvas
tools/           Python 簡報／稽核腳本、move-session.mjs（多為一次性工具，可忽略）
vendor/          fflate.js、qrcode.min.js、supabase.js（不依賴 CDN）
tests/           node --test 測試；mocks/ 是假 Supabase 與假 DOM
.github/workflows/deploy-pages.yml   push main → GitHub Pages
```

空目錄 `_orig_backup/`、`refs/`、`cards/` 是早期備份／卡片包輸出的位置，目前沒有內容。

### 依賴方向

- `js/studio/main.js`、`js/viewer/main.js` 先注入 AR shell，再載入各自的 `app.js`。
- 兩端只透過 `js/ar/runtime.js` 的 `startAr`／`stopAr` 操作 AR；`js/ar/*` 不依賴 studio。
- `js/studio/session.js` 只屬於製作端；viewer 不寫 IndexedDB。
- `js/studio/cloud*.js` 只在已設定 Supabase 且有登入 session 時才寫入雲端。
- `js/game/*` 是純資料與純函式（`buildGame`、`finalProfile`），不碰 DOM；`js/quiz/host.js`、`join.js` 才是 DOM 與 Supabase 的協調層。
- `tv-display/feed.js` 透過 `js/quiz/cloud.js` 讀 `quiz_*`，只讀不寫。

---

## 5. 各系統說明

### 5.1 ID Card 名片

**觀看端（收到名片的人）**

1. 掃名片上的 QR，或開 `viewer.html?card=<8 碼代碼>`。
2. 看到姓名、職稱、公司、電話、Email、網站與「聯絡我」區：
   - 社群按鈕（LINE、Instagram、Threads、Facebook、X、LinkedIn、GitHub、自訂網址）
   - 「儲存名片」下載 `.vcf`
   - 「分享這張名片」用系統分享面板；不支援時複製網址
3. 按「用 AR 看」，允許相機；對準卡蓋圖案，鎖定後可左右滑動換頁／滑動卡蓋換圖案。
4. 按「看完了？聯絡我 →」回到名片頁並自動捲到聯絡區。

> 社群按鈕只產生 http(s) 連結；`javascript:` 等輸入在寫入資料庫前就丟掉，vCard 文字也會轉義。  
> `navigator.share()` 必須在使用者手勢中同步呼叫，程式碼刻意不先 `await`，否則 iOS Safari 會擋下分享。

**製作端（做名片的人）**

1. 開 `/studio.html`。沒登入也能完整試用與編譯，只是不能存雲端或取得公開網址。
2. 「00 雲端帳號」填 **email + 密碼（至少 8 碼）**：第一次按「還沒有帳號？註冊」，之後按「登入」；忘記密碼或不想用密碼時按「忘記密碼／改用登入連結」（magic link 備援）。  
   - 帳號面板的 id：`signInEmail`、`signInPassword`、`signInBtn`、`signUpBtn`、`magicLinkBtn`（在 `studio.html`）。
3. 「名片資訊」填姓名、職稱、公司、電話、Email、網站與社群；空白欄位不會顯示在觀看頁。
4. 上傳 1–8 張卡蓋圖案，順序就是卡蓋位置 1、2、3…。
5. 為每張圖選內容：平面文字、照片、上傳影片、影片連結、互動網頁或 PDF。
6. 在「AR 顯示位置」調整位置、間距、偏移、大小與平放／立起。
7. 按「編譯並進入 AR」，允許相機，確認顯示正常後返回。
8. 按「存到雲端」保存草稿（換手機、隔天回來都能接續）。
9. 按「發布」：上傳最新一版並取得名片代碼、觀看網址與 QR。

**發布與 QR**

- 觀看網址固定為 `viewer.html?card=<8 碼代碼>`；由 `js/studio/share.js` 的 `viewerUrl()` 用**目前網域**組出，所以在 `new-project-idcard` 上線就是該網域的網址。
- 代碼由系統產生，只含小寫英數字（避開 `0/o/1/l`）；改名、改內容、重新發布都不換代碼，舊 QR 可繼續用。
- 重新發布只換最新版本，舊版本仍留在 `card_versions`。
- 發布面板可下載 QR 的 SVG、複製網址、下載卡片包（`cards/<slug>/`：`card.json`、`card.mind`、`media/`）。卡片包是離線備援，可用舊式路徑 `viewer.html?card=cards/<slug>/card.json` 觀看。
- 沒有登入／不想用雲端時，也可以用「下載卡片包（備援）」之靜態路徑。

**本機測試登入**：到 Supabase → Authentication → URL Configuration，把 `http://localhost:8767/studio.html` 加進 Redirect URLs。

### 5.2 主網頁

- 入口：`主網頁/index.html`；案例頁 `主網頁/case.html?slug=case-01`～`case-12`。
- 內容：Hero 輪播、Solutions、四個改變卡片、Numbers、作品集（12 案例）、合作夥伴橫向輪播、部落格、FAQ、CTA、Footer。
- 作品集磁磚與下方輪播都可點進案例頁；輪播持續移動（hover 不暫停）。
- 流體 RWD：`clamp()` 依螢幕寬縮放，桌機／平板／手機無橫向捲軸與文字重疊。
- 作品集圖片目前仍大量使用 `主網頁/images/placeholder.jpg` 佔位；`主網頁/images/` 底下有部分素材可用。

### 5.3 開業模擬（大螢幕＋手機）

> 完整操作、資料表、內容檔案與測試說明在 **[docs/QUIZ.md](docs/QUIZ.md)**；這裡只列接手要知道的重點。

**怎麼玩**

1. 大螢幕開 `quiz-host.html` → 按「建立新場次」（首頁也可以從場次清單接回舊場次，或按「沿用上一場」）→ 畫面出現場次代碼、加入網址與 QR（網址會帶 `?s=<場次代碼>`，重新整理可接回）。
2. 手機掃 QR（或開 `quiz-join.html?s=<代碼>`）→ 輸入名字 → 加入。**最早加入的人是操作者**，其他加入者是可以一起看大螢幕的觀眾（看得到選項但不能點）。
3. 主持人按「開始這一輪」→ 大螢幕與手機同步進入第 1 步。
4. 操作者用手機選選項；大螢幕同步顯示故事、選項、結果。**手機上只有選項與作答讀條，不顯示題目／故事**。
5. 每一步都有時間讀條，時間到自動換下一步；主持人不用按「下一步」。
6. 最後一步結束後，大螢幕與手機都會出現公司報告（含六標籤體質與設計師雙向媒合）。
7. 想再玩一次按「再開一輪」建新場次。

**時間與逾時規則**（常數在 `js/quiz/host.js` 上方）

| 步驟 | 秒數 | 行為 |
| --- | --- | --- |
| 有選項、未鎖定（作答） | 30 秒 | 時間到未答，自動送出**第一個開放選項**（`step.allowed[0]`；完整版是選項 A），然後自動換題 |
| 選項已送出（揭示） | 3 秒 | 自動換下一步 |
| 沒有選項／已鎖定（身分、結算、開場鎖定） | 8 秒 | 自動前進 |

**目前預設路線：祖傳機器線（9 步）**

- 定義在 `js/game/route.js`：`ACTIVE_ROUTE = ROUTES.heritage`。
- 開場三步鎖定：創業方向「科技研發」、核心理念「創新至上」、初始身分「祖傳資產」（只顯示結果、不能改）。
- 六個事件，每題**只開放 2 個選項**，其餘選項反黑不可點但**不刪除**（依現場需求刻意保留）：
  | 步驟 | 事件 | 開放選項 |
  | --- | --- | --- |
  | 4 | 事件 01 開業第一天（`e1`） | 購買高級設備、大量投入廣告 |
  | 5 | 事件 03 星期三不要喝咖啡（`e3`） | 買一杯咖啡，找一位員工先試喝；把這件事做成行銷活動，宣傳「星期三無咖啡日」 |
  | 6 | 特殊事件 倉庫裡的東西不能亂動（`special-heritage`） | 直接啟動機器，看看會發生什麼事；把機器改造成公司的新產品 |
  | 7 | 事件 11 倉庫裡的機器寄來一封求職信（`11-E`） | 正式聘用它，讓它加入公司；把它改造成公司的自動化設備 |
  | 8 | 事件 13 公司收到一份奇怪的收購邀請（`e13`） | 提出合作方案，不直接出售公司；拒絕收購，維持公司的自主性 |
  | 9 | 事件 14 祖傳機器要求升職，還要求分紅（`14-D`） | 正式升任機器為部門主管，給予相應權限；讓機器負責管理其他設備，建立自動化部門 |
- 為什麼是 9 步：完整版一個人玩 16–20 步太長；推薦路線把故事縮成 9 步但保留開頭→轉折→結局。
- **要切回完整隨機版**：把 `js/game/route.js` 的 `ACTIVE_ROUTE = null`（完整版會跑四階段／結算，並依身分與前面的選擇抽事件；步數依選擇變動）。

**修改內容（改完推 GitHub 即可，不需要重新編譯）**

| 檔案 | 內容 |
| --- | --- |
| `js/game/route.js` | 推薦路線：方向／理念／身分、事件順序、每題開放的選項（`allowed`） |
| `js/game/data.setup.js` | 六個創業方向、六個核心理念、七個初始身分、四個階段 |
| `js/game/events.stage1.js` ～ `events.stage4.js` | 各階段事件、選項、六個核心標籤、選項對應的標籤 |
| `js/game/content.js` | 共用標籤定義與小工具（`event()`、`o()`） |
| `js/game/engine.js` | 分支規則、事件抽取條件、時間結算、`buildGame()`／`finalProfile()` |
| `js/game/designers.js` | 設計師名單（`name`、`tag`、`direction`、`lookingFor`…） |
| `js/game/report.js` | 最終報告版面（公司體質、重要事件、雙向媒合） |
| `js/quiz/host.js` / `js/quiz/join.js` | 大螢幕／手機流程與版面；**題目文案不要寫在這兩支** |
| `docs/QUIZ.md` | 規則或操作有改時一起更新 |

六個核心標籤是「**創新、分析、行動、合作、冒險、穩健**」；每個選項可帶多個標籤，最後加總成公司體質。  
設計師名單目前還是 placeholder（設計師 A–F）；要換真人時改 `js/game/designers.js`，並確認 `tv-display/config.js` 的設計師設定一起更新。

**資料表**

| 表 | 內容 |
| --- | --- |
| `quiz_sessions` | 每場活動：狀態（`lobby` / `question` / `ended`；schema 也接受 `reveal`）、目前步數（`q_index`，對應 steps index，-1 = 未開始）、本步開始時間（`q_started_at`）、本步讀條長度（`q_duration_ms`） |
| `quiz_players` | 每位玩家：暱稱、加入時間（最早加入者為操作者） |
| `quiz_answers` | 每一步的選擇：`q_index`、`choice`；分數固定為 0，不計速度 |

- 匿名（publishable）金鑰可讀寫這三張表，**沒有登入保護**——適合活動現場短期使用，結束後到 Table Editor 清空。
- 要匯出數據：Supabase → Table Editor → 選表 → 匯出 CSV（或 SQL Editor）。
- 這三張表需加入 `supabase_realtime` publication（`20261222_quiz_publication.sql`），大螢幕與手機才會即時同步。

**測試與手動驗收**

- `tests/quiz-flow.test.js` 用假 DOM＋假 Supabase 跑完整輪：大螢幕建場次、手機加入、手機不顯示故事、觀眾不能操作、讀條自動換題、逾時自動選第一個開放選項、走完有報告。
- 上線前手動驗收：大螢幕建場次 → 手機掃 QR 加入 → 開始 → 每題選項可點 → 作答後大螢幕揭示 3 秒 → 自動換題 → 時間到會自動選 → 走完的最終報告兩邊一致。

### 5.4 開業小鎮（tv-display）

> 詳細設定與 3D 路線在 **[tv-display/README.md](tv-display/README.md)**。

- 展場電視分割畫面的**右半邊**：不能互動，把玩家開的公司用 3D 小島演出來；只讀 `quiz_*`。
- 開啟方式：
  | 網址 | 用途 |
  | --- | --- |
  | `tv-display/` | 示範模式（假資料；每 30 秒自動開一間；空白鍵手動、N 切換 17:00 閉展） |
  | `tv-display/?live` | 跟著最新的一場開業模擬 |
  | `tv-display/?session=LQ-XXXX` | 跟著指定場次代碼 |
  | `tv-display/?speed=2` | 兩倍速播放 |
  | `tv-display/?classic` | 舊版三步驟示範；`?nodemo` 不播示範 |
- **待更新**：`tv-display/feed.js` 目前仍用 `config.js` 的舊 3 題 `QUESTION_MAP`（q0 focus、q1 culture、q2 item）去對應 `quiz_answers`。新的開業模擬 `q_index` 是 **steps 的 index**（推薦路線 0–8；0–2 是方向／理念／身分），所以 **`?live` / `?session=` 現在會播錯**。活動要用 tv-display 前，先把 `feed.js` 改成讀新的事件欄位／標籤（或由大螢幕端寫入一個對應欄位），再更新 `config.js`。
- 兩個 `route.js` 不同，不要搞混：
  - `js/game/route.js`：遊戲步數與每題開放的選項（玩法）。
  - `tv-display/route.js`：3D 小鎮的動畫腳本（祖傳機器線的視覺演出，15 個事件）。

### 5.5 相遇體質（analytics，規劃中）

- `docs/使用說明書.md`：給文案人與現場夥伴，說明 [docs/IDCARD_文案對照表.xlsx](docs/IDCARD_文案對照表.xlsx) 怎麼填、現場怎麼跑。
- `docs/收數據說明.md`：給工程，說明 `js/analytics/tracker.js` 怎麼接、`public.experience_events` 怎麼建、資料怎麼匯出。
- `js/analytics/tracker.js`：匿名事件追蹤器（localStorage 佇列、`pagehide` flush、11 種事件）；**目前沒有被任何 HTML 載入**（grep 只出現在檔內註解）。要啟用時照 `docs/收數據說明.md` 在頁面頂端加 3 行 `IDC.track.init(...)`，並執行 `20261210_experience_events.sql`。
- 這是獨立的規劃，和開業模擬的 `quiz_*` 資料表無關。

---

## 6. Supabase 與資料表

- 連線設定：`js/config.public.js`（`SUPABASE_URL`、`SUPABASE_KEY`，publishable key 可公開；**不要放 `service_role`**）。
- 專案：`https://wvtkvtomfzhgmmlaxyuj.supabase.co`（目前 Pages 線上版使用）。
- 建立 client 的唯一入口：`js/shared/supabase.js`；`vendor/supabase.js` 是 supabase-js UMD。

**Migrations（照順序貼到 SQL Editor 執行；皆可重複執行）**

| 順序 | 檔案 | 用途 |
| --- | --- | --- |
| 1 | `supabase/migrations/20261124_cloud_save.sql` | `profiles`、`cards`、`card_versions` 表、RLS、Storage bucket `card-assets`、`get_public_card()` |
| 2 | `supabase/migrations/20261124_cloud_save_grants.sql` | 補 PostgREST 角色 GRANT（沒有這份，登入後會 `permission denied`） |
| 3 | `supabase/migrations/20261210_experience_events.sql` | 相遇體質匿名事件表 `experience_events` |
| 4 | `supabase/migrations/20261222_live_quiz.sql` | `quiz_sessions`、`quiz_players`、`quiz_answers` 及匿名校驗 |
| 5 | `supabase/migrations/20261222_quiz_publication.sql` | 把三張 quiz 表加入 `supabase_realtime` |

**登入（Auth）**

- 製作端主要方式：**email + 密碼**（`signInWithPassword`／`signUpWithPassword`，密碼至少 8 碼），不寄信、不受 Supabase 內建信箱速率限制。
- 備援：magic link（`signInWithEmail` → `signInWithOtp`，按「忘記密碼／改用登入連結」）。
- Dashboard → Authentication：Email provider 開啟；URL Configuration 的 Site URL / Redirect URLs 設為 `https://yukauchi0v0.github.io/new-project-idcard/studio.html`（本機再加 `http://localhost:8767/studio.html`）。
- 注意：`supabase/README.md` 仍只寫舊的 magic link 流程與 cloud_save migration；**實際請以本節與程式碼為準**。

**RLS / 權限**

- `profiles`、`cards`、`card_versions`：只有登入者能讀寫自己的資料；觀看端只透過 `get_public_card(<code>)` 讀已發布版本。
- `quiz_*`：匿名 publishable key 可讀寫（現場單人操作，沒有登入）；不存姓名／個資，暱稱由玩家自填。
- `experience_events`：匿名 `session_id`（瀏覽器本機產生），不記姓名、電話、Email。

---

## 7. 設計與風格

- 全站 tokens 在 `styles/tokens.css`。主視覺：灰白底 `#ECEBE6`、純藍 `#0000FF`、純黑 `#0A0A0A`、直角色塊、硬陰影 `4px 4px 0 #0A0A0A`。
- 開業模擬（`quiz-host.html` / `quiz-join.html`）已套用 studio 風格，`theme-color` 為 `#ecebe6`，讀條、選項卡、最終報告都沿用同一套 tokens。
- 共用的 UI 小工具：`js/shared/toast.js`。

---

## 8. 測試

```bash
node --test tests/*.test.js     # 或 npm.cmd test
```

- 目前 **65 pass / 0 fail**（11 個檔：auth、cloud-row、game-engine、manifest、quiz-cloud、quiz-flow、quiz-state、social、structure、viewer-manifest、viewer-source）。
- `tests/game-engine.test.js`：完整版每個方向／理念／身分都能走完；推薦路線 9 步、開場鎖死、只開放 allowed 選項、反黑選項不會被當答案。
- `tests/quiz-flow.test.js`：假 DOM＋假 Supabase 跑完整輪（大螢幕＋手機）、逾時自動換題、觀眾只讀、最終報告。
- `tests/quiz-state.test.js`：`js/quiz/state.js` 還保留舊「即時問答」的計分函式與 `QUESTIONS`，這個檔仍在測它們；目前 host/join 不再使用這些計分，但 join 仍用 `makePlayerId()`。要刪舊函式記得一起改測試。
- 瀏覽器回歸（名片 AR）：需支援 WebGL 的 Chrome；headless SwiftShader 可跑，但一張圖編譯可能 >90 秒，請等 180 秒；**不要加 `--disable-gpu`**（MindAR 的 TensorFlow kernel 會退回 CPU 而失敗）。

社交聯絡卡的瀏覽器回歸（不需相機、不需編譯）：

1. 在 `cards/test-card/` 放一份 `card.json`（含 `profile.links`）與任意 `card.mind`。
2. 開 `viewer.html?card=cards/test-card/card.json`。
3. 確認名片一打開就看得到「聯絡我」與社群網址；`javascript:` 會被忽略；AR 鎖定後 HUD 出現「看完了？聯絡我」，按下回名片並捲到聯絡區。
4. 「儲存名片」下載 `.vcf`；「分享這張名片」在支援的瀏覽器開系統分享，不支援時複製網址。

---

## 9. 部署

### GitHub Pages

- 倉庫已開 GitHub Pages（`main`）；`.github/workflows/deploy-pages.yml` 在 push `main` 或手動 `workflow_dispatch` 時執行：`touch .nojekyll` → `upload-pages-artifact`（path `.`）→ `deploy-pages`。
- 沒有 build 產物，整包 repo 直接上線；`index.html`、`studio.html`、`viewer.html`、`quiz-host.html`、`quiz-join.html`、`主網頁/`、`tv-display/`、`styles/`、`js/`、`vendor/` 都會部署。
- 兩個 remote：`origin`（`yukauchi0v0/ID-Card`）與 `newproj`（`yukauchi0v0/new-project-idcard`）。目前兩邊 `main` 同步；對外主要用 `newproj`。
- 部署流程通常是：改檔 → `node --test tests/*.test.js` → `git add` → commit → `git push newproj main`（必要時 `git push origin main`）→ 等 Actions 完成。

### Netlify Drop（備援）

把整個專案資料夾（含 HTML、`styles/`、`js/`、`vendor/`、`主網頁/`、`tv-display/`）拖到 Netlify Drop，不要只拖 `index.html`，也不要帶 `.git`。

### 版本快取

`js/studio/main.js`、`js/viewer/main.js` 用 `js/version.js` 的 `APP_VERSION` 動態載入 `app.js?v=...`；**改到 studio 或 viewer 的程式時要一起調高 `APP_VERSION`**。開業模擬的 `host.js`、`join.js`、`engine.js` 沒有做版本參數，改完請提醒現場重新整理（或使用無痕／清快取）。

---

## 10. 疑難排解

**換一台裝置登入後畫面是空的**

雲端草稿要靠卡蓋圖才還原得起來，所以「存到雲端成功」一定要連卡蓋圖一起上去。早期版本的卡蓋圖是 `<img>`、沒有 `toBlob()`，上傳時會被靜默跳過，雲端只剩卡片資料列，換裝置登入時整份草稿就被丟棄。現在的作法：

- `js/studio/cloud.js` 的 `imageToPngBlob()` 會把 `<img>` 用 canvas 轉成 PNG 再上傳；轉不出來就丟錯，畫面顯示「儲存草稿失敗」。
- 入口 `main.js` 用 `APP_VERSION` 動態載入 app，避免新版上線後瀏覽器還在跑舊模組快取。
- 排查：登入後按「存到雲端」，確認 toast 是「已存到雲端。」；仍空白就開 DevTools → Application → Storage，看 `card-assets/<uid>/draft/covers/1.png` 是否存在。

**開業模擬：手機按不了選項／有人玩不完**

- 只有**最早加入的人**是操作者；其他人是觀眾（看得到選項但不能點）。
- 操作者送出後，手機顯示「已送出，請看大螢幕。」是正常的；要等大螢幕揭示（3 秒）後自動換題才會再開放。
- 大螢幕必須維持在前景且**用最新版頁面**；背景分頁的計時器會被瀏覽器節流。`host.js` 已有 2 秒輪詢與 `visibilitychange`／`focus` 重新對時；若大螢幕休眠或網路斷線，回到前景後會自動補上。
- 舊版曾在逾時時硬送「選項 A」，但推薦路線的 A 常是反黑選項，造成卡死；現在逾時改送**第一個開放選項**，並用 `handleTimeout` 自動推進，不再卡住。
- 若仍卡住：按大螢幕「重新整理」，或按「再開一輪」建新場次；手機用 `quiz-join.html?s=新代碼` 重新加入。場次資料在 `quiz_*`，可以到 Table Editor 檢查 `q_index` 與 `status`。

**電話／平板看到的還是舊版**

開業模擬的 JS 沒有版本參數，請強制重新整理（電腦 Ctrl/Cmd+Shift+R、手機清該網站資料或無痕）。名片頁則確認 `APP_VERSION` 已調高。

**Magic link 沒收到**

Supabase 內建寄信有速率限制（免費方案每小時數封）；改用「email + 密碼」登入／註冊，或到 Authentication → Users 手動建帳號，或改用自己的 SMTP。

**其他**

- 一般瀏覽器相機權限需要 HTTPS 或 localhost；iOS 請 Safari 16.4+；多數 Android 內建瀏覽器不支援相機，請用 Chrome／Safari。
- MindAR 靠紋理追蹤；大面積素色、反光、特徵太少的圖案不穩，霧面卡套通常比調參數有效。內容越大、離卡越遠，抖動越明顯，先降到 70–80% 試。
- 預設穩定度：`filterMinCF: 0.0005`、`filterBeta: 100`、`missTolerance: 12`；要更即時可在設定改成「平衡」或「靈敏」。
- 主網頁的資料夾是中文，若自己部署到非 GitHub Pages 的伺服器，記得處理 URL 編碼。

---

## 11. 已知限制與交接備忘

**還沒做完／要注意的**

1. **開業模擬設計師名單是 placeholder**（`js/game/designers.js` 的設計師 A–F、「設計師 A」等）；要換成真的設計師與作品，改 `name`、`tag`、`direction`、`lookingFor`，並同步 `tv-display/config.js`。
2. **`tv-display` 的即時模式仍接舊 3 題欄位**（`tv-display/config.js` 的 `QUESTION_MAP`）；活動要 `?live` 前先改 `feed.js` 對應新 `q_index`（steps index）或新的事件欄位，否則小鎮會播錯。
3. **相遇體質（`js/analytics/tracker.js`、`docs/*.md`、`experience_events`）尚未接進任何頁面**；`docs/IDCARD_文案對照表.xlsx` 也還是規劃文件。要啟用時照 `docs/收數據說明.md` 在頁面加 `IDC.track.init(...)`。
4. `js/quiz/state.js` 還留著舊「即時問答」的計分函式與 `QUESTIONS`；目前 host 不用、join 只用 `makePlayerId()`。`tests/quiz-state.test.js` 仍測舊函式，要刪除時一起改測試。
5. 推薦路線預設開啟（`js/game/route.js` 的 `ACTIVE_ROUTE = ROUTES.heritage`）；要回完整隨機版改 `null`，但一輪步數會變長，現場節奏要重抓。
6. 開業模擬沒有登入保護、匿名可讀寫 `quiz_*`；活動結束後到 Table Editor 清空，或加 RLS／定期清理。
7. 主網頁作品集圖片仍多用 `placeholder.jpg`；要換正式素材時放 `主網頁/images/` 並改 `主網頁/js/main.js`、`lower.js`（案例頁資料在 `case.html`／`js/`）。
8. 倉庫有少量早期備份與工具檔（`主網頁/index.backup.html`、`index.html.bak_*`、`_shots/`、`docs/_audit*.txt` 等），`.gitignore` 已排除部分；不要拿它們當正式入口。
9. `js/version.js` 的 `APP_VERSION` 目前是 `2026-11-26.1`；改到 studio/viewer 程式請一起更新。

**交接快速索引**

| 我想改… | 去哪改 |
| --- | --- |
| 名片樣式／流程 | `styles/`、`js/studio/`、`js/viewer/` |
| 名片發布／QR | `js/studio/share.js`、`js/studio/cloud-ui.js`、`js/studio/cloud.js` |
| 主網頁文案／案例 | `主網頁/index.html`、`主網頁/js/main.js`、`mid.js`、`lower.js`、`case.html` |
| 開業模擬的題目／選項／結局 | `js/game/events.stage*.js`、`data.setup.js`、`route.js` |
| 開業模擬的推薦路線與開放選項 | `js/game/route.js`（`allowed`） |
| 開業模擬的時間、讀條、自動換題 | `js/quiz/host.js`（`ANSWER_MS`／`REVEAL_MS`／`INFO_MS`）、`js/quiz/join.js`（`ANSWER_MS`） |
| 開業模擬的頁面文案 | `quiz-host.html`、`quiz-join.html`、`js/game/report.js` |
| 開業模擬的設計師媒合 | `js/game/designers.js`、`js/game/engine.js`（`finalProfile`） |
| 電視 3D 小鎮 | `tv-display/world.js`、`tv-display/config.js`、`tv-display/route.js` |
| Supabase 結構 | `supabase/migrations/`、`js/config.public.js` |
| 相遇體質文案／數據 | `docs/使用說明書.md`、`docs/收數據說明.md`、`docs/IDCARD_文案對照表.xlsx`、`js/analytics/tracker.js` |

---

## 12. 版本紀錄

- `v0.1.0`：最初的弧形文字卡版本
- `v0.2.0`：平面內容、卡蓋多 target、內容面板、位置控制、本機儲存
- 模組化重構：把單檔拆成 native ESM 模組與分層 CSS，行為不變
- 三入口版本：`/` 首頁、`/studio.html` 製作端、`/viewer.html` 觀看端；名片資訊、靜態卡片包、QR 分享
- 雲端存檔：email 登入、Supabase 草稿、`?card=<8 碼代碼>` 短網址、改名不換網址、重新發布不動 QR
- 新版專題：搬進新倉庫 `new-project-idcard`、新增流體 RWD 主網頁（`主網頁/`）、作品集案例頁、首頁大圖復原
- 開業模擬：即時問答改為單人分支版；大螢幕敘事＋手機只顯示選項；時間讀條自動換題；雙向媒合公司報告
- 推薦路線：新增祖傳機器線（9 步；開場鎖定方向／理念／身分；每題只開放部分選項、其餘反黑不可點）；逾時改自動選第一個開放選項；開業模擬頁面套用 studio 風格
- 2026-12-23：推薦路線與時間讀條上線（`new-project-idcard` 與 `ID-Card` 兩個 repo 的 `main` 同步）；README 改寫成交接版，`docs/QUIZ.md` 補上推薦路線與時間規則
