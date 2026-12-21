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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      products: {
        Row: {
          id: string
          sku: string
          name_ar: string | null
          category_slug: string | null
          product_type: string | null
          brand: string | null
          price_egp: number | null
          compare_price_egp: number | null
          stock: number | null
          compatibility: string | null
          description_ar: string | null
          image_url: string | null
          is_active: boolean | null
        }
        Insert: {
          id?: string
          sku: string
          name_ar?: string | null
          category_slug?: string | null
          product_type?: string | null
          brand?: string | null
          price_egp?: number | null
          compare_price_egp?: number | null
          stock?: number | null
          compatibility?: string | null
          description_ar?: string | null
          image_url?: string | null
          is_active?: boolean | null
        }
        Update: {
          id?: string
          sku?: string
          name_ar?: string | null
          category_slug?: string | null
          product_type?: string | null
          brand?: string | null
          price_egp?: number | null
          compare_price_egp?: number | null
          stock?: number | null
          compatibility?: string | null
          description_ar?: string | null
          image_url?: string | null
          is_active?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["id"]
            isOneToOne: false
            referencedRelation: "product_images"
            referencedColumns: ["product_id"]
          },
        ]
      }
      product_images: {
        Row: {
          id: string
          product_id: string
          url: string | null
          sort_order: number | null
          created_at: string | null
        }
        Insert: {
          id?: string
          product_id: string
          url?: string | null
          sort_order?: number | null
          created_at?: string | null
        }
        Update: {
          id?: string
          product_id?: string
          url?: string | null
          sort_order?: number | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          slug: string
          name_ar: string | null
          sort_order: number | null
          is_hidden: boolean
        }
        Insert: {
          slug: string
          name_ar?: string | null
          sort_order?: number | null
          is_hidden?: boolean
        }
        Update: {
          slug?: string
          name_ar?: string | null
          sort_order?: number | null
          is_hidden?: boolean
        }
        Relationships: []
      }
      orders: {
        Row: {
          id: string
          reference: string
          status: string
          payment_method: string
          customer_name: string
          customer_phone: string
          alt_phone: string | null
          governorate: string | null
          address: string
          notes: string | null
          subtotal_egp: number
          shipping_egp: number
          total_egp: number
          created_at: string
          updated_at: string
          client_token: string | null
        }
        Insert: {
          id?: string
          reference: string
          status?: string
          payment_method?: string
          customer_name: string
          customer_phone: string
          alt_phone?: string | null
          governorate?: string | null
          address: string
          notes?: string | null
          subtotal_egp: number
          shipping_egp?: number
          total_egp: number
          created_at?: string
          updated_at?: string
          client_token?: string | null
        }
        Update: {
          id?: string
          reference?: string
          status?: string
          payment_method?: string
          customer_name?: string
          customer_phone?: string
          alt_phone?: string | null
          governorate?: string | null
          address?: string
          notes?: string | null
          subtotal_egp?: number
          shipping_egp?: number
          total_egp?: number
          created_at?: string
          updated_at?: string
          client_token?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: number
          order_id: string
          sku: string
          name_snapshot: string
          quantity: number
          unit_price_egp: number
        }
        Insert: {
          id?: number
          order_id: string
          sku: string
          name_snapshot: string
          quantity: number
          unit_price_egp: number
        }
        Update: {
          id?: number
          order_id?: string
          sku?: string
          name_snapshot?: string
          quantity?: number
          unit_price_egp?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_changes: {
        Row: {
          id: number
          sku: string
          name_snapshot: string | null
          field: string
          old_value: string | null
          new_value: string | null
          changed_by: string | null
          changed_at: string
        }
        Insert: {
          id?: number
          sku: string
          name_snapshot?: string | null
          field: string
          old_value?: string | null
          new_value?: string | null
          changed_by?: string | null
          changed_at?: string
        }
        Update: {
          id?: number
          sku?: string
          name_snapshot?: string | null
          field?: string
          old_value?: string | null
          new_value?: string | null
          changed_by?: string | null
          changed_at?: string
        }
        Relationships: []
      }
      review_settings: {
        Row: {
          id: boolean
          auto_publish: boolean
          updated_at: string
        }
        Insert: {
          id?: boolean
          auto_publish?: boolean
          updated_at?: string
        }
        Update: {
          id?: boolean
          auto_publish?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      product_reviews: {
        Row: {
          id: string
          order_id: string
          sku: string
          rating: number
          body: string | null
          author_name: string
          customer_key: string
          status: string
          admin_reply: string | null
          admin_reply_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          order_id: string
          sku: string
          rating: number
          body?: string | null
          author_name: string
          customer_key: string
          status?: string
          admin_reply?: string | null
          admin_reply_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          sku?: string
          rating?: number
          body?: string | null
          author_name?: string
          customer_key?: string
          status?: string
          admin_reply?: string | null
          admin_reply_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_sku_fkey"
            columns: ["sku"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["sku"]
          },
        ]
      }
    }
    Views: {
      product_ratings: {
        Row: {
          sku: string | null
          review_count: number | null
          average_rating: number | null
        }
        Relationships: []
      }
      product_reviews_public: {
        Row: {
          id: string | null
          sku: string | null
          rating: number | null
          body: string | null
          author_name: string | null
          admin_reply: string | null
          admin_reply_at: string | null
          created_at: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      desk_sales: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      desk_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      desk_bulk_apply: {
        Args: {
          p_query: string
          p_gap: string | null
          p_skus: string[] | null
          p_changes: Json
        }
        Returns: Json
      }
      desk_bulk_preview: {
        Args: {
          p_query: string
          p_gap: string | null
          p_skus: string[] | null
          p_changes: Json
          p_sample?: number
        }
        Returns: Json
      }
      desk_bulk_undo: {
        Args: { p_batch_id: string }
        Returns: Json
      }
      desk_product_gaps: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      home_bestsellers: {
        Args: { p_limit?: number }
        Returns: Json
      }
      home_new_arrivals: {
        Args: { p_limit?: number }
        Returns: Json
      }
      search_products: {
        Args: {
          p_query: string
          p_category?: string | null
          p_deals_only?: boolean
          p_min_price?: number | null
          p_max_price?: number | null
          p_sort?: string
          p_limit?: number
          p_offset?: number
        }
        Returns: Json
      }
      review_author_name: {
        Args: { p_name: string }
        Returns: string
      }
      review_phone_key: {
        Args: { p_phone: string }
        Returns: string
      }
      submit_product_review: {
        Args: {
          p_reference: string
          p_phone: string
          p_sku: string
          p_rating: number
          p_body?: string | null
        }
        Returns: Json
      }
      search_products_admin: {
        Args: { p_query: string; p_limit?: number; p_gap?: string | null }
        Returns: {
          sku: string
          name_ar: string | null
          brand: string | null
          product_type: string | null
          compatibility: string | null
          category_slug: string | null
          stock: number
          price_egp: number | null
          image_url: string | null
          description_ar: string | null
          is_active: boolean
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
