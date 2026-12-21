# 即時問答（Kahoot 風格）

掃 QR code 加入 → 手機看讀條、四選一作答 → 大螢幕即時顯示題目與票數 → 最後有總分與排行榜。

## 頁面

| 頁面 | 用途 |
| --- | --- |
| `quiz-host.html` | 大螢幕（主持人）：建立活動、顯示 QR、開始下一題、公布答案、結束、排行榜 |
| `quiz-join.html?session=<活動代碼>` | 手機作答頁：輸入暱稱、讀條、四選一、總分 |

## 使用前準備（只需做一次）

1. Supabase Dashboard → **SQL Editor** → New query，貼上 `supabase/migrations/20261222_live_quiz.sql` 整份內容，按 **Run**。
2. 再開一次 New query，貼上 `supabase/migrations/20261222_quiz_publication.sql` 整份內容，按 **Run**。
   - 這份是把 `quiz_sessions` / `quiz_players` / `quiz_answers` 加進即時推送（`supabase_realtime`）。如果第一次就說 `already member`，略過即可。

## 操作方式

1. 用電腦或投影機開線上版的大螢幕頁：
   `https://yukauchi0v0.github.io/new-project-idcard/quiz-host.html`
2. 按「開始活動」→ 畫面會出現活動代碼、加入頁網址與 QR code。
3. 大家用手機掃 QR code，輸入暱稱後按「加入」。
4. 主持人按「下一題」→ 大螢幕與所有手機同時出現這一題與倒數讀條（15 秒）。
5. 時間到會自動公布答案（也可以提早按「公布答案」），大螢幕會顯示正確選項與各選項票數。
6. 按「下一題」繼續；題目問完按「結束活動」看總排行榜。

## 分數怎麼算

- 答對：1000 分（瞬間作答）到 500 分（壓線作答），依作答秒數線性遞減。
- 答錯或逾時：0 分。
- 同一題只能送一次（資料表主鍵擋重複）。

## 換題目

題目目前是 5 題範例，放在 `js/quiz/state.js` 的 `QUESTIONS`：

```js
{
  id: "q1",
  text: "題目文字",
  options: ["A", "B", "C", "D"],
  answer: 0,          // 正解是第幾個選項（從 0 開始）
  durationMs: 15000   // 每題秒數
}
```

改完推上 GitHub 即可，不需要重新編譯。

## 資料表

| 表 | 內容 |
| --- | --- |
| `quiz_sessions` | 每場活動：狀態（`lobby` / `question` / `reveal` / `ended`）、目前第幾題、該題開始時間與秒數 |
| `quiz_players` | 每位玩家：暱稱、目前總分、答對題數 |
| `quiz_answers` | 每一題的作答：選了哪個、對錯、花多久、得幾分 |
| `quiz_answer_stats`（檢視表） | 每一場／每一題／每個選項的票數與平均作答時間 |

要匯出數據：Supabase Dashboard → Table Editor → 選表 → 右上角匯出 CSV（或 SQL Editor 查詢）。

匿名（publishable）金鑰可以讀寫這三張表，沒有登入保護——適合活動現場短期使用，活動結束後可以到 Table Editor 清空。
