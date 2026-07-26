-- ============================================================================
-- FSRS v8.1 — ETL & Identity Resolution Schema
-- Deterministic, rule-based ingestion pipeline (no ML/AI).
-- ============================================================================

-- 0. PROVIDER ENUM
create type public.provider_name as enum (
  'opta',
  'wyscout',
  'fbref',
  'transfermarkt',
  'fotmob',
  'sofascore',
  'manual'
);

-- 0b. ETL STATUS ENUM
create type public.etl_status as enum (
  'pending',
  'processing',
  'processed',
  'error'
);

-- 1. RAW PROVIDER PAYLOADS
-- Immutable audit log of every API response received.
-- No transformation — store exactly what the provider sent.

create table public.raw_provider_payloads (
  id              uuid primary key default gen_random_uuid(),
  provider        provider_name not null,
  external_id     text not null,                               -- provider's own ID
  external_type   text not null check (external_type in ('player', 'match', 'team', 'competition', 'season')),
  payload         jsonb not null,
  received_at     timestamptz not null default now(),
  source_url      text,                                        -- original API endpoint
  etl_status      etl_status not null default 'pending',
  etl_error       text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  
  constraint unique_provider_external unique (provider, external_id, external_type)
);

-- Worker queue: oldest unprocessed first
create index idx_raw_payloads_queue on public.raw_provider_payloads (etl_status, received_at)
  where etl_status in ('pending', 'error');

-- Lookup by provider + external id
create index idx_raw_payloads_lookup on public.raw_provider_payloads (provider, external_id, external_type);

-- Full-text search on payload for debugging
create index idx_raw_payloads_gin on public.raw_provider_payloads using gin (payload jsonb_path_ops);

comment on table public.raw_provider_payloads is
  'Immutable raw API responses from data providers. No transformation applied. Audit trail for ETL debugging.';

-- 2. PROVIDER PLAYER MAPPINGS
-- Bridges external provider IDs to our internal master player_id.
-- Multiple providers can point to the same player_id.

create table public.provider_player_mappings (
  id              uuid primary key default gen_random_uuid(),
  player_id       uuid not null references public.players(id) on delete cascade,
  provider        provider_name not null,
  external_id     text not null,
  external_url    text,                                        -- profile URL at the provider
  last_synced_at  timestamptz not null default now(),
  confidence      numeric(3,2) default 1.0 check (confidence between 0 and 1),
  match_strategy  text,                                        -- 'exact_name_dob', 'fuzzy_name', 'manual'
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  
  constraint unique_provider_player unique (provider, external_id),
  constraint unique_player_provider unique (player_id, provider)
);

create index idx_provider_mappings_player on public.provider_player_mappings (player_id);
create index idx_provider_mappings_lookup on public.provider_player_mappings (provider, external_id);

comment on table public.provider_player_mappings is
  'Identity resolution bridge. Maps each provider''s external ID to our master player_id.';

-- 3. TRIGGERS

create trigger trg_raw_payloads_updated_at before update on public.raw_provider_payloads
  for each row execute function public.set_updated_at();

create trigger trg_provider_mappings_updated_at before update on public.provider_player_mappings
  for each row execute function public.set_updated_at();

-- 4. ROW LEVEL SECURITY

alter table public.raw_provider_payloads     enable row level security;
alter table public.provider_player_mappings  enable row level security;

-- Service role: full access (ETL worker runs as service_role)
create policy raw_payloads_service on public.raw_provider_payloads
  for all using (true) with check (true);

create policy provider_mappings_service on public.provider_player_mappings
  for all using (true) with check (true);

-- Authenticated scouts: read-only on raw payloads (debugging)
create policy raw_payloads_read on public.raw_provider_payloads
  for select using (
    auth.role() = 'authenticated'
  );

-- Authenticated scouts: read-only on mappings
create policy provider_mappings_read on public.provider_player_mappings
  for select using (
    auth.role() = 'authenticated'
  );
