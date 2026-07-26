-- ============================================================================
-- FSRS v8.1 — Supabase Schema (Full DDL)
-- Zero-ambiguity, schema-first, production-ready.
-- ============================================================================

-- 0. EXTENSIONS
create extension if not exists "pgcrypto"  with schema extensions;
create extension if not exists "pg_trgm"   with schema extensions;  -- fuzzy text search

-- 1. ENUMS
create type public.position_type as enum (
  'GK',   -- Kaleci
  'CB',   -- Stoper
  'FB',   -- Bek
  'CM',   -- Orta Saha
  'WING', -- Kanat
  'FW'    -- Forvet
);

create type public.metric_value_type as enum (
  'numeric',    -- tek sayi (maxSpeedKmH)
  'percentage', -- yuzde (savePercentage)
  'per_match',  -- mac basi (savesPerMatch)
  'compound'    -- nested JSON (passAccuracyZones)
);

create type public.foot_enum as enum ('Left', 'Right', 'Both');
create type public.risk_level as enum ('Low', 'Medium', 'High');
create type public.report_status as enum ('draft', 'final', 'archived');

-- 2. CORE TABLES

create table public.scouts (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  uuid unique references auth.users(id) on delete cascade,
  handle        text not null unique check (char_length(handle) between 3 and 30),
  full_name     text not null,
  avatar_url    text,
  org_name      text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.players (
  id                uuid primary key default gen_random_uuid(),
  source_id         text,                                -- external API id (FotMob, TM)
  source_slug       text,                                -- URL slug
  name              text not null,
  first_name        text,
  last_name         text,
  birth_date        date,
  age               smallint generated always as (date_part('year', age(birth_date))) stored,
  height_cm         smallint check (height_cm between 100 and 250),
  weight_kg         smallint check (weight_kg between 30 and 150),
  foot              foot_enum,
  citizenship       text[] default '{}',
  position          position_type not null,
  secondary_positions position_type[] default '{}',
  shirt_number      smallint check (shirt_number between 1 and 99),
  team_name         text,
  team_id           text,
  league_name       text,
  image_url         text,
  market_value_raw  text,                                -- "€85.0m"
  market_value_num  numeric(10,2),                       -- 85.0 (milyon EUR)
  agent_name        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index idx_players_name_trgm on public.players using gin (name gin_trgm_ops);
create index idx_players_position on public.players (position);
create index idx_players_team on public.players (team_name);
create index idx_players_mv on public.players (market_value_num desc);

-- 3. CONTRACTS (1:1 with players, but versioned)

create table public.contracts (
  id                uuid primary key default gen_random_uuid(),
  player_id         uuid not null references public.players(id) on delete cascade,
  signed_date       date,
  expiry_date       date,
  extension_option  boolean default false,
  wage_per_year_raw text,
  wage_per_year_num numeric(10,2),                       -- milyon EUR
  release_clause_raw text,
  release_clause_num numeric(10,2),
  is_active         boolean default true,
  created_at        timestamptz not null default now()
);

create index idx_contracts_player on public.contracts (player_id);

-- 4. METRIC DEFINITIONS (dynamic schema — Phase 2 plug-and-play)

create table public.metric_groups (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,                      -- 'saving', 'passing', 'physical'
  label_tr    text not null,                             -- 'Kurtarış'
  label_en    text not null,                             -- 'Saving'
  sort_order  smallint not null default 0
);

create table public.metric_definitions (
  id              uuid primary key default gen_random_uuid(),
  group_id        uuid not null references public.metric_groups(id) on delete cascade,
  key             text not null,                         -- programmatic key, e.g. 'psxgGa'
  label_tr        text not null,                         -- 'PSxG-GA'
  label_en        text not null,                         -- 'PSxG-GA'
  value_type      metric_value_type not null default 'numeric',
  unit            text,                                  -- 'km/h', '%', 'm'
  positions       position_type[] not null default '{}', -- hangi mevkilerde gecerli
  is_percentile   boolean default false,
  min_val         numeric,
  max_val         numeric,
  sort_order      smallint not null default 0,
  created_at      timestamptz not null default now(),
  unique (group_id, key)
);

create index idx_metric_def_positions on public.metric_definitions using gin (positions);

-- 5. REPORTS (core transactional entity)

create table public.reports (
  id                      uuid primary key default gen_random_uuid(),
  scout_id                uuid not null references public.scouts(id) on delete cascade,
  player_id               uuid not null references public.players(id) on delete cascade,
  report_id_external      text,                          -- 'GK-0524-0001'
  status                  report_status not null default 'draft',
  version                 smallint not null default 1,
  overall_score           smallint check (overall_score between 0 and 100),
  potential_score         smallint check (potential_score between 0 and 100),
  transfer_recommendation text,                          -- 'HIGH PRIORITY — ...'
  scout_notes             text,
  risk_factor             risk_level default 'Low',
  ai_ceiling              smallint check (ai_ceiling between 0 and 100),
  ai_floor                smallint check (ai_floor between 0 and 100),
  ai_best_position        position_type,
  ai_similar_players      text,
  season                  text,                          -- '2025/2026'
  data_sources            text[] default '{}',
  generated_at            timestamptz not null default now(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  
  constraint unique_scout_player unique (scout_id, player_id, season)
);

create index idx_reports_scout   on public.reports (scout_id);
create index idx_reports_player  on public.reports (player_id);
create index idx_reports_status  on public.reports (status);
create index idx_reports_overall on public.reports (overall_score desc);

-- 6. REPORT METRICS (EAV-style, JSONB payload for maximum flexibility)

create table public.report_metrics (
  id              uuid primary key default gen_random_uuid(),
  report_id       uuid not null references public.reports(id) on delete cascade,
  metric_def_id   uuid not null references public.metric_definitions(id) on delete restrict,
  value_jsonb     jsonb not null default '{}',           -- {"total": 2.8, "percentile": 85}
  created_at      timestamptz not null default now(),
  unique (report_id, metric_def_id)
);

create index idx_report_metrics_report on public.report_metrics (report_id);
create index idx_report_metrics_jsonb  on public.report_metrics using gin (value_jsonb);

-- 7. RADAR SCORES (denormalized for fast query, 1:1 with report)

create table public.radar_scores (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null unique references public.reports(id) on delete cascade,
  -- GK-aligned axes (hardcoded for now; dynamic in Phase 2)
  shot_stopping  smallint check (shot_stopping between 0 and 100),
  distribution   smallint check (distribution between 0 and 100),
  area_control   smallint check (area_control between 0 and 100),
  reflexes       smallint check (reflexes between 0 and 100),
  agility        smallint check (agility between 0 and 100),
  decision_making smallint check (decision_making between 0 and 100),
  created_at     timestamptz not null default now()
);

-- 8. POSITION-SPECIFIC METRIC BINDINGS (Phase 2 scaffolding)

create table public.position_metric_bindings (
  id            uuid primary key default gen_random_uuid(),
  position      position_type not null,
  metric_def_id uuid not null references public.metric_definitions(id) on delete cascade,
  is_primary    boolean default false,
  sort_order    smallint not null default 0,
  unique (position, metric_def_id)
);

create index idx_pmb_position on public.position_metric_bindings (position);

-- 9. HISTORICAL / TIMELINE TABLES

create table public.club_history (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players(id) on delete cascade,
  club_name     text not null,
  from_year     text,                                    -- '2015'
  to_year       text,                                    -- '2021'
  appearances   smallint,
  goals         smallint default 0,
  assists       smallint default 0,
  fee_raw       text,                                    -- '€65.0m', 'Bedelsiz'
  fee_num       numeric(10,2),
  created_at    timestamptz not null default now()
);

create index idx_club_history_player on public.club_history (player_id);

create table public.national_team_history (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete cascade,
  team_name   text not null,
  caps        smallint default 0,
  goals       smallint default 0,
  debut_date  date,
  created_at  timestamptz not null default now()
);

create index idx_nth_player on public.national_team_history (player_id);

create table public.mv_history (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete cascade,
  recorded_at date not null,
  value_num   numeric(10,2) not null,                    -- milyon EUR
  team_name   text,
  created_at  timestamptz not null default now()
);

create index idx_mv_player on public.mv_history (player_id);
create index idx_mv_date   on public.mv_history (recorded_at);

create table public.injury_history (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players(id) on delete cascade,
  injury_type   text not null,
  start_date    date,
  end_date      date,
  days_missed   smallint,
  games_missed  smallint,
  created_at    timestamptz not null default now()
);

create index idx_injury_player on public.injury_history (player_id);

create table public.trophies (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players(id) on delete cascade,
  competition   text not null,
  team_name     text,
  seasons_won   text[] default '{}',
  ccode         text,                                    -- 'ITA', 'FRA'
  created_at    timestamptz not null default now()
);

create index idx_trophies_player on public.trophies (player_id);

-- 10. SPATIAL / EVENT TABLES

create table public.actions (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports(id) on delete cascade,
  x           numeric(5,1) not null,                     -- 0–105 (pitch coordinate)
  y           numeric(5,1) not null,                     -- 0–68
  action_type text not null,                             -- 'pass_success','pass_fail','shot','tackle','interception','dribble'
  created_at  timestamptz not null default now()
);

create index idx_actions_report on public.actions (report_id);
create index idx_actions_type   on public.actions (action_type);

create table public.shotmap (
  id              uuid primary key default gen_random_uuid(),
  report_id       uuid not null references public.reports(id) on delete cascade,
  x               numeric(5,1),                          -- pitch coordinate
  y               numeric(5,1),
  goal_crossed_y  numeric(5,1),                          -- 0–100 (goal frame Y)
  goal_crossed_z  numeric(5,1),                          -- 0–100 (goal frame Z)
  event_type      text not null,                          -- 'Goal','Saved','Blocked'
  is_on_target    boolean default false,
  is_blocked      boolean default false,
  expected_goals  numeric(6,3),
  shot_type       text,                                   -- 'RightFoot','LeftFoot','Head'
  situation       text,                                   -- 'RegularPlay','SetPiece','Penalty'
  player_name     text,
  team_color      text,
  match_date      text,
  created_at      timestamptz not null default now()
);

create index idx_shotmap_report on public.shotmap (report_id);

create table public.heatmap (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports(id) on delete cascade,
  x           numeric(5,1) not null,
  y           numeric(5,1) not null,
  intensity   smallint default 1,
  created_at  timestamptz not null default now()
);

create index idx_heatmap_report on public.heatmap (report_id);

-- 11. SEASON STATS (denormalized summary per season)

create table public.season_stats (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players(id) on delete cascade,
  season      text not null,                              -- '2025/2026'
  appearances smallint default 0,
  goals       smallint default 0,
  assists     smallint default 0,
  rating      numeric(4,2),
  minutes     int default 0,
  tournaments text[] default '{}',
  created_at  timestamptz not null default now(),
  unique (player_id, season)
);

create index idx_season_stats_player on public.season_stats (player_id);

-- 12. PLAYER TRAITS / STRENGTHS-WEAKNESSES

create table public.player_traits (
  id          uuid primary key default gen_random_uuid(),
  report_id   uuid not null references public.reports(id) on delete cascade,
  trait_type  text not null check (trait_type in ('strength', 'weakness')),
  description text not null,
  sort_order  smallint default 0,
  created_at  timestamptz not null default now()
);

create index idx_traits_report on public.player_traits (report_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.scouts            enable row level security;
alter table public.players           enable row level security;
alter table public.reports           enable row level security;
alter table public.report_metrics    enable row level security;
alter table public.radar_scores      enable row level security;
alter table public.actions           enable row level security;
alter table public.shotmap           enable row level security;
alter table public.heatmap           enable row level security;
alter table public.contracts         enable row level security;
alter table public.club_history      enable row level security;
alter table public.national_team_history enable row level security;
alter table public.mv_history        enable row level security;
alter table public.injury_history    enable row level security;
alter table public.trophies          enable row level security;
alter table public.season_stats      enable row level security;
alter table public.player_traits     enable row level security;
-- lookup tables (metric_definitions, etc.) are public-read

-- Scouts see only their own data
create policy scout_self on public.scouts
  for all using (auth_user_id = auth.uid());

-- Reports: scout owns, or team-members if org support later
create policy report_owner on public.reports
  for all using (scout_id in (select id from public.scouts where auth_user_id = auth.uid()));

create policy report_metrics_owner on public.report_metrics
  for all using (report_id in (select id from public.reports where scout_id in (select id from public.scouts where auth_user_id = auth.uid())));

create policy radar_scores_owner on public.radar_scores
  for all using (report_id in (select id from public.reports where scout_id in (select id from public.scouts where auth_user_id = auth.uid())));

create policy actions_owner on public.actions
  for all using (report_id in (select id from public.reports where scout_id in (select id from public.scouts where auth_user_id = auth.uid())));

create policy shotmap_owner on public.shotmap
  for all using (report_id in (select id from public.reports where scout_id in (select id from public.scouts where auth_user_id = auth.uid())));

create policy heatmap_owner on public.heatmap
  for all using (report_id in (select id from public.reports where scout_id in (select id from public.scouts where auth_user_id = auth.uid())));

create policy player_traits_owner on public.player_traits
  for all using (report_id in (select id from public.reports where scout_id in (select id from public.scouts where auth_user_id = auth.uid())));

-- Players are read-only across platform (shared data pool)
create policy players_read on public.players
  for select using (true);

-- All child tables of players (club_history, mv_history, etc.) readable
create policy club_history_read on public.club_history for select using (true);
create policy nth_read on public.national_team_history for select using (true);
create policy mv_history_read on public.mv_history for select using (true);
create policy injury_history_read on public.injury_history for select using (true);
create policy trophies_read on public.trophies for select using (true);
create policy season_stats_read on public.season_stats for select using (true);
create policy contracts_read on public.contracts for select using (true);

-- Lookup tables: public read
create policy metric_groups_read on public.metric_groups for select using (true);
create policy metric_definitions_read on public.metric_definitions for select using (true);
create policy position_metric_bindings_read on public.position_metric_bindings for select using (true);

-- ============================================================================
-- TRIGGER: updated_at
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_scouts_updated_at before update on public.scouts
  for each row execute function public.set_updated_at();
create trigger trg_players_updated_at before update on public.players
  for each row execute function public.set_updated_at();
create trigger trg_reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- ============================================================================
-- VIEWS (convenience)
-- ============================================================================

create view public.v_report_full as
select
  r.id as report_id,
  r.report_id_external,
  r.status,
  r.version,
  r.overall_score,
  r.potential_score,
  r.transfer_recommendation,
  r.scout_notes,
  r.risk_factor,
  r.ai_ceiling,
  r.ai_floor,
  r.ai_best_position,
  r.ai_similar_players,
  r.season,
  r.data_sources,

  s.handle as scout_handle,
  s.full_name as scout_name,

  p.id as player_id,
  p.name as player_name,
  p.position,
  p.height_cm,
  p.weight_kg,
  p.foot,
  p.citizenship,
  p.team_name,
  p.league_name,
  p.market_value_raw,
  p.market_value_num,
  p.image_url,
  p.birth_date,
  p.age,

  rs.shot_stopping,
  rs.distribution,
  rs.area_control,
  rs.reflexes,
  rs.agility,
  rs.decision_making,

  row_to_json(c.*) as contract_json,

  (select json_agg(row_to_json(ch.*)) from public.club_history ch where ch.player_id = p.id) as club_history,
  (select json_agg(row_to_json(nt.*)) from public.national_team_history nt where nt.player_id = p.id) as national_team,
  (select json_agg(row_to_json(mv.*) order by mv.recorded_at) from public.mv_history mv where mv.player_id = p.id) as mv_history,
  (select json_agg(row_to_json(inj.*)) from public.injury_history inj where inj.player_id = p.id) as injuries,
  (select json_agg(row_to_json(tr.*)) from public.trophies tr where tr.player_id = p.id) as trophies,
  (select json_agg(row_to_json(ss.*) order by ss.season desc) from public.season_stats ss where ss.player_id = p.id) as season_stats,
  (select json_agg(row_to_json(pt.*)) from public.player_traits pt where pt.report_id = r.id) as traits,

  (select json_object_agg(md.key, rm.value_jsonb)
   from public.report_metrics rm
   join public.metric_definitions md on md.id = rm.metric_def_id
   where rm.report_id = r.id) as metrics,

  (select json_agg(row_to_json(a.*)) from public.actions a where a.report_id = r.id) as actions,
  (select json_agg(row_to_json(s.*)) from public.shotmap s where s.report_id = r.id) as shotmap,
  (select json_agg(row_to_json(h.*)) from public.heatmap h where h.report_id = r.id) as heatmap

from public.reports r
join public.scouts s on s.id = r.scout_id
join public.players p on p.id = r.player_id
left join public.radar_scores rs on rs.report_id = r.id
left join public.contracts c on c.player_id = p.id and c.is_active = true
where r.status = 'final';
