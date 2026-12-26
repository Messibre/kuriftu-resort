// Copied from docs/CONTRACT.md in the API repo. Change both together.

export type Role = 'owner' | 'manager' | 'staff'
export type Demand = 'low' | 'medium' | 'high'
/** YYYY-MM-DD in the resort's own day */
export type Day = string
/** ISO time with a zone */
export type Timestamp = string
export type Ok = { ok: true }

export type ErrorCode =
  | 'not_logged_in' | 'no_access' | 'not_found' | 'invalid' | 'conflict' | 'too_many_requests'
  | 'needs_setup' | 'no_model' | 'service_down' | 'server_error'

export type Me = {
  user_id: string; email: string; full_name: string | null; role: Role; staff_id: number | null; today: Day; currency: string
}

export type Missing = { key: string; message: string; href: string }[]

export type Holiday = { name: string; tentative: boolean }
export type ForecastDay = {
  date: Day; weekday: string; model_rooms: number; rooms: number; lower: number | null; upper: number | null
  source: 'forecast' | 'manager'; occupancy_pct: number | null; demand: Demand | null
  events: string[]; holiday: Holiday | null
  override: { rooms: number; reason: string; by: string | null; at: Timestamp } | null
}
export type ModelInfo = {
  version: string; trained_at: Timestamp; data_from: Day; data_to: Day; row_count: number
  status: 'candidate' | 'current' | 'previous' | 'rejected'
  /** mae is rooms. wape, baseline_wape and coverage are shares: 0.1 is 10%. Show them with share() from lib/format. */
  metrics: {
    mae: number; wape: number; coverage: number; baseline_mae: number; baseline_wape: number; baseline_name: string
    folds: number; data_is_invented?: boolean
  }
  activated_at: Timestamp | null; note: string | null
}
export type Forecast = {
  today: Day; total_rooms: number | null; missing: Missing; thresholds: { low: number; peak: number }
  model: ModelInfo | null; days: ForecastDay[]
}
export type OverrideInput = { date: Day; rooms: number; reason: string }

export type PriceRow = {
  date: Day; weekday: string; occupancy_pct: number | null; demand: Demand | null; room_type: string
  suggested_price: number | null; reasons: string[]; steps: { label: string; multiplier: number }[]; base_rate: number
  approved: { price: number; suggested_price: number | null; note: string | null; by: string | null; at: Timestamp } | null
}
export type Pricing = { today: Day; currency: string; missing: Missing; room_types: string[]; rows: PriceRow[] }
export type ApprovePriceInput = { date: Day; room_type: string; approved_price: number; note?: string }
export type PriceRule = {
  room_type: string; base_rate: number; low_demand_multiplier: number; medium_demand_multiplier: number
  high_demand_multiplier: number; weekend_multiplier: number; holiday_multiplier: number; is_active: boolean
}

export type OccupancyDay = {
  date: Day; rooms_sold: number | null; average_rate: number | null; updated_by: string | null; updated_at: Timestamp | null
}
export type Occupancy = { total_rooms: number | null; days: OccupancyDay[] }
export type OccupancyInput = { date: Day; rooms_sold: number; average_rate?: number | null }

export type RevenueDay = {
  date: Day; kind: 'actual' | 'forecast' | 'none'; set_by_manager: boolean; rooms: number | null; occupancy_pct: number | null
  average_rate: number | null; revenue: number | null; forecast_before: number | null; forecast_made_on: Day | null
}
export type Revenue = {
  start_date: Day; end_date: Day; today: Day; currency: string; total_rooms: number | null; missing: Missing
  actual: {
    days: number; revenue: number | null; rooms_sold: number | null; average_rate: number | null
    occupancy_pct: number | null; revpar: number | null; days_without_rate: number
  }
  forecast: {
    days: number; revenue: number | null; rooms: number | null; average_rate: number | null
    occupancy_pct: number | null; days_without_price: number
  }
  labour: { planned_cost: number | null; message: string | null }
  /** wape is already a percent here: show it with percent(). */
  accuracy: {
    status: 'ok' | 'not_enough_data'; days: number; needed_days: number; mae: number | null; wape: number | null; message: string
  }
  days: RevenueDay[]
}

export type EventInput = {
  date: Day; event_name: string; event_type: string | null; expected_impact: Demand | null; description: string | null
}
export type ResortEvent = EventInput & { id: number }
export type HolidayDay = Holiday & { date: Day }

export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
export type ShiftName = 'morning' | 'evening' | 'night'
export type Availability = { days_off?: Weekday[]; shifts?: ShiftName[]; max_hours_week?: number }
export type StaffInput = {
  name: string; email: string | null; department: string; role: string | null; hourly_rate: number | null
  is_active: boolean; availability: Availability | null
}
export type Staff = StaffInput & { staff_id: number; has_account: boolean }

export type StaffingDay = {
  date: Day; rooms: number | null; source: 'forecast' | 'manager'
  departments: { department: string; recommended: number | null; approved: number | null; needed: number | null; reason: string | null }[]
  cost: number | null
}
export type Staffing = { missing: Missing; days: StaffingDay[] }
export type StaffingOverrideInput = { date: Day; department: string; approved_count: number; reason: string }

export type Shift = {
  id: number; staff_id: number; staff_name: string; department: string; date: Day; shift_start: string; shift_end: string
  status: 'draft' | 'published'; source: 'legacy' | 'generated' | 'manual'
  /** false: this person was switched off, so the shift needs somebody else. */
  staff_active: boolean
  /** Broken rules. Only in the schedule, not in the answer to a change. */
  warnings?: string[]
}
export type Schedule = {
  start_date: Day; end_date: Day; missing: Missing; shifts: Shift[]
  staff: { staff_id: number; name: string; department: string; role: string | null; availability: Availability | null }[]
  coverage: { date: Day; department: string; needed: number | null; assigned: number }[]
  draft_count: number; published_count: number; email: { enabled: boolean; message: string }
}
export type ShiftInput = { staff_id: number; date: Day; shift_start: string; shift_end: string; department?: string }
export type ShiftResult = { shift: Shift; warnings: string[] }
export type GenerateResult = {
  created: number; kept: number; unfilled: { date: Day; department: string; missing: number; reason: string }[]
}
export type PublishResult = {
  published: number; message: string; email: { enabled: boolean; sent: number; failed: number }
}
export type MyShift = {
  id: number; date: Day; shift_start: string; shift_end: string; department: string; published_at: Timestamp | null
  /** When a manager changed it after it was published. */
  changed_at: Timestamp | null
}
export type MyShifts = { linked: boolean; shifts: MyShift[] }

export type PromotionInput = {
  title: string; description: string | null; start_date: Day; end_date: Day; discount_percent: number
  room_types: string[]; is_active: boolean
}
export type Promotion = PromotionInput & { id: number }

export type Sentiment = 'positive' | 'neutral' | 'negative'
export type FeedbackInput = {
  date: Day; guest_name: string | null; rating: number; comment: string; sentiment: Sentiment; source: 'email' | 'survey' | 'admin'
}
export type Feedback = FeedbackInput & { id: number }

export type Notification = {
  id: number; type: string; title: string; message: string; related_url: string | null; is_read: boolean; created_at: Timestamp
}
export type Notifications = { unread: number; notifications: Notification[] }
export type NotificationType =
  | 'schedule_published' | 'peak_demand_alert' | 'feedback_negative' | 'override_confirmation' | 'low_occupancy_alert'
export type NotificationPreference = {
  notification_type: NotificationType; label: string; is_enabled: boolean; channel: 'in_app' | 'email'
}
export type NotificationPreferences = { preferences: NotificationPreference[]; email_available: boolean }

export type AuditEntry = {
  id: number; at: Timestamp; actor: string; actor_role: string | null; action: string; details: Record<string, unknown>
}
export type AuditLog = { total: number; entries: AuditEntry[] }
export type AuditFilter = {
  start_date?: Day; end_date?: Day; actor?: string; action?: string; limit?: number; offset?: number
}

export type SettingKey =
  | 'total_rooms' | 'default_currency' | 'peak_demand_threshold' | 'low_demand_threshold' | 'weekend_days'
export type Setting = {
  key: SettingKey; value: unknown; /** Used until the value is confirmed. */ default: unknown; confirmed: boolean; label: string; help: string
  updated_by: string | null; updated_at: Timestamp | null
}
export type StaffingRule = {
  department: string; guest_ratio: number; min_staff: number; max_staff: number | null; hourly_rate: number | null
  rate_confirmed: boolean; required_role: string | null; is_active: boolean
}
/** saved: false means nobody saved the rules yet and these are only suggestions. */
export type StaffingRules = { rules: StaffingRule[]; saved: boolean }

export type UserAccount = {
  user_id: string; email: string; full_name: string | null; role: Role; staff_id: number | null
  is_active: boolean; created_at: Timestamp
}
export type InviteInput = { email: string; full_name: string; role: Role; staff_id?: number | null }
export type UserChange = { full_name?: string; role?: Role; staff_id?: number | null; is_active?: boolean }

export type SystemPart = { status: 'ok' | 'off' | 'error'; message: string }
export type SystemStatus = Record<'api' | 'database' | 'model' | 'assistant' | 'email', SystemPart>
export type ModelList = { current: ModelInfo | null; versions: ModelInfo[] }

export type OnShift = { staff_id: number; name: string; department: string; shift_start: string; shift_end: string; state: 'now' | 'later' | 'finished' }
export type Decision = {
  kind: 'prices' | 'price_check' | 'schedule' | 'unfilled' | 'actuals' | 'feedback'; count: number; title: string; detail: string; href: string
}
export type Today = {
  today: Day; missing: Missing
  occupancy: {
    rooms: number; occupancy_pct: number | null; source: 'forecast' | 'manager'; demand: Demand | null
    lower: number | null; upper: number | null; week: ForecastDay[]
  } | null
  decisions: Decision[]; on_shift: OnShift[]; changes: AuditEntry[]; holiday: Holiday | null; events: string[]
}

export type ChatTicket = { ticket: string; session_id: string; ws_url: string }
export type ChatServerMessage =
  | { type: 'history'; session_id: string; messages: { role: 'user' | 'assistant'; content: string; at: Timestamp }[] }
  | { type: 'answer'; content: string; sources: { name: string; latest: Day | null }[]; at: Timestamp }
  | { type: 'error'; code: 'too_long' | 'too_fast' | 'daily_limit' | 'assistant_down' | 'empty'; message: string }

export type ExportKind = 'forecast' | 'occupancy' | 'schedule' | 'feedback' | 'promotions'
export type DateRange = { start_date: Day; end_date: Day }
