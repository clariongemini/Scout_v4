-- ============================================================================
-- FSRS v8 — S8.6 Ingestion Audit Events
-- Append-only audit trail for ingestion runs.
-- One authoritative audit history; records every attempt across the three
-- retry domains (provider fetch, storage write, audit write).
-- No raw payloads, secrets, tokens, cookies, signatures or credentials.
-- Normal application roles must NOT be able to UPDATE or DELETE.
-- ============================================================================

create table public.ingestion_audit_events (
  id                    uuid primary key default gen_random_uuid(),
  run_id                text not null,
  provider              text not null,
  provider_player_id    text not null,
  canonical_player_id   text not null,
  correlation_id        text,
  event_type            text not null,
  attempt_domain        text not null check (attempt_domain in ('provider', 'storage', 'audit')),
  attempt_number        integer not null default 1,
  error_code            text,
  terminal_reason       text,
  duration_ms           integer,
  adapter_called        boolean,
  raw_payload_stored    boolean,
  observations_written  integer,
  reused_observation_ids jsonb,
  metadata              jsonb,
  created_at            timestamptz not null default now(),

  constraint chk_audit_event_type check (
    event_type in (
      'STARTED',
      'ATTEMPT_STARTED',
      'RETRY',
      'SUCCEEDED',
      'FAILED',
      'COMPLETED',
      'CANCELLED',
      'SKIP_FRESH'
    )
  )
);

-- Lookup paths required by the audit store contract
create index idx_audit_events_run on public.ingestion_audit_events (run_id, created_at);
create index idx_audit_events_provider on public.ingestion_audit_events (provider, created_at);
create index idx_audit_events_player on public.ingestion_audit_events (canonical_player_id, created_at);

comment on table public.ingestion_audit_events is
  'Append-only ingestion audit trail. One authoritative audit history for provider, storage and audit retry domains.';

-- 4. ROW LEVEL SECURITY
alter table public.ingestion_audit_events enable row level security;

-- Service role: full access (ingestion worker runs as service_role)
create policy audit_events_service on public.ingestion_audit_events
  for all using (true) with check (true);

-- Authenticated scouts: read-only (debugging / audit review)
create policy audit_events_read on public.ingestion_audit_events
  for select using (auth.role() = 'authenticated');

-- Enforce append-only for normal application roles: no UPDATE or DELETE.
revoke update, delete on public.ingestion_audit_events from anon, authenticated;
