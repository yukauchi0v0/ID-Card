-- ---------------------------------------------------------------------------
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
