-- ---------------------------------------------------------------------------
-- 即時問答：把表加進即時推送（supabase_realtime publication）
--
-- 放在單獨一份，因為「already member」會讓整個 SQL 檔中斷，
-- 請在 SQL Editor 整份執行；若第一行是已加入，略過即可。
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.quiz_sessions;
alter publication supabase_realtime add table public.quiz_players;
alter publication supabase_realtime add table public.quiz_answers;
