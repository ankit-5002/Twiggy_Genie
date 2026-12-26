import type { OrderStatus, VegType } from "@/domain/constants";

export interface ApiSanitizedText {
  text: string;
  untrusted: true;
  flagged: boolean;
}

export interface ApiDishSummary {
  id: string;
  name: string;
  base_name: string;
  variant: string | null;
  category: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  eta_minutes: number;
  rating: number;
  eligible?: boolean;
  blocked_reasons?: string[];
}

export interface ApiRestaurantCard {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  price_band: number;
  open_hours: string;
  is_open: boolean;
  distance_km: number;
  eta_minutes: number;
  description: ApiSanitizedText;
  matching_dishes: ApiDishSummary[];
}

export interface ApiHiddenCounts {
  by_allergen: number;
  by_diet: number;
  by_price: number;
  by_eta: number;
}

export interface ApiMenuResponse {
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    rating: number;
    price_band: number;
    open_hours: string;
    is_open: boolean;
    distance_km: number;
    description: ApiSanitizedText;
  };
  dishes: (ApiDishSummary & { eligible: boolean; blocked_reasons: string[] })[];
  hidden_count: number;
}

export interface ApiCartLine {
  id: string;
  dish_id: string;
  name: string;
  variant: string | null;
  veg_type: VegType;
  unit_price: number;
  quantity: number;
  line_total: number;
  prep_minutes: number;
  member_id: string | null;
  eligible: boolean;
  blocked_reasons: string[];
}

export interface ApiBill {
  subtotal: number;
  deliveryCharge: number;
  tax: number;
  total: number;
  limitAmount: number | null;
  requiresHighValueAck: boolean;
  requiresOverLimitAck: boolean;
  overBy: number;
}

export interface ApiCartResponse {
  cart_id: string | null;
  version: number;
  restaurant: {
    id: string;
    name: string;
    city: string;
    is_open: boolean;
  } | null;
  lines: ApiCartLine[];
  bill: ApiBill;
  eta_minutes: number;
  avoid_allergens: string[];
  warnings: string[];
}

export interface ApiPreviewResponse {
  confirmation_id: string;
  expires_at: string;
  bill: ApiBill;
  lines: {
    dish_id: string;
    dish_name: string;
    unit_price: number;
    quantity: number;
    member_id: string | null;
    member_name: string | null;
  }[];
  restaurant: { id: string; name: string };
  eta_minutes: number;
  delivery_address: string;
  warnings: string[];
  requires_high_value_ack: boolean;
  requires_over_limit_ack: boolean;
}

export interface ApiOrder {
  id: string;
  number: number;
  display_number: string;
  restaurant_id: string;
  restaurant_name: string;
  status: OrderStatus;
  can_cancel: boolean;
  eta_minutes: number;
  minutes_remaining: number;
  bill: {
    subtotal: number;
    delivery_charge: number;
    tax: number;
    total: number;
  };
  address_text: string | null;
  items: {
    dish_id: string;
    dish_name: string;
    unit_price: number;
    quantity: number;
    member_name: string | null;
  }[];
  history: { id?: number; status: OrderStatus; at: string }[];
  placed_at: string;
  cancelled_at: string | null;
}

export interface ApiProfile {
  user_id: string;
  address_text: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  diet: string | null;
  allergens: string[];
  avoid_terms: string[];
  budget_default: number | null;
  onboarded_at: string | null;
  updated_at: string;
}

export interface ApiTokenMetadata {
  id: string;
  kind: string;
  label: string | null;
  created_at: string;
  expires_at: string;
  last_used_at: string | null;
  is_expired?: boolean;
}
