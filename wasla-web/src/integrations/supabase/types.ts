/* eslint-disable */
// AUTO-GENERATED — DO NOT EDIT
// Run migrations to regenerate.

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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          admin_review_requested: boolean
          age_group: string
          category_id: number
          cost_text: string | null
          created_at: string | null
          description: string | null
          id: string
          municipality_id: number
          organizer_id: string
          practical_info: string | null
          registration_open: boolean
          safety_hold: boolean
          section: string
          starts_at: string
          status: string
          title: string
          venue: string | null
          can_see_activity: boolean | null
        }
        ComputedFields: "can_see_activity"
        Insert: {
          admin_review_requested?: boolean
          age_group: string
          category_id: number
          cost_text?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          municipality_id: number
          organizer_id: string
          practical_info?: string | null
          registration_open?: boolean
          safety_hold?: boolean
          section: string
          starts_at: string
          status?: string
          title: string
          venue?: string | null
        }
        Update: {
          admin_review_requested?: boolean
          age_group?: string
          category_id?: number
          cost_text?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          municipality_id?: number
          organizer_id?: string
          practical_info?: string | null
          registration_open?: boolean
          safety_hold?: boolean
          section?: string
          starts_at?: string
          status?: string
          title?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activities_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_participants: {
        Row: {
          activity_id: string
          created_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string | null
          status: string
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_participants_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_participants_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activity_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string | null
          id: number
          note: string | null
          target_id: string | null
          target_user: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string | null
          id?: number
          note?: string | null
          target_id?: string | null
          target_user?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string | null
          id?: number
          note?: string | null
          target_id?: string | null
          target_user?: string | null
        }
        Relationships: []
      }
      appeals: {
        Row: {
          created_at: string | null
          id: string
          message: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      banned_emails: {
        Row: {
          created_at: string | null
          hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          hash: string
        }
        Update: {
          created_at?: string | null
          hash?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string | null
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          active: boolean
          icon: string
          id: number
          name_en: string
          name_no: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          icon?: string
          id?: number
          name_en: string
          name_no: string
          slug: string
        }
        Update: {
          active?: boolean
          icon?: string
          id?: number
          name_en?: string
          name_no?: string
          slug?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category: string
          created_at?: string
          id?: string
          status?: string
          title: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      group_members: {
        Row: {
          created_at: string | null
          group_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          group_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          group_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          age_group: string
          category_id: number | null
          created_at: string | null
          description: string | null
          id: string
          municipality_id: number | null
          name: string
          owner_id: string
          rules: string | null
          section: string
          can_see_group: boolean | null
        }
        ComputedFields: "can_see_group"
        Insert: {
          age_group: string
          category_id?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          municipality_id?: number | null
          name: string
          owner_id: string
          rules?: string | null
          section: string
        }
        Update: {
          age_group?: string
          category_id?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          municipality_id?: number | null
          name?: string
          owner_id?: string
          rules?: string | null
          section?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          activity_id: string | null
          body: string
          created_at: string | null
          group_id: string | null
          hidden: boolean
          id: string
          receiver_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          body: string
          created_at?: string | null
          group_id?: string | null
          hidden?: boolean
          id?: string
          receiver_id?: string | null
          sender_id: string
        }
        Update: {
          activity_id?: string | null
          body?: string
          created_at?: string | null
          group_id?: string | null
          hidden?: boolean
          id?: string
          receiver_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activity_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          activity_id: string | null
          body: string | null
          created_at: string | null
          id: string
          kind: string
          read: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          body?: string | null
          created_at?: string | null
          id?: string
          kind: string
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          activity_id?: string | null
          body?: string | null
          created_at?: string | null
          id?: string
          kind?: string
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activity_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          allow_contact: string
          avatar_path: string | null
          bio: string | null
          birth_date: string
          consented_at: string
          created_at: string | null
          declared_muslim: boolean
          declared_norway: boolean
          declared_section: string
          first_name: string
          id: string
          interests: string[]
          language: string
          municipality_id: number | null
          muted: boolean
          notify_activities: boolean
          notify_messages: boolean
          section: string | null
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          allow_contact?: string
          avatar_path?: string | null
          bio?: string | null
          birth_date: string
          consented_at: string
          created_at?: string | null
          declared_muslim: boolean
          declared_norway: boolean
          declared_section: string
          first_name: string
          id: string
          interests?: string[]
          language?: string
          municipality_id?: number | null
          muted?: boolean
          notify_activities?: boolean
          notify_messages?: boolean
          section?: string | null
          verification_status?: string
        }
        Update: {
          allow_contact?: string
          avatar_path?: string | null
          bio?: string | null
          birth_date?: string
          consented_at?: string
          created_at?: string | null
          declared_muslim?: boolean
          declared_norway?: boolean
          declared_section?: string
          first_name?: string
          id?: string
          interests?: string[]
          language?: string
          municipality_id?: number | null
          muted?: boolean
          notify_activities?: boolean
          notify_messages?: boolean
          section?: string | null
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      regions: {
        Row: {
          active: boolean
          county: string | null
          id: number
          kind: string
          name: string
          parent_id: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          county?: string | null
          id?: number
          kind?: string
          name: string
          parent_id?: number | null
        }
        Update: {
          active?: boolean
          county?: string | null
          id?: number
          kind?: string
          name?: string
          parent_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "regions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string | null
          details: string | null
          handled_by: string | null
          id: string
          reason: string
          reporter_id: string | null
          status: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          details?: string | null
          handled_by?: string | null
          id?: string
          reason: string
          reporter_id?: string | null
          status?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          created_at?: string | null
          details?: string | null
          handled_by?: string | null
          id?: string
          reason?: string
          reporter_id?: string | null
          status?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      staff_roles: {
        Row: {
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      activity_cards: {
        Row: {
          age_group: string | null
          category_en: string | null
          category_icon: string | null
          category_id: number | null
          category_no: string | null
          cost_text: string | null
          created_at: string | null
          description: string | null
          id: string | null
          municipality: string | null
          municipality_id: number | null
          my_status: string | null
          organizer_age: number | null
          organizer_id: string | null
          organizer_name: string | null
          participant_count: number | null
          practical_info: string | null
          registration_open: boolean | null
          request_count: number | null
          safety_hold: boolean | null
          section: string | null
          starts_at: string | null
          status: string | null
          title: string | null
          venue: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "activities_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_cards: {
        Row: {
          first_name: string | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          first_name?: never
          id?: string | null
        }
        Update: {
          first_name?: never
          id?: string | null
        }
        Relationships: []
      }
      group_cards: {
        Row: {
          category_id: number | null
          description: string | null
          id: string | null
          is_admin: boolean | null
          is_member: boolean | null
          member_count: number | null
          municipality: string | null
          municipality_id: number | null
          name: string | null
          owner_id: string | null
          rules: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "groups_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      group_member_cards: {
        Row: {
          age: number | null
          allow_contact: string | null
          avatar_path: string | null
          first_name: string | null
          group_id: string | null
          role: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      member_cards: {
        Row: {
          age: number | null
          avatar_path: string | null
          bio: string | null
          first_name: string | null
          id: string | null
          interests: string[] | null
          municipality: string | null
          verified: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      message_rows: {
        Row: {
          activity_id: string | null
          body: string | null
          created_at: string | null
          group_id: string | null
          id: string | null
          other_id: string | null
          receiver_id: string | null
          sender_id: string | null
          sender_name: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "messages_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activity_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      my_chats: {
        Row: {
          id: string | null
          kind: string | null
          last_body: string | null
          name: string | null
          sort_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      participant_cards: {
        Row: {
          activity_id: string | null
          age: number | null
          allow_contact: string | null
          avatar_path: string | null
          first_name: string | null
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "activity_participants_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_participants_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activity_cards"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_contact_member: {
        Args: { p_body: string; uid: string }
        Returns: undefined
      }
      admin_member_profile: { Args: { p_member_id: string }; Returns: Json }
      admin_review_activity: {
        Args: { aid: string; approve: boolean; note: string }
        Returns: undefined
      }
      admin_set_declared_section: {
        Args: { new_section: string; uid: string }
        Returns: undefined
      }
      admin_set_mute: {
        Args: { note: string; p_muted: boolean; uid: string }
        Returns: undefined
      }
      admin_set_verification: {
        Args: { new_status: string; note: string; uid: string }
        Returns: undefined
      }
      admin_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          activities_total: number
          approved: number
          approved_activities: number
          brothers_approved: number
          brothers_registered: number
          sisters_approved: number
          sisters_registered: number
          total_registered: number
          waiting: number
        }[]
      }
      age_of: { Args: { d: string }; Returns: number }
      block_user: { Args: { uid: string }; Returns: undefined }
      can_chat: { Args: { aid: string; gid: string }; Returns: boolean }
      can_direct_chat: { Args: { u: string }; Returns: boolean }
      can_read_direct_chat: { Args: { u: string }; Returns: boolean }
      can_see_activity: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["activities"]["Row"],
            Database["public"]["Tables"]["activities"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      can_see_group: {
        Args: {
          g: Omit<
            Database["public"]["Tables"]["groups"]["Row"],
            Database["public"]["Tables"]["groups"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      cancel_activity: { Args: { aid: string }; Returns: undefined }
      create_activity: {
        Args: {
          p_category: number
          p_cost: string
          p_description: string
          p_municipality: number
          p_practical: string
          p_starts: string
          p_title: string
          p_venue: string
        }
        Returns: string
      }
      create_group: {
        Args: {
          p_category: number
          p_description: string
          p_municipality: number
          p_name: string
          p_rules: string
        }
        Returns: string
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      dm_display_name: { Args: { u: string }; Returns: string }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      is_blocked_pair: { Args: { a: string; b: string }; Returns: boolean }
      is_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      join_group: { Args: { gid: string }; Returns: undefined }
      leave_activity: { Args: { aid: string }; Returns: undefined }
      leave_group: { Args: { gid: string }; Returns: undefined }
      list_feedback: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          category: string
          created_at: string
          id: string
          sender_name: string
          status: string
          title: string
        }[]
      }
      log_admin: {
        Args: { act: string; n: string; tid: string; tu: string }
        Returns: undefined
      }
      mark_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      my_age_group: { Args: Record<PropertyKey, never>; Returns: string }
      my_profile_row: {
        Args: Record<PropertyKey, never>
        Returns: {
          allow_contact: string
          avatar_path: string | null
          bio: string | null
          birth_date: string
          consented_at: string
          created_at: string | null
          declared_muslim: boolean
          declared_norway: boolean
          declared_section: string
          first_name: string
          id: string
          interests: string[]
          language: string
          municipality_id: number | null
          muted: boolean
          notify_activities: boolean
          notify_messages: boolean
          section: string | null
          verification_status: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      my_section: { Args: Record<PropertyKey, never>; Returns: string }
      notify: {
        Args: { a: string; b: string; k: string; t: string; u: string }
        Returns: undefined
      }
      owner_add_staff: {
        Args: { p_email: string; p_role: string }
        Returns: undefined
      }
      owner_list_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          first_name: string
          role: string
          user_id: string
        }[]
      }
      owner_remove_staff: { Args: { uid: string }; Returns: undefined }
      pending_verifications: {
        Args: Record<PropertyKey, never>
        Returns: {
          birth_date: string
          created_at: string
          declared_section: string
          email: string
          first_name: string
          language: string
          municipality_id: number
          user_id: string
          verification_status: string
        }[]
      }
      recompute_activity: { Args: { aid: string }; Returns: undefined }
      report_content: {
        Args: {
          p_details: string
          p_reason: string
          p_target: string
          p_type: string
        }
        Returns: undefined
      }
      request_admin_review: { Args: { aid: string }; Returns: undefined }
      request_join: { Args: { aid: string }; Returns: undefined }
      request_manual_verification: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      respond_join: {
        Args: { accept: boolean; aid: string; uid: string }
        Returns: undefined
      }
      safe_profile: {
        Args: { u: string }
        Returns: {
          age: number
          allow_contact: string
          avatar_path: string
          bio: string
          first_name: string
          id: string
          interests: string[]
          municipality_id: number
        }[]
      }
      safe_profiles: {
        Args: Record<PropertyKey, never>
        Returns: {
          age: number
          allow_contact: string
          avatar_path: string
          bio: string
          first_name: string
          id: string
          interests: string[]
          municipality_id: number
        }[]
      }
      same_circle: { Args: { u: string }; Returns: boolean }
      search_members: {
        Args: { p_query: string }
        Returns: {
          age: number
          can_message: boolean
          first_name: string
          id: string
          municipality: string
          section: string
        }[]
      }
      search_staff_members: {
        Args: { p_query: string }
        Returns: {
          first_name: string
          muted: boolean
          section: string
          staff_role: string
          user_id: string
          verification_status: string
        }[]
      }
      send_direct_message: {
        Args: { other: string; p_body: string }
        Returns: string
      }
      send_message: {
        Args: { aid: string; gid: string; p_body: string }
        Returns: string
      }
      set_feedback_status: {
        Args: { p_feedback_id: string; p_status: string }
        Returns: undefined
      }
      set_registration_open: {
        Args: { aid: string; open: boolean }
        Returns: undefined
      }
      shares_context: { Args: { u: string }; Returns: boolean }
      staff_member_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          birth_date: string
          created_at: string
          declared_section: string
          email: string
          first_name: string
          municipality_id: number
          muted: boolean
          section: string
          staff_role: string
          user_id: string
          verification_status: string
        }[]
      }
      staff_role: { Args: Record<PropertyKey, never>; Returns: string }
      staff_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_name: string
          role: string
        }[]
      }
      submit_appeal: { Args: { p_message: string }; Returns: undefined }
      submit_feedback: {
        Args: { p_body: string; p_category: string; p_title: string }
        Returns: string
      }
      unblock_user: { Args: { uid: string }; Returns: undefined }
      user_age_group: { Args: { u: string }; Returns: string }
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
