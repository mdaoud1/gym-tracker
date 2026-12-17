export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      body_weights: {
        Row: {
          id: string
          measured_on: string
          user_id: string
          weight_lb: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          measured_on: string
          user_id: string
          weight_lb: number
        }
        Update: {
          id?: string
          measured_on?: string
          user_id?: string
          weight_lb?: number
        }
        Relationships: []
      }
      exercises: {
        Row: {
          archived_at: string | null
          equipment: string | null
          id: string
          image_url: string | null
          instructions: string | null
          is_compound: boolean
          name: string
          owner_id: string | null
          primary_muscles: string[]
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          equipment?: string | null
          id?: string
          image_url?: string | null
          instructions?: string | null
          is_compound?: boolean
          name: string
          owner_id?: string | null
          primary_muscles?: string[]
        }
        Update: {
          archived_at?: string | null
          equipment?: string | null
          id?: string
          image_url?: string | null
          instructions?: string | null
          is_compound?: boolean
          name?: string
          owner_id?: string | null
          primary_muscles?: string[]
        }
        Relationships: []
      }
      imports: {
        Row: {
          created_at: string
          id: string
          set_count: number
          source_name: string | null
          user_id: string
          workout_count: number
        }
        Insert: {
          created_at?: string
          id?: string
          set_count: number
          source_name?: string | null
          user_id?: string
          workout_count: number
        }
        Update: {
          created_at?: string
          id?: string
          set_count?: number
          source_name?: string | null
          user_id?: string
          workout_count?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      sets: {
        Row: {
          completed_at: string
          id: string
          is_warmup: boolean
          reps: number
          rpe: number | null
          set_number: number
          weight_lb: number
          workout_exercise_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at: string
          id?: string
          is_warmup?: boolean
          reps: number
          rpe?: number | null
          set_number: number
          weight_lb: number
          workout_exercise_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          is_warmup?: boolean
          reps?: number
          rpe?: number | null
          set_number?: number
          weight_lb?: number
          workout_exercise_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sets_workout_exercise_id_fkey"
            columns: ["workout_exercise_id"]
            isOneToOne: false
            referencedRelation: "workout_exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      split_day_exercises: {
        Row: {
          exercise_id: string
          id: string
          position: number
          split_day_id: string
          target_reps: number
          target_sets: number
        }
        ComputedFields: never
        Insert: {
          exercise_id: string
          id?: string
          position: number
          split_day_id: string
          target_reps: number
          target_sets: number
        }
        Update: {
          exercise_id?: string
          id?: string
          position?: number
          split_day_id?: string
          target_reps?: number
          target_sets?: number
        }
        Relationships: [
          {
            foreignKeyName: "split_day_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "split_day_exercises_split_day_id_fkey"
            columns: ["split_day_id"]
            isOneToOne: false
            referencedRelation: "split_days"
            referencedColumns: ["id"]
          },
        ]
      }
      split_days: {
        Row: {
          id: string
          name: string
          position: number
          split_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          position: number
          split_id: string
        }
        Update: {
          id?: string
          name?: string
          position?: number
          split_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "split_days_split_id_fkey"
            columns: ["split_id"]
            isOneToOne: false
            referencedRelation: "splits"
            referencedColumns: ["id"]
          },
        ]
      }
      splits: {
        Row: {
          id: string
          is_active: boolean
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          name: string
          user_id: string
        }
        Update: {
          id?: string
          is_active?: boolean
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_exercises: {
        Row: {
          exercise_id: string
          id: string
          notes: string | null
          position: number
          target_reps: number | null
          target_sets: number | null
          workout_id: string
        }
        ComputedFields: never
        Insert: {
          exercise_id: string
          id?: string
          notes?: string | null
          position: number
          target_reps?: number | null
          target_sets?: number | null
          workout_id: string
        }
        Update: {
          exercise_id?: string
          id?: string
          notes?: string | null
          position?: number
          target_reps?: number | null
          target_sets?: number | null
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_exercises_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      workouts: {
        Row: {
          active_seconds: number
          ended_at: string | null
          id: string
          import_id: string | null
          notes: string | null
          phase_started_at: string
          rest_seconds: number
          split_day_id: string | null
          started_at: string
          timer_phase: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_seconds?: number
          ended_at?: string | null
          id?: string
          import_id?: string | null
          notes?: string | null
          phase_started_at?: string
          rest_seconds?: number
          split_day_id?: string | null
          started_at?: string
          timer_phase?: string
          user_id: string
        }
        Update: {
          active_seconds?: number
          ended_at?: string | null
          id?: string
          import_id?: string | null
          notes?: string | null
          phase_started_at?: string
          rest_seconds?: number
          split_day_id?: string | null
          started_at?: string
          timer_phase?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workouts_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workouts_split_day_id_fkey"
            columns: ["split_day_id"]
            isOneToOne: false
            referencedRelation: "split_days"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_set: { Args: { set_id: string }; Returns: undefined }
      import_workouts: {
        Args: { source_name: string; time_zone: string; workouts: Json }
        Returns: {
          import_id: string
          set_count: number
          workout_count: number
        }[]
      }
      log_set: {
        Args: {
          completed_at: string
          is_warmup: boolean
          reps: number
          rpe: number
          set_id: string
          set_number: number
          weight_lb: number
          workout_exercise_id: string
        }
        Returns: undefined
      }
      set_active_split: { Args: { split_id?: string }; Returns: undefined }
      start_workout: {
        Args: { split_day_id: string; started_at: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
