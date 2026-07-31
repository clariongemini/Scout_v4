export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type PositionType = 'GK' | 'CB' | 'FB' | 'CM' | 'WING' | 'FW'
export type MetricValueType = 'numeric' | 'percentage' | 'per_match' | 'compound'
export type FootEnum = 'Left' | 'Right' | 'Both'
export type RiskLevel = 'Low' | 'Medium' | 'High'
export type ReportStatus = 'draft' | 'final' | 'archived'
export type TraitType = 'strength' | 'weakness'
export type ProviderName = 'opta' | 'wyscout' | 'fbref' | 'transfermarkt' | 'fotmob' | 'sofascore' | 'manual'
export type EtlStatus = 'pending' | 'processing' | 'processed' | 'error'

export interface Database {
  public: {
    Tables: {
      scouts: {
        Row: {
          id: string
          auth_user_id: string
          handle: string
          full_name: string
          avatar_url: string | null
          org_name: string | null
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['scouts']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['scouts']['Row']>
      }
      players: {
        Row: {
          id: string
          source_id: string | null
          source_slug: string | null
          name: string
          first_name: string | null
          last_name: string | null
          birth_date: string | null
          age: number | null
          height_cm: number | null
          weight_kg: number | null
          foot: FootEnum | null
          citizenship: string[]
          position: PositionType
          secondary_positions: PositionType[]
          shirt_number: number | null
          team_name: string | null
          team_id: string | null
          league_name: string | null
          image_url: string | null
          market_value_raw: string | null
          market_value_num: number | null
          agent_name: string | null
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['players']['Row'], 'id' | 'age' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['players']['Row']>
      }
      reports: {
        Row: {
          id: string
          scout_id: string
          player_id: string
          report_id_external: string | null
          status: ReportStatus
          version: number
          overall_score: number | null
          potential_score: number | null
          transfer_recommendation: string | null
          scout_notes: string | null
          risk_factor: RiskLevel | null
          ai_ceiling: number | null
          ai_floor: number | null
          ai_best_position: PositionType | null
          ai_similar_players: string | null
          season: string | null
          data_sources: string[]
          generated_at: string
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['reports']['Row'], 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['reports']['Row']>
      }
      contracts: {
        Row: {
          id: string
          player_id: string
          signed_date: string | null
          expiry_date: string | null
          extension_option: boolean
          wage_per_year_raw: string | null
          wage_per_year_num: number | null
          release_clause_raw: string | null
          release_clause_num: number | null
          is_active: boolean
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['contracts']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['contracts']['Row']>
      }
      metric_groups: {
        Row: {
          id: string
          code: string
          label_tr: string
          label_en: string
          sort_order: number
        }
        Insert: Omit<Database['public']['Tables']['metric_groups']['Row'], 'id'>
        Update: Partial<Database['public']['Tables']['metric_groups']['Row']>
      }
      metric_definitions: {
        Row: {
          id: string
          group_id: string
          key: string
          label_tr: string
          label_en: string
          value_type: MetricValueType
          unit: string | null
          positions: PositionType[]
          is_percentile: boolean
          min_val: number | null
          max_val: number | null
          sort_order: number
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['metric_definitions']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['metric_definitions']['Row']>
      }
      report_metrics: {
        Row: {
          id: string
          report_id: string
          metric_def_id: string
          value_jsonb: Json
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['report_metrics']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['report_metrics']['Row']>
      }
      radar_scores: {
        Row: {
          id: string
          report_id: string
          shot_stopping: number | null
          distribution: number | null
          area_control: number | null
          reflexes: number | null
          agility: number | null
          decision_making: number | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['radar_scores']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['radar_scores']['Row']>
      }
      position_metric_bindings: {
        Row: {
          id: string
          position: PositionType
          metric_def_id: string
          is_primary: boolean
          sort_order: number
        }
        Insert: Omit<Database['public']['Tables']['position_metric_bindings']['Row'], 'id'>
        Update: Partial<Database['public']['Tables']['position_metric_bindings']['Row']>
      }
      club_history: {
        Row: {
          id: string
          player_id: string
          club_name: string
          from_year: string | null
          to_year: string | null
          appearances: number | null
          goals: number
          assists: number
          fee_raw: string | null
          fee_num: number | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['club_history']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['club_history']['Row']>
      }
      national_team_history: {
        Row: {
          id: string
          player_id: string
          team_name: string
          caps: number
          goals: number
          debut_date: string | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['national_team_history']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['national_team_history']['Row']>
      }
      mv_history: {
        Row: {
          id: string
          player_id: string
          recorded_at: string
          value_num: number
          team_name: string | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['mv_history']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['mv_history']['Row']>
      }
      injury_history: {
        Row: {
          id: string
          player_id: string
          injury_type: string
          start_date: string | null
          end_date: string | null
          days_missed: number | null
          games_missed: number | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['injury_history']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['injury_history']['Row']>
      }
      trophies: {
        Row: {
          id: string
          player_id: string
          competition: string
          team_name: string | null
          seasons_won: string[]
          ccode: string | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['trophies']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['trophies']['Row']>
      }
      season_stats: {
        Row: {
          id: string
          player_id: string
          season: string
          appearances: number
          goals: number
          assists: number
          rating: number | null
          minutes: number
          tournaments: string[]
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['season_stats']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['season_stats']['Row']>
      }
      player_traits: {
        Row: {
          id: string
          report_id: string
          trait_type: TraitType
          description: string
          sort_order: number
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['player_traits']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['player_traits']['Row']>
      }
      actions: {
        Row: {
          id: string
          report_id: string
          x: number
          y: number
          action_type: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['actions']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['actions']['Row']>
      }
      shotmap: {
        Row: {
          id: string
          report_id: string
          x: number | null
          y: number | null
          goal_crossed_y: number | null
          goal_crossed_z: number | null
          event_type: string
          is_on_target: boolean
          is_blocked: boolean
          expected_goals: number | null
          shot_type: string | null
          situation: string | null
          player_name: string | null
          team_color: string | null
          match_date: string | null
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['shotmap']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['shotmap']['Row']>
      }
      heatmap: {
        Row: {
          id: string
          report_id: string
          x: number
          y: number
          intensity: number
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['heatmap']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['heatmap']['Row']>
      }
      provider_observations: {
        Row: {
          id: string
          ingestion_run_id: string
          canonical_player_id: string
          provider: ProviderName
          provider_player_id: string
          canonical_field: string
          value: Json | null
          value_type: string
          status: string
          confidence: number
          raw_payload_ref: string
          normalization_version: string
          fetched_at: string
          observed_at: string | null
          metadata: Json | null
          created_at: string
        }
        Insert: {
          ingestion_run_id: string
          canonical_player_id: string
          provider: ProviderName
          provider_player_id: string
          canonical_field: string
          value?: Json | null
          value_type: string
          status: string
          confidence: number
          raw_payload_ref: string
          normalization_version: string
          fetched_at: string
          observed_at?: string | null
          metadata?: Json | null
        }
        Update: Partial<{
          ingestion_run_id: string
          canonical_player_id: string
          provider: ProviderName
          provider_player_id: string
          canonical_field: string
          value: Json | null
          value_type: string
          status: string
          confidence: number
          raw_payload_ref: string
          normalization_version: string
          fetched_at: string
          observed_at: string | null
          metadata: Json | null
        }>
      }
      quarantine_records: {
        Row: {
          id: string
          ingestion_run_id: string
          provider: ProviderName
          provider_player_id: string
          reason: string
          fetched_at: string
          created_at: string
        }
        Insert: {
          ingestion_run_id: string
          provider: ProviderName
          provider_player_id: string
          reason: string
          fetched_at: string
        }
        Update: Partial<{
          ingestion_run_id: string
          provider: ProviderName
          provider_player_id: string
          reason: string
          fetched_at: string
        }>
      }
      ingestion_runs: {
        Row: {
          run_id: string
          provider_name: ProviderName
          provider_player_id: string
          status: string
          started_at: string
          completed_at: string | null
          error: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          run_id: string
          provider_name: ProviderName
          provider_player_id: string
          status: string
          started_at: string
          completed_at?: string | null
          error?: string | null
        }
        Update: Partial<{
          provider_name: ProviderName
          provider_player_id: string
          status: string
          started_at: string
          completed_at: string | null
          error: string | null
        }>
      }
      ingestion_run_events: {
        Row: {
          id: string
          run_id: string
          previous_status: string | null
          next_status: string
          timestamp: string
          reason: string | null
          attempt: number
          error_code: string | null
          correlation_id: string | null
          created_at: string
        }
        Insert: {
          run_id: string
          previous_status?: string | null
          next_status: string
          timestamp: string
          reason?: string | null
          attempt: number
          error_code?: string | null
          correlation_id?: string | null
        }
        Update: Partial<{
          run_id: string
          previous_status: string | null
          next_status: string
          timestamp: string
          reason: string | null
          attempt: number
          error_code: string | null
          correlation_id: string | null
        }>
      }
      ingestion_audit_events: {
        Row: {
          id: string
          run_id: string
          provider: ProviderName
          provider_player_id: string
          canonical_player_id: string
          correlation_id: string | null
          event_type: string
          attempt_domain: string
          attempt_number: number
          error_code: string | null
          terminal_reason: string | null
          duration_ms: number | null
          adapter_called: boolean | null
          raw_payload_stored: boolean | null
          observations_written: number | null
          reused_observation_ids: Json | null
          metadata: Json | null
          created_at: string
        }
        Insert: {
          run_id: string
          provider: ProviderName
          provider_player_id: string
          canonical_player_id: string
          correlation_id?: string | null
          event_type: string
          attempt_domain: string
          attempt_number?: number
          error_code?: string | null
          terminal_reason?: string | null
          duration_ms?: number | null
          adapter_called?: boolean | null
          raw_payload_stored?: boolean | null
          observations_written?: number | null
          reused_observation_ids?: Json | null
          metadata?: Json | null
        }
        Update: Partial<{
          run_id: string
          provider: ProviderName
          provider_player_id: string
          canonical_player_id: string
          correlation_id: string | null
          event_type: string
          attempt_domain: string
          attempt_number: number
          error_code: string | null
          terminal_reason: string | null
          duration_ms: number | null
          adapter_called: boolean | null
          raw_payload_stored: boolean | null
          observations_written: number | null
          reused_observation_ids: Json | null
          metadata: Json | null
        }>
      }
    }
    Views: {
      v_report_full: {
        Row: {
          report_id: string
          report_id_external: string | null
          status: ReportStatus | null
          version: number | null
          overall_score: number | null
          potential_score: number | null
          transfer_recommendation: string | null
          scout_notes: string | null
          risk_factor: RiskLevel | null
          ai_ceiling: number | null
          ai_floor: number | null
          ai_best_position: PositionType | null
          ai_similar_players: string | null
          season: string | null
          data_sources: string[] | null
          scout_handle: string | null
          scout_name: string | null
          player_id: string | null
          player_name: string | null
          position: PositionType | null
          height_cm: number | null
          weight_kg: number | null
          foot: FootEnum | null
          citizenship: string[] | null
          team_name: string | null
          league_name: string | null
          market_value_raw: string | null
          market_value_num: number | null
          image_url: string | null
          birth_date: string | null
          age: number | null
          shot_stopping: number | null
          distribution: number | null
          area_control: number | null
          reflexes: number | null
          agility: number | null
          decision_making: number | null
          contract_json: Json | null
          club_history: Json | null
          national_team: Json | null
          mv_history: Json | null
          injuries: Json | null
          trophies: Json | null
          season_stats: Json | null
          traits: Json | null
          metrics: Json | null
          actions: Json | null
          shotmap: Json | null
          heatmap: Json | null
        }
      }
      raw_provider_payloads: {
        Row: {
          id: string
          provider: ProviderName
          external_id: string
          external_type: string
          payload: Json
          received_at: string
          source_url: string | null
          etl_status: EtlStatus
          etl_error: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          provider: ProviderName
          external_id: string
          external_type: string
          payload: Json
          received_at?: string
          source_url?: string | null
          etl_status?: EtlStatus
          etl_error?: string | null
        }
        Update: {
          provider?: ProviderName
          external_id?: string
          external_type?: string
          payload?: Json
          received_at?: string
          source_url?: string | null
          etl_status?: EtlStatus
          etl_error?: string | null
        }
      }
      provider_player_mappings: {
        Row: {
          id: string
          player_id: string
          provider: ProviderName
          external_id: string
          external_url: string | null
          last_synced_at: string
          confidence: number | null
          match_strategy: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          player_id: string
          provider: ProviderName
          external_id: string
          external_url?: string | null
          last_synced_at?: string
          confidence?: number | null
          match_strategy?: string | null
        }
        Update: {
          player_id?: string
          provider?: ProviderName
          external_id?: string
          external_url?: string | null
          last_synced_at?: string
          confidence?: number | null
          match_strategy?: string | null
        }
      }
    }
    Functions: Record<string, unknown>
    Enums: {
      position_type: PositionType
      metric_value_type: MetricValueType
      foot_enum: FootEnum
      risk_level: RiskLevel
      report_status: ReportStatus
      provider_name: ProviderName
      etl_status: EtlStatus
    }
  }
}
