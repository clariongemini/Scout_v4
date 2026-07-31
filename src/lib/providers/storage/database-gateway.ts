import { createClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/supabase/types'
import { SofascoreError } from '../adapters/sofascore/sofascore-errors'

export class DatabaseUnavailableError extends SofascoreError {
  constructor() {
    super('SOFASCORE_SNAPSHOT_MISSING', 'Database unavailable', false)
  }
}

export async function getClient() {
  const client = await createClient()
  if (!client) throw new DatabaseUnavailableError()
  return client
}

export type RawProviderPayloadRow = Database['public']['Views']['raw_provider_payloads']['Row']
export type ProviderObservationRow = Database['public']['Tables']['provider_observations']['Row']
export type QuarantineRecordRow = Database['public']['Tables']['quarantine_records']['Row']
export type IngestionRunRow = Database['public']['Tables']['ingestion_runs']['Row']
export type IngestionRunEventRow = Database['public']['Tables']['ingestion_run_events']['Row']
export type IngestionAuditEventRow = Database['public']['Tables']['ingestion_audit_events']['Row']
export type ProviderPlayerMappingRow = Database['public']['Tables']['provider_player_mappings']['Row']

export const TABLES = {
  rawProviderPayloads: { name: 'raw_provider_payloads' },
  providerObservations: { name: 'provider_observations' },
  quarantineRecords: { name: 'quarantine_records' },
  ingestionRuns: { name: 'ingestion_runs' },
  ingestionRunEvents: { name: 'ingestion_run_events' },
  ingestionAuditEvents: { name: 'ingestion_audit_events' },
  providerPlayerMappings: { name: 'provider_player_mappings' },
} as const

type QueryResult = { data: unknown[] | null; error: unknown }
type SingleResult = { data: unknown | null; error: unknown }

type SupabaseFilterBuilder = {
  eq: (col: string, val: unknown) => SupabaseFilterBuilder
  order: (col: string, opts?: { ascending: boolean }) => SupabaseFilterBuilder
  limit: (n: number) => SupabaseFilterBuilder
  maybeSingle: () => Promise<SingleResult>
  single: () => Promise<SingleResult>
  then: (resolve: (val: QueryResult) => unknown, reject?: (err: unknown) => unknown) => Promise<unknown>
  [Symbol.iterator]: () => Iterator<unknown>
}

type SupabaseInsertBuilder = {
  select: () => { single: () => Promise<SingleResult> }
}

type SupabaseUpdateBuilder = {
  eq: (col: string, val: unknown) => { select: () => { single: () => Promise<SingleResult> } }
}

type SupabaseDeleteBuilder = {
  eq: (col: string, val: unknown) => Promise<QueryResult>
  lt: (col: string, val: unknown) => Promise<QueryResult>
}

type SupabaseQuery = {
  select: (cols?: string) => SupabaseFilterBuilder
  insert: (values: Record<string, unknown>) => SupabaseInsertBuilder
  update: (values: Record<string, unknown>) => SupabaseUpdateBuilder
  delete: () => SupabaseDeleteBuilder
}

async function from(tableName: string): Promise<SupabaseQuery> {
  const supabase = await getClient()
  return supabase.from(tableName) as unknown as SupabaseQuery
}

export async function insertReturning<T>(
  tableName: string,
  values: Record<string, unknown>,
): Promise<T> {
  const q = await from(tableName)
  const { data, error } = await q.insert(values).select().single()
  if (error) throw new Error(`Insert failed: ${(error as Error).message}`)
  return data as T
}

export async function selectById<T>(
  tableName: string,
  idColumn: string,
  id: string,
): Promise<T | null> {
  const q = await from(tableName)
  const { data, error } = await q.select('*').eq(idColumn, id).maybeSingle()
  if (error) return null
  return data as T | null
}

export async function selectByColumns<T>(
  tableName: string,
  filters: Record<string, unknown>,
  order?: { column: string; ascending: boolean },
  limit?: number,
): Promise<T[]> {
  const q = await from(tableName)
  let query = q.select('*')
  for (const [col, val] of Object.entries(filters)) {
    query = query.eq(col, val)
  }
  if (order) query = query.order(order.column, { ascending: order.ascending })
  if (limit) query = query.limit(limit)
  const { data, error } = await query
  if (error || !data) return []
  return data as T[]
}

export async function updateById<T>(
  tableName: string,
  idColumn: string,
  id: string,
  values: Record<string, unknown>,
): Promise<T> {
  const q = await from(tableName)
  const { data, error } = await q.update(values).eq(idColumn, id).select().single()
  if (error) throw new Error(`Update failed: ${(error as Error).message}`)
  return data as T
}

export async function deleteByColumn(
  tableName: string,
  column: string,
  value: string,
): Promise<number> {
  const q = await from(tableName)
  const { data, error } = await q.delete().eq(column, value)
  if (error) return 0
  return (data as unknown[])?.length ?? 0
}
