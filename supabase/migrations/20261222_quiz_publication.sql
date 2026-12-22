-- ---------------------------------------------------------------------------
-- 即時問答：把表加進即時推送（supabase_realtime publication）
--
-- 每張表用 DO 區塊包起來，已經在 publication 裡就略過，
-- 重複執行不會冒出「already member」而中斷。整份貼到 SQL Editor 執行。
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_sessions'
  ) then
    alter publication supabase_realtime add table public.quiz_sessions;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_players'
  ) then
    alter publication supabase_realtime add table public.quiz_players;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_answers'
  ) then
    alter publication supabase_realtime add table public.quiz_answers;
  end if;
end $$;