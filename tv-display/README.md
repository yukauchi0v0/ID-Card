# tv-display ── 電視右半邊「開業小鎮」

展場電視分割畫面的**右邊**：不能互動，只把大家開的公司用 3D 小島呈現出來。
左邊的遊戲（`quiz-host.html` / `quiz-join.html`）完全沒有改動，這個資料夾只「讀」組員後端的資料。

## 怎麼開

| 網址 | 用途 |
| --- | --- |
| `tv-display/` | 示範模式：用假資料，每 30 秒自動開一間公司（空白鍵手動開一間、N 切換 17:00 閉展） |
| `tv-display/?live` | 跟著最新的一場遊戲活動 |
| `tv-display/?session=LQ-XXXX` | 跟著指定的活動代碼（大螢幕上看得到的那個） |

上線後網址會是 `https://yukauchi0v0.github.io/new-project-idcard/tv-display/?live`。

## 跟組員後端怎麼連

- 直接用組員寫好的 `js/quiz/cloud.js` 和 `js/shared/supabase.js` 讀 Supabase，所以**連線設定只有一份**（`js/config.public.js`），他改了這邊自動跟著。
- 只讀不寫：訂閱 `quiz_players`（玩家加入）和 `quiz_answers`（玩家作答）。
- 某位玩家把 `config.js` 裡 `QUESTION_MAP` 列的題目都答完 → 電視上輪到他「開公司」：
  中間方塊依序長出外型、氛圍、配備 → 設計師走進來 → 回到小島蓋好。
- 一次很多人答完會排隊，一間一間播。
- 打開頁面前就玩完的人，會直接出現在小島上（不重播動畫）。

## 組員那邊改題目時，要一起改這裡

只要改 `config.js`：

- `QUESTION_MAP`：第幾題（`q`，從 0 開始）的第幾個選項（從 0 開始）對到哪種公司外觀。
- `nameOf`：公司名稱從哪裡來（現在先用玩家暱稱）。
- `DESIGNERS`：設計師名字、顏色、偏好（之後換成真的設計師）。
- `matchDesigner`：怎麼配對設計師（現在用雙方偏好互相比對）。

**需要組員之後補的資料**（現在的遊戲還是範例問答題）：
1. 讓玩家輸入「公司名稱」（或確定就用暱稱）。
2. 題目改成開公司的選擇題，選項順序告訴我們，對進 `QUESTION_MAP`。
3. 如果配對結果由他那邊算，存一個欄位（例如 `quiz_players.designer`），這邊就改成直接讀，不自己算。

## 檔案

- `index.html`：畫面外框、左邊公司名稱與選項卡
- `world.js`：Three.js 小島世界與開公司特寫
- `config.js`：設計師與題目對應（之後最常改的檔案）
- `feed.js`：接組員的 Supabase 即時資料
- `vendor/three.module.min.js`：Three.js r160（MIT，授權見 `THREE-LICENSE.txt`）
