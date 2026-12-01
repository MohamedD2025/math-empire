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
      answered_questions: {
        Row: {
          attempt_id: string
          created_at: string
          id: string
          level: string
          question_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          created_at?: string
          id?: string
          level: string
          question_id: number
          user_id: string
        }
        Update: {
          attempt_id?: string
          created_at?: string
          id?: string
          level?: string
          question_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answered_questions_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "test_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_ai_control: {
        Row: {
          cron_token: string
          endpoint_url: string
          id: number
          paused_at: string | null
          paused_reason: string | null
        }
        ComputedFields: never
        Insert: {
          cron_token?: string
          endpoint_url?: string
          id?: number
          paused_at?: string | null
          paused_reason?: string | null
        }
        Update: {
          cron_token?: string
          endpoint_url?: string
          id?: number
          paused_at?: string | null
          paused_reason?: string | null
        }
        Relationships: []
      }
      community_ai_jobs: {
        Row: {
          attempts: number
          created_at: string
          id: string
          locked_until: string | null
          post_id: string
          reply_id: string | null
          result: string | null
          run_after: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          locked_until?: string | null
          post_id: string
          reply_id?: string | null
          result?: string | null
          run_after: string
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          locked_until?: string | null
          post_id?: string
          reply_id?: string | null
          result?: string | null
          run_after?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_ai_jobs_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_ai_jobs_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_helpful: {
        Row: {
          created_at: string
          id: string
          post_id: string | null
          reply_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id?: string | null
          reply_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string | null
          reply_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_helpful_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_helpful_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_poll_options: {
        Row: {
          id: string
          label: string
          poll_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          poll_id: string
          position: number
        }
        Update: {
          id?: string
          label?: string
          poll_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "community_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      community_poll_votes: {
        Row: {
          created_at: string
          id: string
          option_id: string
          poll_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          option_id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_poll_votes_option_id_poll_id_fkey"
            columns: ["option_id", "poll_id"]
            isOneToOne: false
            referencedRelation: "community_poll_options"
            referencedColumns: ["id", "poll_id"]
          },
          {
            foreignKeyName: "community_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "community_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      community_polls: {
        Row: {
          created_at: string
          id: string
          post_id: string
          question: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          question: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_polls_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          attachment_type: string | null
          author_name: string
          body: string
          category: string
          created_at: string
          id: string
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          author_name?: string
          body: string
          category: string
          created_at?: string
          id?: string
          tags?: string[]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          author_name?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      community_replies: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          is_ai: boolean
          post_id: string
          responds_to_reply_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          body: string
          created_at?: string
          id?: string
          is_ai?: boolean
          post_id: string
          responds_to_reply_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          is_ai?: boolean
          post_id?: string
          responds_to_reply_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_replies_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_replies_responds_to_reply_id_fkey"
            columns: ["responds_to_reply_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reports: {
        Row: {
          created_at: string
          id: string
          post_id: string | null
          reason: string
          reply_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id?: string | null
          reason: string
          reply_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string | null
          reason?: string
          reply_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_reports_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_votes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      consultation_continuations: {
        Row: {
          client_reply: string
          consultation_id: string
          created_at: string
          id: string
          meaning: string
          next_move: string
          objection_handling: string
          script: string
          user_id: string
          walk_away_signal: string
        }
        ComputedFields: never
        Insert: {
          client_reply?: string
          consultation_id: string
          created_at?: string
          id?: string
          meaning?: string
          next_move?: string
          objection_handling?: string
          script?: string
          user_id: string
          walk_away_signal?: string
        }
        Update: {
          client_reply?: string
          consultation_id?: string
          created_at?: string
          id?: string
          meaning?: string
          next_move?: string
          objection_handling?: string
          script?: string
          user_id?: string
          walk_away_signal?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultation_continuations_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
        ]
      }
      consultations: {
        Row: {
          client_issue: string | null
          client_issue_other: string | null
          client_type: string
          created_at: string
          currency: string
          deadline: string | null
          desired_price: number
          details: string
          diagnosis: string
          id: string
          negotiation_history: string
          objection_handling: string
          offered_price: number
          project_scope: string
          script: string
          service_duration: string
          service_type: string
          strategy: string
          user_id: string
          walk_away_signal: string
        }
        ComputedFields: never
        Insert: {
          client_issue?: string | null
          client_issue_other?: string | null
          client_type: string
          created_at?: string
          currency?: string
          deadline?: string | null
          desired_price: number
          details?: string
          diagnosis?: string
          id?: string
          negotiation_history?: string
          objection_handling?: string
          offered_price: number
          project_scope?: string
          script?: string
          service_duration?: string
          service_type: string
          strategy?: string
          user_id: string
          walk_away_signal?: string
        }
        Update: {
          client_issue?: string | null
          client_issue_other?: string | null
          client_type?: string
          created_at?: string
          currency?: string
          deadline?: string | null
          desired_price?: number
          details?: string
          diagnosis?: string
          id?: string
          negotiation_history?: string
          objection_handling?: string
          offered_price?: number
          project_scope?: string
          script?: string
          service_duration?: string
          service_type?: string
          strategy?: string
          user_id?: string
          walk_away_signal?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          category: string
          created_at: string
          feedback_text: string
          id: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          feedback_text?: string
          id?: string
          rating: number
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          feedback_text?: string
          id?: string
          rating?: number
          user_id?: string
        }
        Relationships: []
      }
      group_chat_messages: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          attachment_type: string | null
          body: string
          created_at: string
          id: string
          reply_to_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          body?: string
          created_at?: string
          id?: string
          reply_to_id?: string | null
          user_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          body?: string
          created_at?: string
          id?: string
          reply_to_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_chat_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "group_chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      group_chat_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_chat_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "group_chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_contents: {
        Row: {
          body: string
          files: NonNullable<Json>
          lesson: string
          title: string
          unit: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          files?: NonNullable<Json>
          lesson: string
          title?: string
          unit: number
          updated_at?: string
        }
        Update: {
          body?: string
          files?: NonNullable<Json>
          lesson?: string
          title?: string
          unit?: number
          updated_at?: string
        }
        Relationships: []
      }
      mody_conversations: {
        Row: {
          consultation_id: string | null
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consultation_id?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          consultation_id?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mody_conversations_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
        ]
      }
      mody_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mody_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "mody_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      point_awards: {
        Row: {
          attempt_id: string
          created_at: string
          id: string
          points: number
          question_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          created_at?: string
          id?: string
          points: number
          question_id: number
          user_id: string
        }
        Update: {
          attempt_id?: string
          created_at?: string
          id?: string
          points?: number
          question_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_awards_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "test_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      probe_check: {
        Row: {
          id: number | null
        }
        ComputedFields: never
        Insert: {
          id?: number | null
        }
        Update: {
          id?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_path: string | null
          bio: string
          created_at: string
          display_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_path?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scheduled_exam_attempts: {
        Row: {
          answers: NonNullable<Json>
          correct_count: number | null
          exam_id: string
          id: string
          score: number | null
          started_at: string
          submitted_at: string | null
          total: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          correct_count?: number | null
          exam_id: string
          id?: string
          score?: number | null
          started_at?: string
          submitted_at?: string | null
          total?: number | null
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          correct_count?: number | null
          exam_id?: string
          id?: string
          score?: number | null
          started_at?: string
          submitted_at?: string | null
          total?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "scheduled_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_exams: {
        Row: {
          created_at: string
          duration_minutes: number
          ends_at: string
          id: string
          level: string
          questions: NonNullable<Json>
          starts_at: string
          title: string
          unit: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minutes: number
          ends_at: string
          id?: string
          level: string
          questions?: NonNullable<Json>
          starts_at: string
          title: string
          unit: number
        }
        Update: {
          created_at?: string
          duration_minutes?: number
          ends_at?: string
          id?: string
          level?: string
          questions?: NonNullable<Json>
          starts_at?: string
          title?: string
          unit?: number
        }
        Relationships: []
      }
      teacher_questions: {
        Row: {
          answer: number
          created_at: string
          diagrams: NonNullable<Json>
          id: number
          lesson: string
          level: string
          options: string[]
          text: string
          unit: number
        }
        ComputedFields: never
        Insert: {
          answer: number
          created_at?: string
          diagrams?: NonNullable<Json>
          id?: never
          lesson: string
          level: string
          options: string[]
          text: string
          unit: number
        }
        Update: {
          answer?: number
          created_at?: string
          diagrams?: NonNullable<Json>
          id?: never
          lesson?: string
          level?: string
          options?: string[]
          text?: string
          unit?: number
        }
        Relationships: []
      }
      test_attempts: {
        Row: {
          created_at: string
          id: string
          level: string
          question_ids: number[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level: string
          question_ids: number[]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          question_ids?: number[]
          user_id?: string
        }
        Relationships: []
      }
      test_results: {
        Row: {
          correct_count: number
          created_at: string
          difficulty: string
          id: string
          incorrect_count: number
          questions: NonNullable<Json>
          score: number
          unit: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          correct_count: number
          created_at?: string
          difficulty: string
          id?: string
          incorrect_count: number
          questions: NonNullable<Json>
          score: number
          unit: string
          user_id?: string
        }
        Update: {
          correct_count?: number
          created_at?: string
          difficulty?: string
          id?: string
          incorrect_count?: number
          questions?: NonNullable<Json>
          score?: number
          unit?: string
          user_id?: string
        }
        Relationships: []
      }
      user_points: {
        Row: {
          points: number
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          points?: number
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          points?: number
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          created_at: string
          id: string
          title: string
          user_id: string
          video_path: string
          video_size: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title: string
          user_id?: string
          video_path: string
          video_size?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          user_id?: string
          video_path?: string
          video_size?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      award_points: {
        Args: {
          _attempt_id: string
          _points: number
          _question_id: number
          _user_id: string
          _username: string
        }
        Returns: number
      }
      claim_community_ai_jobs: {
        Args: { _limit: number }
        Returns: {
          attempts: number
          created_at: string
          id: string
          locked_until: string | null
          post_id: string
          reply_id: string | null
          result: string | null
          run_after: string
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "community_ai_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      community_ai_tick: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      community_ai_wake: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      community_helpful_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          helpful_count: number
          post_id: string
          reply_id: string
        }[]
      }
      community_poll_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          option_id: string
          vote_count: number
        }[]
      }
      community_vote_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          post_id: string
          vote_count: number
        }[]
      }
      community_voters: {
        Args: Record<PropertyKey, never>
        Returns: {
          kind: string
          option_id: string
          post_id: string
          reply_id: string
          user_id: string
        }[]
      }
      create_community_poll: {
        Args: { _options: string[]; _post_id: string; _question: string }
        Returns: string
      }
      leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          points: number
          rank: number
          user_id: string
          username: string
        }[]
      }
      leaderboard_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          easy: number
          hard: number
          medium: number
          user_id: string
        }[]
      }
      public_identities: {
        Args: { _ids: string[] }
        Returns: {
          avatar_path: string
          display_name: string
          user_id: string
          username: string
        }[]
      }
      public_profile: {
        Args: { _user_id: string }
        Returns: {
          avatar_path: string
          bio: string
          completed_tests: number
          display_name: string
          easy: number
          hard: number
          medium: number
          points: number
          rank: number
          user_id: string
          username: string
        }[]
      }
      user_streaks: {
        Args: Record<PropertyKey, never>
        Returns: {
          streak: number
          user_id: string
        }[]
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
