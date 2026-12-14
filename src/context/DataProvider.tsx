import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  Timestamp,
  serverTimestamp,
} from 'firebase/firestore';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  User as FirebaseAuthUser,
} from 'firebase/auth';
import { getFirebaseAuth, getFirebaseFirestore } from '../config/firebase';
import {
  listCollectionDocs,
  getSingleDoc,
  createCollectionDoc,
  patchDocumentFields,
} from '../services/firestoreRest';
import {
  Charger,
  SmartSocketMirror,
  ChargerCommand,
  Booking,
  OcppHostApplication,
  UserProfile,
  ChargingSession,
  WalletActivity,
  TelemetryPoint,
  CommandLimitType,
  EVVehicle,
} from '../types/orel';
import { DEFAULT_EV_CATALOG } from '../data/seedData';
import { GpsCoordinates, GpsStatus, useGeolocation } from '../hooks/useGeolocation';

export interface CompletedSessionSummary {
  charger: Charger;
  energyKwh: number;
  durationSecs: number;
  costLkr: number;
}

export interface AddVehiclePayload {
  make: string;
  model: string;
  nickname?: string;
  year?: number;
  license_plate?: string;
  battery_kwh: number;
  max_ac_kw: number;
  connector: string;
  efficiency_kwh_per_100km: number;
}

interface DataContextValue {
  loading: boolean;
  authReady: boolean;
  isAuthenticated: boolean;
  authUser: FirebaseAuthUser | null;
  authModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  openAuthModal: (mode?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, phone: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;

  firebaseError: string | null;
  dismissFirebaseError: () => void;
  lastSyncedAt: string | null;
  nowMs: number;
  userLocation: GpsCoordinates | null;
  gpsStatus: GpsStatus;
  gpsError: string | null;
  requestGpsLocation: () => void;

  chargers: Charger[];
  socketMirror: SmartSocketMirror | null;
  commands: ChargerCommand[];
  bookings: Booking[];
  hostApplications: OcppHostApplication[];
  user: UserProfile;
  sessions: ChargingSession[];
  walletActivity: WalletActivity[];

  telemetryHistory: Record<string, TelemetryPoint[]>;
  selectedChargerId: string;
  setSelectedChargerId: (id: string) => void;
  completedModal: CompletedSessionSummary | null;
  dismissCompletedModal: () => void;

  refreshLiveData: () => Promise<void>;
  startCharging: (chargerId: string, limitType: CommandLimitType, limitValue: number) => Promise<void>;
  stopCharging: (chargerId: string) => Promise<void>;
  createBooking: (chargerId: string, startTime: string, durationMins: number) => Promise<Booking | null>;
  registerOcppCharger: (
    payload: Omit<OcppHostApplication, 'id' | 'status' | 'created_at' | 'ocpp_protocol'>
  ) => Promise<OcppHostApplication>;

  topUpWallet: (amountLkr: number) => Promise<void>;
  setDefaultVehicle: (vehicleId: string) => Promise<void>;
  addVehicle: (vehicle: AddVehiclePayload) => Promise<void>;
  deleteVehicle: (vehicleId: string) => Promise<void>;
  addRfidCard: (uid: string, label: string) => Promise<void>;
  toggleRfidCard: (uid: string) => void;
}

const DataContext = createContext<DataContextValue | null>(null);

function normalizeIso(val: unknown): string {
  if (!val) return new Date(0).toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function inferMaxPowerKw(raw: Record<string, unknown>, id: string): number {
  const model = String(raw.model || '');
  const connector = String(raw.connector_type || '');
  const isSocket =
    id.includes('socket') ||
    model.includes('BL0937') ||
    connector.includes('13A');

  if (isSocket) {
    return raw.max_power_kw !== undefined && Number(raw.max_power_kw) > 0
      ? Number(raw.max_power_kw)
      : 3.0;
  }

  if (raw.max_power_kw !== undefined && Number(raw.max_power_kw) > 0) {
    const val = Number(raw.max_power_kw);
    if (val >= 3.5 && val <= 4.0) return 7.2;
    return val;
  }

  if (model.includes('22')) return 22.0;

  if (raw.max_current_a) {
    const computed = Number(((Number(raw.max_current_a) * 230) / 1000).toFixed(1));
    if (computed < 7.0) return 7.2;
    return computed;
  }

  return 7.2;
}

function inferConnectorType(raw: Record<string, unknown>, id: string): string {
  if (raw.connector_type) return String(raw.connector_type);
  if (id.includes('socket') || String(raw.model || '').includes('BL0937')) {
    return '13A Smart Socket (2W/3W)';
  }
  return 'Type 2 AC';
}

function mapChargerDoc(id: string, raw: Record<string, unknown>): Charger {
  const statusVal = String(raw.status ?? raw.charger_status ?? 'Available') as Charger['status'];
  return {
    charger_id: String(raw.charger_id ?? id),
    serial_number: String(raw.serial_number ?? id),
    vendor: String(raw.vendor ?? 'Orel-OCPP'),
    model: String(raw.model ?? 'OCPP-1.6J'),
    connector_id: Number(raw.connector_id ?? 1),
    connector_type: inferConnectorType(raw, id),
    max_power_kw: inferMaxPowerKw(raw, id),
    max_current_a: raw.max_current_a ? Number(raw.max_current_a) : undefined,
    firmware_version: raw.firmware_version ? String(raw.firmware_version) : undefined,
    location_name: String(raw.location_name ?? `Orel EV - ${id}`),
    address: String(raw.address ?? 'Sri Lanka'),
    lat: Number(raw.lat ?? 6.867941),
    lng: Number(raw.lng ?? 80.063097),
    status: statusVal,
    charger_status: raw.charger_status ? String(raw.charger_status) : undefined,
    connected: Boolean(raw.connected ?? false),
    relay_on: raw.relay_on !== undefined ? Boolean(raw.relay_on) : undefined,
    error_code: String(raw.error_code ?? 'NoError'),
    active_transaction_id: Number(raw.active_transaction_id ?? 0),
    active_user_uid: String(raw.active_user_uid ?? ''),
    voltage_v: Number(raw.voltage_v ?? 0),
    current_a: Number(raw.current_a ?? 0),
    current_power_kw: Number(raw.current_power_kw ?? 0),
    energy_delivered_kwh: Number(raw.energy_delivered_kwh ?? 0),
    tariff_lkr: Number(raw.tariff_lkr ?? 95),
    last_updated: normalizeIso(raw.last_updated || raw.updated_at || raw.last_heartbeat),
    last_heartbeat: raw.last_heartbeat ? normalizeIso(raw.last_heartbeat) : undefined,
    amenities: Array.isArray(raw.amenities) ? raw.amenities.map(String) : undefined,
    operating_hours: raw.operating_hours ? String(raw.operating_hours) : undefined,
    is_partner: Boolean(raw.is_partner),
  };
}

function mapCommandDoc(id: string, data: Record<string, unknown>): ChargerCommand {
  return {
    id,
    charger_id: String(data.charger_id ?? ''),
    command: String(data.command ?? ''),
    status: String(data.status ?? 'PENDING'),
    id_tag: String(data.id_tag ?? ''),
    user_uid: data.user_uid ? String(data.user_uid) : undefined,
    connector_id: Number(data.connector_id ?? 1),
    limit_type: data.limit_type as CommandLimitType | undefined,
    limit_value: data.limit_value !== undefined ? Number(data.limit_value) : undefined,
    created_at: normalizeIso(data.created_at),
  };
}

function mapBookingDoc(id: string, data: Record<string, unknown>): Booking {
  return {
    id,
    charger_id: String(data.charger_id ?? ''),
    charger_name: String(data.charger_name ?? data.charger_id ?? ''),
    user_uid: String(data.user_uid ?? ''),
    vehicle_name: String(data.vehicle_name ?? ''),
    start_time: String(data.start_time ?? ''),
    duration_mins: Number(data.duration_mins ?? 60),
    deposit_lkr: Number(data.deposit_lkr ?? 200),
    status: String(data.status ?? 'CONFIRMED'),
    created_at: normalizeIso(data.created_at),
  };
}

function mapTransactionDoc(id: string, r: Record<string, unknown>): ChargingSession {
  const ts = normalizeIso(r.start_time || r.timestamp);
  const dt = new Date(ts);
  return {
    id,
    charger_id: String(r.charger_id ?? r.station_name ?? 'OREL'),
    location_name: String(r.station_name ?? r.description ?? 'OREL EV Station'),
    date_label: Number.isNaN(dt.getTime())
      ? 'Recent'
      : dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    timestamp: ts,
    energy_kwh: Number(r.energy_delivered_kwh ?? r.energy_kwh ?? 0),
    duration_secs: Number(r.duration_seconds ?? 0),
    cost_lkr: Number(r.cost_lkr ?? r.total_cost ?? r.amount_lkr ?? 0),
    vehicle_name: String(r.vehicle_name ?? 'OREL EV'),
    user_uid: r.user_uid ? String(r.user_uid) : undefined,
    status: 'Completed',
  };
}

function mapRfidDoc(id: string, r: Record<string, unknown>) {
  return {
    id,
    uid: String(r.physical_id_tag ?? id),
    label: String(r.label ?? 'Orel Keycard'),
    active: String(r.status ?? 'active').toLowerCase() === 'active',
    added_at: normalizeIso(r.linked_date).slice(0, 10),
    user_uid: String(r.user_uid ?? ''),
  };
}

function mapHostAppDoc(id: string, r: Record<string, unknown>): OcppHostApplication {
  return {
    id,
    host_name: String(r.host_name ?? ''),
    business_name: String(r.business_name ?? ''),
    email: String(r.email ?? ''),
    phone: String(r.phone ?? ''),
    charger_id: String(r.charger_id ?? ''),
    ocpp_protocol: 'OCPP 1.6-J',
    vendor: String(r.vendor ?? ''),
    model: String(r.model ?? ''),
    max_power_kw: Number(r.max_power_kw ?? 7.2),
    connector_type: String(r.connector_type ?? 'Type 2'),
    phases: (r.phases as '1-Phase' | '3-Phase') ?? '3-Phase',
    tariff_lkr: Number(r.tariff_lkr ?? 95),
    location_name: String(r.location_name ?? ''),
    address: String(r.address ?? ''),
    lat: Number(r.lat ?? 6.8679),
    lng: Number(r.lng ?? 80.0631),
    operating_hours: String(r.operating_hours ?? '24 Hours'),
    amenities: Array.isArray(r.amenities) ? r.amenities.map(String) : [],
    public_visible: Boolean(r.public_visible ?? true),
    ocpp_ws_url: String(r.ocpp_ws_url ?? ''),
    auth_key: String(r.auth_key ?? ''),
    status: String(r.status ?? 'ONLINE'),
    created_at: normalizeIso(r.created_at),
  };
}

function mapVehicleDoc(id: string, raw: Record<string, unknown>): EVVehicle {
  const connector = String(raw.connector_type ?? raw.connector ?? 'Type 2 AC');
  const battery = Number(raw.battery_capacity_kwh ?? raw.battery_kwh ?? 60.0);
  const inferredMaxAc = raw.max_ac_kw
    ? Number(raw.max_ac_kw)
    : connector.includes('13A')
    ? 3.0
    : battery > 70
    ? 22.0
    : 11.0;

  return {
    id,
    make: String(raw.make ?? 'EV'),
    model: String(raw.model ?? ''),
    nickname: raw.nickname ? String(raw.nickname) : undefined,
    year: raw.year ? Number(raw.year) : undefined,
    license_plate: raw.license_plate ? String(raw.license_plate) : undefined,
    battery_kwh: battery,
    max_ac_kw: inferredMaxAc,
    connector,
    efficiency_kwh_per_100km: Number(raw.efficiency_kwh_per_100km ?? 16.0),
    is_default: Boolean(raw.is_primary ?? raw.is_default ?? false),
    image_url: raw.image_url ? String(raw.image_url) : undefined,
  };
}

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const db = useMemo(() => getFirebaseFirestore(), []);
  const auth = useMemo(() => getFirebaseAuth(), []);

  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<FirebaseAuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');

  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const restSyncOkRef = useRef(false);
  const { userLocation, gpsStatus, gpsError, requestGpsLocation } = useGeolocation();

  const [chargers, setChargers] = useState<Charger[]>([]);
  const [socketMirror, setSocketMirror] = useState<SmartSocketMirror | null>(null);
  const [commands, setCommands] = useState<ChargerCommand[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [hostApplications, setHostApplications] = useState<OcppHostApplication[]>([]);
  const [rawUserDoc, setRawUserDoc] = useState<Record<string, unknown> | null>(null);
  const [userVehicles, setUserVehicles] = useState<EVVehicle[]>([]);
  const [guestVehicleId, setGuestVehicleId] = useState<string>(DEFAULT_EV_CATALOG[0].id);
  const [rfidDocs, setRfidDocs] = useState<
    Array<{ id: string; uid: string; label: string; active: boolean; added_at: string; user_uid: string }>
  >([]);
  const [sessions, setSessions] = useState<ChargingSession[]>([]);

  const [telemetryHistory, setTelemetryHistory] = useState<Record<string, TelemetryPoint[]>>({});
  const [selectedChargerId, setSelectedChargerId] = useState<string>('socket_1');
  const [completedModal, setCompletedModal] = useState<CompletedSessionSummary | null>(null);

  const LAST_CHARGERS_CACHE_KEY = 'orel_ev_cached_chargers_v1';

  // Load cached chargers immediately if available while fresh Firestore fetch completes
  useEffect(() => {
    try {
      const cached = localStorage.getItem(LAST_CHARGERS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as Charger[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setChargers(parsed);
          setLoading(false);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const applyChargersList = useCallback((parsed: Charger[]) => {
    setChargers(parsed);
    setLoading(false);
    setLastSyncedAt(new Date().toISOString());
    setFirebaseError(null);
    try {
      localStorage.setItem(LAST_CHARGERS_CACHE_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore storage quota errors
    }

    if (parsed.length > 0) {
      setSelectedChargerId((prev) =>
        parsed.some((c) => c.charger_id === prev) ? prev : parsed[0].charger_id
      );
    }

    const nowTime = new Date().toLocaleTimeString([], {
      hour12: false,
      minute: '2-digit',
      second: '2-digit',
    });
    setTelemetryHistory((prevHist) => {
      const next = { ...prevHist };
      parsed.forEach((ch) => {
        const existing = next[ch.charger_id] || [];
        const pt: TelemetryPoint = {
          time: nowTime,
          ts: Date.now(),
          power_kw: ch.current_power_kw,
          power_w: Number((ch.current_power_kw * 1000).toFixed(1)),
          voltage_v: ch.voltage_v,
          current_a: ch.current_a,
        };
        next[ch.charger_id] = [...existing.slice(-59), pt];
      });
      return next;
    });
  }, []);

  // Quota-friendly Firestore REST fetcher (runs on mount, after writes, and every 45s)
  const fetchPublicCollectionsViaRest = useCallback(async () => {
    try {
      const [chargerDocs, socketDoc, commandDocs, bookingDocs, txDocs, rfidList, hostDocs] =
        await Promise.all([
          listCollectionDocs('Chargers', 50),
          getSingleDoc('Sockets', 'socket_1').catch(() => null),
          listCollectionDocs('Commands', 20).catch(() => []),
          listCollectionDocs('Bookings', 30).catch(() => []),
          listCollectionDocs('Transactions', 30).catch(() => []),
          listCollectionDocs('RfidCards', 30).catch(() => []),
          listCollectionDocs('OcppHostApplications', 30).catch(() => []),
        ]);

      restSyncOkRef.current = true;
      const parsedChargers = chargerDocs.map((d) => mapChargerDoc(d.id, d.data));
      applyChargersList(parsedChargers);

      if (socketDoc) {
        const raw = socketDoc.data;
        setSocketMirror({
          socket_id: String(raw.socket_id ?? socketDoc.id),
          device_type: String(raw.device_type ?? 'ESP12F-BL0937-13A'),
          relay_on: Boolean(raw.relay_on),
          status: String(raw.status ?? 'Available') as SmartSocketMirror['status'],
          connected: Boolean(raw.connected ?? false),
          error_code: String(raw.error_code ?? 'NoError'),
          voltage_v: Number(raw.voltage_v ?? 0),
          current_a: Number(raw.current_a ?? 0),
          power_w: Number(raw.power_w ?? 0),
          current_power_kw: Number(raw.current_power_kw ?? 0),
          energy_kwh: Number(raw.energy_kwh ?? 0),
          last_updated: normalizeIso(raw.last_updated),
        });
      }

      if (commandDocs.length > 0) {
        setCommands(
          commandDocs
            .map((d) => mapCommandDoc(d.id, d.data))
            .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        );
      }

      if (bookingDocs.length > 0) {
        setBookings(
          bookingDocs
            .map((d) => mapBookingDoc(d.id, d.data))
            .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        );
      }

      if (txDocs.length > 0) {
        setSessions(
          txDocs
            .map((d) => mapTransactionDoc(d.id, d.data))
            .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
        );
      }

      if (rfidList.length > 0) {
        setRfidDocs(rfidList.map((d) => mapRfidDoc(d.id, d.data)));
      }

      if (hostDocs.length > 0) {
        setHostApplications(hostDocs.map((d) => mapHostAppDoc(d.id, d.data)));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch Firestore charger data.';
      // If we hit 429 quota or temporary rate limit and already have cached/loaded chargers, don't overwrite them
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        setFirebaseError(
          'Firebase Spark free-tier read quota (429 RESOURCE_EXHAUSTED) was temporarily reached on project orel-ev-30759. Displaying latest synced charger data.'
        );
      } else if (!restSyncOkRef.current) {
        setFirebaseError(msg);
      }
      setLoading(false);
    }
  }, [applyChargersList]);

  // 1s live clock
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setAuthUser(fbUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, [auth]);

  // Initial REST load + gentle 45s polling + lightweight SDK listener on Chargers only
  useEffect(() => {
    fetchPublicCollectionsViaRest();
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchPublicCollectionsViaRest();
      }
    }, 45000);

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'Chargers'),
        (snap) => {
          const parsed = snap.docs.map((d) => mapChargerDoc(d.id, d.data()));
          if (parsed.length > 0) {
            applyChargersList(parsed);
          }
        },
        () => {
          // Silently rely on REST/cache if WebChannel/API key hits quota
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'Commands'), orderBy('created_at', 'desc'), limit(20)),
        (snap) => {
          setCommands(snap.docs.map((d) => mapCommandDoc(d.id, d.data())));
        },
        () => {}
      )
    );

    return () => {
      window.clearInterval(pollId);
      unsubs.forEach((u) => u());
    };
  }, [db, fetchPublicCollectionsViaRest, applyChargersList]);

  // Authenticated user's Firestore Users/{uid} & Users/{uid}/Vehicles real-time sync + REST fallback
  useEffect(() => {
    if (!authUser) {
      setRawUserDoc(null);
      setUserVehicles([]);
      return;
    }

    const fetchUserViaRest = async () => {
      try {
        const [uDoc, vDocs] = await Promise.all([
          getSingleDoc('Users', authUser.uid),
          listCollectionDocs(`Users/${authUser.uid}/Vehicles`, 50).catch(() => []),
        ]);
        if (uDoc) {
          setRawUserDoc(uDoc.data);
        }
        const list = vDocs.map((d) => mapVehicleDoc(d.id, d.data));
        if (list.length > 0 && !list.some((v) => v.is_default)) {
          list[0].is_default = true;
        }
        if (list.length > 0) {
          setUserVehicles(list);
        }
      } catch {
        // Ignore if private rules require SDK token
      }
    };
    fetchUserViaRest();

    const userRef = doc(db, 'Users', authUser.uid);
    const vehiclesRef = collection(db, 'Users', authUser.uid, 'Vehicles');

    const unsubUser = onSnapshot(
      userRef,
      async (snap) => {
        if (snap.exists()) {
          setRawUserDoc(snap.data());
        } else {
          const initialProfile = {
            uid: authUser.uid,
            name: authUser.displayName || authUser.email?.split('@')[0] || 'OREL EV Driver',
            email: authUser.email || '',
            phone: '',
            phone_number: '',
            wallet_balance: 0,
            wallet_balance_lkr: 0,
            rfid_tag: '',
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
          };
          await setDoc(userRef, initialProfile, { merge: true }).catch(() => {});
        }
      },
      () => {}
    );

    const unsubVehicles = onSnapshot(
      vehiclesRef,
      (snap) => {
        const list = snap.docs.map((d) => mapVehicleDoc(d.id, d.data()));
        if (list.length > 0 && !list.some((v) => v.is_default)) {
          list[0].is_default = true;
        }
        setUserVehicles(list);
      },
      () => {}
    );

    return () => {
      unsubUser();
      unsubVehicles();
    };
  }, [db, authUser]);

  const user: UserProfile = useMemo(() => {
    if (!authUser) {
      return {
        uid: '',
        name: 'Guest Driver',
        email: '',
        phone: '',
        wallet_balance_lkr: 0,
        reserved_deposit_lkr: 0,
        rfid_tag: '',
        rfid_cards: [],
        vehicles: DEFAULT_EV_CATALOG.map((v) => ({ ...v, is_default: v.id === guestVehicleId })),
        payment_methods: [],
      };
    }

    const raw = rawUserDoc || {};
    const primaryRfid = raw.rfid_tag ? String(raw.rfid_tag) : '';
    const userCards = rfidDocs
      .filter((rc) => rc.user_uid === authUser.uid)
      .map(({ uid, label, active, added_at }) => ({ uid, label, active, added_at }));

    if (primaryRfid && !userCards.some((c) => c.uid === primaryRfid)) {
      userCards.push({
        uid: primaryRfid,
        label: 'Primary OREL RFID Tag',
        active: true,
        added_at: normalizeIso(raw.created_at).slice(0, 10),
      });
    }

    const displayName = String(
      raw.name ?? authUser.displayName ?? authUser.email?.split('@')[0] ?? 'OREL EV Driver'
    );

    return {
      uid: authUser.uid,
      name: displayName,
      email: String(raw.email ?? authUser.email ?? ''),
      phone: String(raw.phone ?? raw.phone_number ?? ''),
      wallet_balance_lkr: Number(raw.wallet_balance_lkr ?? raw.wallet_balance ?? 0),
      reserved_deposit_lkr: Number(raw.reserved_deposit_lkr ?? 0),
      rfid_tag: primaryRfid,
      rfid_cards: userCards,
      vehicles: userVehicles.length > 0 ? userVehicles : DEFAULT_EV_CATALOG,
      payment_methods: [
        {
          id: 'pm_1',
          brand: 'Visa',
          last4: '4242',
          expiry: '12/28',
          holder: displayName,
          is_default: true,
        },
      ],
    };
  }, [authUser, rawUserDoc, rfidDocs, userVehicles, guestVehicleId]);

  const userSessions = useMemo(() => {
    if (!authUser) return sessions;
    return sessions.filter((s) => !s.user_uid || s.user_uid === authUser.uid);
  }, [sessions, authUser]);

  const walletActivity: WalletActivity[] = useMemo(
    () =>
      userSessions.map((s) => ({
        id: `tx_${s.id}`,
        type: 'Payment',
        title: `Charging Session · ${s.location_name}`,
        subtitle: `${s.date_label} · ${s.energy_kwh.toFixed(2)} kWh · ${s.duration_secs}s`,
        amount_lkr: -s.cost_lkr,
        timestamp: s.timestamp,
      })),
    [userSessions]
  );

  const openAuthModal = useCallback((mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    [auth]
  );

  const signUp = useCallback(
    async (name: string, email: string, phone: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      const profilePayload = {
        uid: cred.user.uid,
        name,
        email,
        phone,
        phone_number: phone,
        wallet_balance: 0,
        wallet_balance_lkr: 0,
        rfid_tag: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'Users', cred.user.uid), {
          ...profilePayload,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      } catch {
        await createCollectionDoc('Users', profilePayload, cred.user.uid);
      }
    },
    [auth, db]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
  }, [auth]);

  const resetPassword = useCallback(
    async (email: string) => {
      await sendPasswordResetEmail(auth, email);
    },
    [auth]
  );

  const refreshLiveData = useCallback(async () => {
    await fetchPublicCollectionsViaRest();
  }, [fetchPublicCollectionsViaRest]);

  const startCharging = useCallback(
    async (chargerId: string, limitType: CommandLimitType, limitValue: number) => {
      if (!authUser) {
        openAuthModal('signin');
        return;
      }
      const cmdPayload = {
        charger_id: chargerId,
        command: 'RemoteStartTransaction',
        status: 'PENDING',
        id_tag: user.rfid_tag || authUser.uid,
        user_uid: authUser.uid,
        connector_id: 1,
        limit_type: limitType,
        limit_value: limitValue,
        created_at: new Date().toISOString(),
      };
      try {
        await addDoc(collection(db, 'Commands'), {
          ...cmdPayload,
          created_at: serverTimestamp(),
        });
      } catch {
        try {
          await createCollectionDoc('Commands', cmdPayload);
          await fetchPublicCollectionsViaRest();
        } catch (err) {
          setFirebaseError(
            err instanceof Error ? err.message : 'Failed to dispatch RemoteStartTransaction.'
          );
        }
      }
    },
    [authUser, db, user.rfid_tag, openAuthModal, fetchPublicCollectionsViaRest]
  );

  const stopCharging = useCallback(
    async (chargerId: string) => {
      if (!authUser) {
        openAuthModal('signin');
        return;
      }
      const cmdPayload = {
        charger_id: chargerId,
        command: 'RemoteStopTransaction',
        status: 'PENDING',
        id_tag: user.rfid_tag || authUser.uid,
        user_uid: authUser.uid,
        connector_id: 1,
        created_at: new Date().toISOString(),
      };
      try {
        await addDoc(collection(db, 'Commands'), {
          ...cmdPayload,
          created_at: serverTimestamp(),
        });
      } catch {
        try {
          await createCollectionDoc('Commands', cmdPayload);
          await fetchPublicCollectionsViaRest();
        } catch (err) {
          setFirebaseError(
            err instanceof Error ? err.message : 'Failed to dispatch RemoteStopTransaction.'
          );
        }
      }
    },
    [authUser, db, user.rfid_tag, openAuthModal, fetchPublicCollectionsViaRest]
  );

  const createBooking = useCallback(
    async (
      chargerId: string,
      startTime: string,
      durationMins: number
    ): Promise<Booking | null> => {
      if (!authUser) {
        openAuthModal('signin');
        return null;
      }
      const ch = chargers.find((c) => c.charger_id === chargerId);
      const activeVeh = user.vehicles.find((v) => v.is_default) || user.vehicles[0];
      const payload = {
        charger_id: chargerId,
        charger_name: ch?.location_name ?? chargerId,
        user_uid: authUser.uid,
        vehicle_name: activeVeh ? `${activeVeh.make} ${activeVeh.model}` : 'EV',
        start_time: startTime,
        duration_mins: durationMins,
        deposit_lkr: 200,
        status: 'CONFIRMED',
        created_at: new Date().toISOString(),
      };
      try {
        const ref = await addDoc(collection(db, 'Bookings'), payload);
        return { id: ref.id, ...payload };
      } catch {
        const createdId = await createCollectionDoc('Bookings', payload);
        await fetchPublicCollectionsViaRest();
        return { id: createdId, ...payload };
      }
    },
    [authUser, chargers, db, user.vehicles, openAuthModal, fetchPublicCollectionsViaRest]
  );

  const registerOcppCharger = useCallback(
    async (
      payload: Omit<OcppHostApplication, 'id' | 'status' | 'created_at' | 'ocpp_protocol'>
    ): Promise<OcppHostApplication> => {
      const nowIso = new Date().toISOString();
      const hostDoc = {
        ...payload,
        ocpp_protocol: 'OCPP 1.6-J' as const,
        status: 'ONLINE' as const,
        created_at: nowIso,
      };
      const chargerPayload = {
        charger_id: payload.charger_id,
        serial_number: payload.charger_id,
        vendor: payload.vendor,
        model: payload.model,
        connector_id: 1,
        connector_type: payload.connector_type,
        max_power_kw: payload.max_power_kw,
        location_name: payload.location_name,
        address: payload.address,
        lat: payload.lat,
        lng: payload.lng,
        status: 'Available',
        charger_status: 'Available',
        connected: true,
        error_code: 'NoError',
        active_transaction_id: 0,
        active_user_uid: '',
        voltage_v: 231.0,
        current_a: 0,
        current_power_kw: 0,
        energy_delivered_kwh: 0,
        tariff_lkr: payload.tariff_lkr,
        operating_hours: payload.operating_hours,
        amenities: payload.amenities,
        is_partner: true,
        last_updated: nowIso,
      };

      try {
        const hostRef = await addDoc(collection(db, 'OcppHostApplications'), hostDoc);
        await setDoc(doc(db, 'Chargers', payload.charger_id), {
          ...chargerPayload,
          last_updated: serverTimestamp(),
        });
        return { id: hostRef.id, ...hostDoc };
      } catch {
        const hostId = await createCollectionDoc('OcppHostApplications', hostDoc);
        await createCollectionDoc('Chargers', chargerPayload, payload.charger_id);
        await fetchPublicCollectionsViaRest();
        return { id: hostId, ...hostDoc };
      }
    },
    [db, fetchPublicCollectionsViaRest]
  );

  const topUpWallet = useCallback(
    async (amountLkr: number) => {
      if (!authUser) {
        openAuthModal('signin');
        return;
      }
      const nextBalance = Number((user.wallet_balance_lkr + amountLkr).toFixed(2));
      try {
        await updateDoc(doc(db, 'Users', authUser.uid), {
          wallet_balance: nextBalance,
          wallet_balance_lkr: nextBalance,
          updated_at: serverTimestamp(),
        });
      } catch {
        try {
          await patchDocumentFields('Users', authUser.uid, {
            wallet_balance: nextBalance,
            wallet_balance_lkr: nextBalance,
            updated_at: new Date().toISOString(),
          });
          setRawUserDoc((prev) => ({ ...(prev || {}), wallet_balance_lkr: nextBalance }));
        } catch (err) {
          setFirebaseError(
            err instanceof Error ? err.message : 'Unable to update wallet balance in Firestore.'
          );
        }
      }
    },
    [authUser, db, user.wallet_balance_lkr, openAuthModal]
  );

  const setDefaultVehicle = useCallback(
    async (vehicleId: string) => {
      if (!authUser || userVehicles.length === 0) {
        setGuestVehicleId(vehicleId);
        return;
      }
      try {
        await Promise.all(
          userVehicles.map((v) =>
            updateDoc(doc(db, 'Users', authUser.uid, 'Vehicles', v.id), {
              is_primary: v.id === vehicleId,
            })
          )
        );
      } catch {
        setUserVehicles((prev) =>
          prev.map((v) => ({ ...v, is_default: v.id === vehicleId }))
        );
      }
    },
    [authUser, db, userVehicles]
  );

  const addVehicle = useCallback(
    async (vehicle: AddVehiclePayload) => {
      if (!authUser) {
        openAuthModal('signup');
        return;
      }
      const vehPayload = {
        user_uid: authUser.uid,
        make: vehicle.make,
        model: vehicle.model,
        nickname: vehicle.nickname || `${vehicle.make} ${vehicle.model}`,
        year: vehicle.year || new Date().getFullYear(),
        license_plate: vehicle.license_plate || '',
        connector_type: vehicle.connector,
        battery_capacity_kwh: vehicle.battery_kwh,
        max_ac_kw: vehicle.max_ac_kw,
        efficiency_kwh_per_100km: vehicle.efficiency_kwh_per_100km,
        is_primary: true,
        image_url: '',
        created_at: new Date().toISOString(),
      };
      try {
        await Promise.all(
          userVehicles
            .filter((v) => v.is_default)
            .map((v) =>
              updateDoc(doc(db, 'Users', authUser.uid, 'Vehicles', v.id), {
                is_primary: false,
              })
            )
        );
        await addDoc(collection(db, 'Users', authUser.uid, 'Vehicles'), {
          ...vehPayload,
          created_at: serverTimestamp(),
        });
      } catch {
        try {
          const newId = await createCollectionDoc(`Users/${authUser.uid}/Vehicles`, vehPayload);
          setUserVehicles((prev) => [
            ...prev.map((v) => ({ ...v, is_default: false })),
            mapVehicleDoc(newId, vehPayload),
          ]);
        } catch (err) {
          setFirebaseError(
            err instanceof Error ? err.message : 'Unable to save vehicle to Firestore.'
          );
        }
      }
    },
    [authUser, db, userVehicles, openAuthModal]
  );

  const deleteVehicle = useCallback(
    async (vehicleId: string) => {
      if (!authUser) return;
      try {
        await deleteDoc(doc(db, 'Users', authUser.uid, 'Vehicles', vehicleId));
      } catch (err) {
        setFirebaseError(
          err instanceof Error ? err.message : 'Unable to delete vehicle from Firestore.'
        );
      }
    },
    [authUser, db]
  );

  const addRfidCard = useCallback(
    async (uid: string, label: string) => {
      if (!authUser) {
        openAuthModal('signin');
        return;
      }
      const cleaned = uid.trim().toUpperCase();
      const cardPayload = {
        label,
        masked_number:
          cleaned.length >= 4 ? `${cleaned.slice(0, 2)}**-**${cleaned.slice(-2)}` : cleaned,
        physical_id_tag: cleaned,
        status: 'active',
        user_uid: authUser.uid,
        linked_date: new Date().toISOString(),
      };
      try {
        await Promise.all([
          updateDoc(doc(db, 'Users', authUser.uid), {
            rfid_tag: cleaned,
            updated_at: serverTimestamp(),
          }),
          addDoc(collection(db, 'RfidCards'), {
            ...cardPayload,
            linked_date: serverTimestamp(),
          }),
        ]);
      } catch {
        try {
          await createCollectionDoc('RfidCards', cardPayload);
          await fetchPublicCollectionsViaRest();
        } catch (err) {
          setFirebaseError(
            err instanceof Error ? err.message : 'Unable to link RFID card in Firestore.'
          );
        }
      }
    },
    [authUser, db, openAuthModal, fetchPublicCollectionsViaRest]
  );

  const toggleRfidCard = useCallback(
    async (uid: string) => {
      const target = rfidDocs.find((r) => r.uid === uid && r.user_uid === authUser?.uid);
      if (!target) return;
      await updateDoc(doc(db, 'RfidCards', target.id), {
        status: target.active ? 'disabled' : 'active',
      }).catch(() => {});
    },
    [db, rfidDocs, authUser]
  );

  return (
    <DataContext.Provider
      value={{
        loading,
        authReady,
        isAuthenticated: Boolean(authUser),
        authUser,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        signIn,
        signUp,
        logout,
        resetPassword,
        firebaseError,
        dismissFirebaseError: () => setFirebaseError(null),
        lastSyncedAt,
        nowMs,
        userLocation,
        gpsStatus,
        gpsError,
        requestGpsLocation,
        chargers,
        socketMirror,
        commands,
        bookings,
        hostApplications,
        user,
        sessions: userSessions,
        walletActivity,
        telemetryHistory,
        selectedChargerId,
        setSelectedChargerId,
        completedModal,
        dismissCompletedModal: () => setCompletedModal(null),
        refreshLiveData,
        startCharging,
        stopCharging,
        createBooking,
        registerOcppCharger,
        topUpWallet,
        setDefaultVehicle,
        addVehicle,
        deleteVehicle,
        addRfidCard,
        toggleRfidCard,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useOrelData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useOrelData must be used inside DataProvider');
  return ctx;
}
