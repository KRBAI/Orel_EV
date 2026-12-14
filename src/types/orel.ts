export type ChargerStatus = 'Available' | 'Charging' | 'Offline' | 'Faulted' | 'Preparing' | 'Unavailable';

export type ErrorCode = 'NoError' | 'OverCurrent' | 'OverVoltage' | 'UnderVoltage' | 'GroundFault' | 'OtherError';

export interface Charger {
  charger_id: string;
  serial_number: string;
  vendor: string;
  model: string;
  connector_id: number;
  connector_type: string;
  max_power_kw: number;
  max_current_a?: number;
  firmware_version?: string;
  location_name: string;
  address: string;
  lat: number;
  lng: number;
  status: ChargerStatus;
  charger_status?: string;
  connected: boolean;
  relay_on?: boolean;
  error_code: ErrorCode | string;
  active_transaction_id: number;
  active_user_uid: string;
  voltage_v: number;
  current_a: number;
  current_power_kw: number;
  energy_delivered_kwh: number;
  tariff_lkr: number;
  last_updated: string;
  last_heartbeat?: string;
  amenities?: string[];
  operating_hours?: string;
  is_partner?: boolean;
}

export interface SmartSocketMirror {
  socket_id: string;
  device_type: string;
  relay_on: boolean;
  status: ChargerStatus;
  connected: boolean;
  error_code: ErrorCode | string;
  voltage_v: number;
  current_a: number;
  power_w: number;
  current_power_kw: number;
  energy_kwh: number;
  last_updated: string;
}

export type CommandLimitType = 'full' | 'energy' | 'duration' | 'cost';

export interface ChargerCommand {
  id: string;
  charger_id: string;
  command: 'RemoteStartTransaction' | 'RemoteStopTransaction' | 'TURN_ON' | 'TURN_OFF' | string;
  status: 'PENDING' | 'EXECUTED' | 'FAILED' | string;
  id_tag: string;
  user_uid?: string;
  connector_id: number;
  limit_type?: CommandLimitType;
  limit_value?: number;
  created_at: string;
}

export interface Booking {
  id: string;
  charger_id: string;
  charger_name?: string;
  user_uid: string;
  vehicle_name: string;
  start_time: string;
  duration_mins: number;
  deposit_lkr: number;
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | string;
  created_at: string;
}

export interface OcppHostApplication {
  id: string;
  host_name: string;
  business_name: string;
  email: string;
  phone: string;
  charger_id: string;
  ocpp_protocol: 'OCPP 1.6-J';
  vendor: string;
  model: string;
  max_power_kw: number;
  connector_type: string;
  phases: '1-Phase' | '3-Phase';
  tariff_lkr: number;
  location_name: string;
  address: string;
  lat: number;
  lng: number;
  operating_hours: string;
  amenities: string[];
  public_visible: boolean;
  ocpp_ws_url: string;
  auth_key: string;
  status: 'PROVISIONED' | 'ONLINE' | string;
  created_at: string;
}

export interface EVVehicle {
  id: string;
  make: string;
  model: string;
  nickname?: string;
  year?: number;
  license_plate?: string;
  battery_kwh: number;
  max_ac_kw: number;
  connector: string;
  efficiency_kwh_per_100km: number;
  is_default: boolean;
  image_url?: string;
}

export interface RfidCard {
  uid: string;
  label: string;
  active: boolean;
  added_at: string;
}

export interface PaymentMethod {
  id: string;
  brand: 'Visa' | 'MasterCard';
  last4: string;
  expiry: string;
  holder: string;
  is_default: boolean;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  wallet_balance_lkr: number;
  reserved_deposit_lkr: number;
  rfid_tag?: string;
  rfid_cards: RfidCard[];
  vehicles: EVVehicle[];
  payment_methods: PaymentMethod[];
}

export interface ChargingSession {
  id: string;
  charger_id: string;
  location_name: string;
  date_label: string;
  timestamp: string;
  energy_kwh: number;
  duration_secs: number;
  cost_lkr: number;
  vehicle_name: string;
  user_uid?: string;
  status: 'Completed' | 'Stopped' | string;
}

export interface WalletActivity {
  id: string;
  type: 'Top-Up' | 'Payment' | 'Refund';
  title: string;
  subtitle: string;
  amount_lkr: number;
  timestamp: string;
}

export interface TelemetryPoint {
  time: string;
  ts: number;
  power_kw: number;
  power_w: number;
  voltage_v: number;
  current_a: number;
}

export type AppPage = 'home' | 'explore' | 'charge' | 'trip-planner' | 'connect-ocpp' | 'account';
