-- ---------------------------------------------------------------------------
-- 即時問答（Kahoot 風格）資料表
--
-- 對應頁面：quiz-host.html（大螢幕主持）、quiz-join.html（手機作答）
-- 對應程式：js/quiz/cloud.js
--
-- 這份 migration 只新增表與規則，不會動到既有的 experience_events 與雲端存檔表。
-- 可以重複執行（全部使用 if not exists / drop policy if exists）。
-- 整份貼到 Supabase Dashboard → SQL Editor → Run。
-- ---------------------------------------------------------------------------

-- 一場活動 -----------------------------------------------------------------
create table if not exists public.quiz_sessions (
  id          text primary key,                    -- 活動代碼，例如 LQ-2601-AB12
  title       text not null default 'ID CARD 即時問答',
  status      text not null default 'lobby',       -- lobby | question | reveal | ended
  q_index     int  not null default -1,            -- 目前第幾題（-1 = 尚未開始）
  q_started_at timestamptz,                        -- 這一題開始的時間（伺服器時間）
  q_duration_ms int not null default 15000,        -- 每一題作答秒數
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.quiz_sessions drop constraint if exists quiz_sessions_status_check;
alter table public.quiz_sessions add constraint quiz_sessions_status_check
  check (status in ('lobby', 'question', 'reveal', 'ended'));

-- 一位玩家 -----------------------------------------------------------------
create table if not exists public.quiz_players (
  id            text primary key,                  -- 玩家代碼（瀏覽器產生，只含小寫英數字）
  session_id    text not null references public.quiz_sessions(id) on delete cascade,
  nickname      text not null,
  score         int  not null default 0,
  correct_count int  not null default 0,
  joined_at     timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

create index if not exists quiz_players_session_idx
  on public.quiz_players (session_id, score desc);

-- 每一題的作答 -------------------------------------------------------------
create table if not exists public.quiz_answers (
  player_id    text not null references public.quiz_players(id) on delete cascade,
  session_id   text not null references public.quiz_sessions(id) on delete cascade,
  q_index      int  not null,
  choice       int  not null,
  correct      boolean not null,
  elapsed_ms   int  not null,
  points       int  not null,
  answered_at  timestamptz not null default now(),
  primary key (player_id, q_index)
);

create index if not exists quiz_answers_session_idx
  on public.quiz_answers (session_id, q_index, choice);

-- 存取規則 -----------------------------------------------------------------
alter table public.quiz_sessions enable row level security;
alter table public.quiz_players  enable row level security;
alter table public.quiz_answers  enable row level security;

-- 手機與大螢幕都用匿名（publishable）金鑰，沒有登入。
-- 所有頁面都可以讀、可以寫；寫入靠避免撞 id 與限制欄位內容，不做身分驗證。
drop policy if exists "quiz_sessions read anyone" on public.quiz_sessions;
create policy "quiz_sessions read anyone" on public.quiz_sessions
  for select to anon, authenticated using (true);

drop policy if exists "quiz_sessions insert anyone" on public.quiz_sessions;
create policy "quiz_sessions insert anyone" on public.quiz_sessions
  for insert to anon, authenticated with check (true);

drop policy if exists "quiz_sessions update anyone" on public.quiz_sessions;
create policy "quiz_sessions update anyone" on public.quiz_sessions
  for update to anon, authenticated using (true) with check (true);

drop policy if exists "quiz_players read anyone" on public.quiz_players;
create policy "quiz_players read anyone" on public.quiz_players
  for select to anon, authenticated using (true);

drop policy if exists "quiz_players insert anyone" on public.quiz_players;
create policy "quiz_players insert anyone" on public.quiz_players
  for insert to anon, authenticated with check (true);

drop policy if exists "quiz_players update anyone" on public.quiz_players;
create policy "quiz_players update anyone" on public.quiz_players
  for update to anon, authenticated using (true) with check (true);

drop policy if exists "quiz_answers read anyone" on public.quiz_answers;
create policy "quiz_answers read anyone" on public.quiz_answers
  for select to anon, authenticated using (true);

drop policy if exists "quiz_answers insert anyone" on public.quiz_answers;
create policy "quiz_answers insert anyone" on public.quiz_answers
  for insert to anon, authenticated with check (true);

-- 即時推送（大螢幕訂閱題目狀態與作答統計）
-- 另外放在 supabase/migrations/20261222_quiz_publication.sql：
-- 「already member」會讓整份 SQL 中斷，所以分開執行。

-- 匯出用：每一題每個選項的票數 ---------------------------------------------
create or replace view public.quiz_answer_stats as
select session_id, q_index, choice,
       count(*) as votes,
       round(avg(elapsed_ms))::int as avg_elapsed_ms
from public.quiz_answers
group by session_id, q_index, choice;

grant select on public.quiz_sessions, public.quiz_players, public.quiz_answers
  to anon, authenticated;
grant insert, update on public.quiz_sessions to anon, authenticated;
grant insert, update on public.quiz_players  to anon, authenticated;
grant insert on public.quiz_answers to anon, authenticated;
grant select on public.quiz_answer_stats to anon, authenticated;
