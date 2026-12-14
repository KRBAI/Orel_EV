import React, { useState } from 'react';
import {
  Zap,
  MapPin,
  QrCode,
  Wallet,
  Car,
  ArrowRight,
  ShieldCheck,
  Gauge,
  BatteryCharging,
  ChevronDown,
  Server,
  LogIn,
  UserPlus,
  Building2,
  Home as HomeIcon,
  PlugZap,
  Sparkles,
  CheckCircle2,
  Smartphone,
  Clock,
  Info,
  HelpCircle,
  Navigation,
} from 'lucide-react';
import { motion } from 'motion/react';
import { AppPage } from '../types/orel';
import { useOrelData } from '../context/DataProvider';
import { StatusBadge } from '../components/StatusBadge';
import { PWAInstallButton } from '../components/PWAInstallButton';
import {
  formatLkr,
  getChargerHardwareImage,
  getEffectiveStatus,
  getGoogleMapsDirectionsUrl,
} from '../utils/telemetry';

interface HomePageProps {
  onNavigate: (page: AppPage) => void;
  onSelectChargerForCharge: (chargerId: string) => void;
}

const HARDWARE_TIERS = [
  {
    id: 'tonhe-7kw' as const,
    name: 'OREL 7 kW AC Reference Wallbox',
    shortName: '7 kW Wallbox',
    subtitle: 'Single-Phase · Native OCPP 1.6-J',
    image: '/src/assets/images/hw_wallbox_7kw_1796054447009.jpg',
    powerKw: 7.0,
    phase: 'Single-Phase 32A',
    connector: 'Type 2 AC · IP65',
    rangePerHr: '~43 km/hr',
    specs: ['Native OCPP 1.6-J WebSocket', 'Integrated MID Metering', 'Residential & Commercial Pilots'],
    targetChargerId: '4624895832769',
  },
  {
    id: 'esp32-retrofit' as const,
    name: 'OREL 7.2 kW Smart Retrofit',
    shortName: '7.2 kW ESP32-C3',
    subtitle: 'QC1070 → ESP32-C3 SuperMini',
    image: '/src/assets/images/hw_retrofit_esp32_1796054446828.jpg',
    powerKw: 7.2,
    phase: 'Single-Phase 32A',
    connector: 'Type 2 AC · Local RFID + App',
    rangePerHr: '~45 km/hr',
    specs: ['In-house ESP32-C3 Firmware (1.4.0-DIRECT)', 'Zero Vendor Cloud Lock-In', 'Direct Firestore + OCPP Control'],
    targetChargerId: '7724895832769',
  },
  {
    id: 'fastac-22kw' as const,
    name: 'OREL 22 kW 3-Phase Fast AC',
    shortName: '22 kW Fast AC',
    subtitle: 'FastAC-22k Commercial Hub',
    image: '/src/assets/images/hw_fastac_22kw_1796054448103.jpg',
    powerKw: 22.0,
    phase: 'Three-Phase 32A',
    connector: 'Type 2 AC · Dual Protection',
    rangePerHr: '~132 km/hr',
    specs: ['Up to 22.4 kW Continuous AC', 'Malls, Hotels & Corporate Parks', 'Dynamic Load Balancing Ready'],
    targetChargerId: '2225270478',
  },
  {
    id: 'smart-socket-13a' as const,
    name: 'OREL 13A Smart EV Socket',
    shortName: '13A Smart Socket (3 kW)',
    subtitle: 'ESP-12F + BL0937 for 2W & 3W',
    image: '/src/assets/images/hw_smart_socket_13a_1796054447190.jpg',
    powerKw: 3.0,
    phase: 'Single-Phase 13A',
    connector: 'Type-G 13A Socket (E-Tuk / E-Bike)',
    rangePerHr: '~48 km/hr (3W)',
    specs: ['4-Decimal Precision (0.0001 A)', 'Auto 13.5 A Over-Current Cutoff', '265 V Over-Voltage Protection'],
    targetChargerId: 'socket_1',
  },
];

interface CompatibleVehicleInfo {
  name: string;
  category: string;
  batteryKwh: number;
  maxAcKw: number;
  connector: string;
  image: string;
  note: string;
}

const COMPATIBLE_VEHICLES_BY_CHARGER: Record<
  (typeof HARDWARE_TIERS)[number]['id'],
  {
    headline: string;
    summary: string;
    vehicles: CompatibleVehicleInfo[];
  }
> = {
  'smart-socket-13a': {
    headline: 'Built for Sri Lanka’s E-Tuks, E-Motorbikes & 13A Portable EV Chargers',
    summary:
      'Delivers up to 3.0 kW (13 A) via Type-G outlet with BL0937 precision metering and automatic 13.5 A / 265 V protection.',
    vehicles: [
      {
        name: 'OREL Electric Tuk-Tuk (3W)',
        category: '3-Wheeler Commercial',
        batteryKwh: 7.5,
        maxAcKw: 3.0,
        connector: '13A Type-G Smart Socket',
        image: '/src/assets/images/ev_etuk_twowheeler_1796089296986.jpg',
        note: 'Full 20%→80% city shift top-up on standard 13A outlet',
      },
      {
        name: 'Yadea / TailG Electric Scooter',
        category: '2-Wheeler Commuter',
        batteryKwh: 3.2,
        maxAcKw: 1.5,
        connector: '13A Type-G Smart Socket',
        image: '/src/assets/images/ev_etuk_twowheeler_1796089296986.jpg',
        note: 'Micro-tariff billing down to 0.0001 kWh precision',
      },
      {
        name: 'Nissan Leaf (13A Portable Mode 2)',
        category: 'Passenger EV (Overnight)',
        batteryKwh: 40.0,
        maxAcKw: 2.8,
        connector: '13A Portable EVSE → Type 1',
        image: '/src/assets/images/ev_hatchback_leaf_1796089295812.jpg',
        note: 'Ideal for overnight driveway or office parking top-ups',
      },
    ],
  },
  'tonhe-7kw': {
    headline: 'Single-Phase Type 2 Wallbox for Popular Passenger Hatchbacks & SUVs',
    summary:
      'Delivers 7.0 kW (32 A single-phase) natively via OCPP 1.6-J — the sweet spot for Sri Lankan single-phase home and apartment supplies.',
    vehicles: [
      {
        name: 'BYD Dolphin Dynamic',
        category: 'Compact EV Hatchback',
        batteryKwh: 44.9,
        maxAcKw: 7.0,
        connector: 'Type 2 AC',
        image: '/src/assets/images/ev_hatchback_leaf_1796089295812.jpg',
        note: 'Charges at full 7.0 kW onboard limit',
      },
      {
        name: 'Nissan Leaf 40 kWh / ZE1',
        category: 'City EV Hatchback',
        batteryKwh: 40.0,
        maxAcKw: 6.6,
        connector: 'Type 2 / Type 1 Adapter',
        image: '/src/assets/images/ev_hatchback_leaf_1796089295812.jpg',
        note: 'Matches 6.6 kW Leaf onboard charger cleanly',
      },
      {
        name: 'BYD Atto 3 (Single-Phase Supply)',
        category: 'Electric SUV',
        batteryKwh: 60.4,
        maxAcKw: 7.0,
        connector: 'Type 2 AC',
        image: '/src/assets/images/ev_suv_atto3_1796089297106.jpg',
        note: 'Easy overnight driveway 20%→80% replenishment',
      },
    ],
  },
  'esp32-retrofit': {
    headline: 'Direct ESP32-C3 Smart Controller for Crossovers & Daily Fleet EVs',
    summary:
      '7.2 kW single-phase AC with local RFID tap, zero vendor cloud lock-in, and ultra-fast < 2s Firestore start/stop response.',
    vehicles: [
      {
        name: 'BYD Atto 3 Extended Range',
        category: 'Family Electric SUV',
        batteryKwh: 60.4,
        maxAcKw: 7.2,
        connector: 'Type 2 AC',
        image: '/src/assets/images/ev_suv_atto3_1796089297106.jpg',
        note: 'Popular Sri Lankan SUV with full Type 2 compatibility',
      },
      {
        name: 'MG ZS EV & MG4 Electric',
        category: 'SUV & Hatchback',
        batteryKwh: 51.1,
        maxAcKw: 7.2,
        connector: 'Type 2 AC',
        image: '/src/assets/images/ev_suv_atto3_1796089297106.jpg',
        note: 'Seamless OCPP & RFID card session authorization',
      },
      {
        name: 'Hyundai Kona / Kia Niro EV',
        category: 'Crossover EV',
        batteryKwh: 64.0,
        maxAcKw: 7.2,
        connector: 'Type 2 AC',
        image: '/src/assets/images/ev_hatchback_leaf_1796089295812.jpg',
        note: '400+ km range supported with scheduled smart charging',
      },
    ],
  },
  'fastac-22kw': {
    headline: '3-Phase 22 kW Commercial Fast AC for High-Capacity Flagship EVs',
    summary:
      '32 A Three-Phase power ideal for hotels, malls, and offices — cutting AC turnaround time up to 3× faster for 11–22 kW capable vehicles.',
    vehicles: [
      {
        name: 'Tesla Model 3 / Model Y / Roadster',
        category: 'Performance EV Sedan & SUV',
        batteryKwh: 80.3,
        maxAcKw: 22.0,
        connector: 'Type 2 AC (3-Phase)',
        image: '/src/assets/images/ev_sedan_fastac_1796089297597.jpg',
        note: 'Unlocks maximum 11–22 kW 3-phase AC speed',
      },
      {
        name: 'BYD Seal / Mercedes EQ / Porsche',
        category: 'Executive 3-Phase EV',
        batteryKwh: 82.5,
        maxAcKw: 11.0,
        connector: 'Type 2 AC (3-Phase)',
        image: '/src/assets/images/ev_sedan_fastac_1796089297597.jpg',
        note: 'Balanced 3-phase 11 kW charging at commercial hubs',
      },
      {
        name: 'BYD Atto 3 (3-Phase Onboard)',
        category: 'Electric SUV',
        batteryKwh: 60.4,
        maxAcKw: 11.0,
        connector: 'Type 2 AC',
        image: '/src/assets/images/ev_suv_atto3_1796089297106.jpg',
        note: 'Draws full 11 kW while dining or shopping',
      },
    ],
  },
};

const SOLUTIONS_TABS = [
  {
    id: 'home',
    label: 'Home & Driveway',
    icon: HomeIcon,
    image: '/src/assets/images/hero_ev_charging_1796054445684.jpg',
    eyebrow: 'Residential Smart Charging · 3.6 kW – 22 kW',
    title: 'Weather-Sealed Home Wallboxes Built for Sri Lankan Grids',
    desc: 'Charge overnight with off-peak CEB tariff scheduling, automatic surge & voltage protection, and instant RFID + mobile app control from your driveway.',
    bullets: [
      'IP65 weather-sealed enclosure built for tropical heat and monsoon rain',
      'Single-phase (7.2 kW) and three-phase (11–22 kW) options',
      'Live energy tracking and LKR session summaries synced to your cloud garage',
    ],
  },
  {
    id: 'commercial',
    label: 'Commercial & OCPP Cloud',
    icon: Building2,
    image: '/src/assets/images/srilanka_ev_hub_1796085240894.jpg',
    eyebrow: 'OREL Cloud OS · OCPP 1.6-J & OCPI Ready',
    title: 'Turn Hotels, Offices & Car Parks Into Revenue-Generating EV Hubs',
    desc: 'Manage multi-charger fleets with real-time WebSocket heartbeats, QR scan-to-charge onboarding, automated host payouts in LKR, and live telemetry.',
    bullets: [
      'Compatible with any OCPP 1.6-J wallbox, pedestal, or DC fast charger',
      'Instant printable QR stickers and automated LKR billing per kWh',
      'Real-time Firestore telemetry tracking current, voltage, and kWh',
    ],
  },
  {
    id: 'twowheel',
    label: '2W / 3W Smart Grid',
    icon: PlugZap,
    image: '/src/assets/images/hw_smart_socket_13a_1796054447190.jpg',
    eyebrow: 'BL0937 Precision Metering · 13A Type-G',
    title: 'Universal 13A Smart Sockets for E-Tuks & Electric Motorbikes',
    desc: 'Empower Sri Lanka’s 2-wheeler and 3-wheeler EV transition with low-cost 13A smart outlets featuring 0.0001 A metering accuracy and automatic safety cutoffs.',
    bullets: [
      'Remote relay start/stop via Firebase Commands queue in < 2 seconds',
      'Hardware auto-trip above 13.5 A or 265 V to protect battery chargers',
      'Micro-tariff billing down to 0.0001 kWh for fair 2W/3W top-ups',
    ],
  },
];

const DRIVER_FAQS = [
  {
    q: 'How do I start a charging session on an OREL EV station?',
    a: 'Drive to any station using Google Maps directions, open the Charge tab, scan the charger QR sticker or enter the printed Charger ID, choose your cost/energy/time limit, and slide to confirm — or simply tap your linked 13.56 MHz OREL RFID card on the unit.',
  },
  {
    q: 'Which EVs work with the 4 OREL EV charger types?',
    a: 'All Type 2 passenger EVs (BYD Atto 3, Dolphin, MG ZS EV, Tesla, Nissan Leaf with adapter) charge at 7 kW to 22 kW AC, while E-Tuks, electric motorbikes, and 13A portable Mode-2 EV leads plug directly into our 3 kW OREL 13A Smart Socket.',
  },
  {
    q: 'How is charging time calculated from my Current SoC %?',
    a: 'Charging time equals ((Target SoC − Current SoC) ÷ 100 × Battery kWh) ÷ Min(Charger Power kW, Vehicle Max Onboard AC kW). Our SoC estimator automatically accounts for your vehicle’s onboard AC limit.',
  },
  {
    q: 'What electrical protections are built into OREL Smart Sockets & Wallboxes?',
    a: 'Every 13A Smart Socket monitors live BL0937 telemetry and trips automatically if current exceeds 13.5 A or grid voltage spikes above 265 V. Wallboxes and OCPP 1.6-J units include earth-fault, over-current, and over-voltage protection.',
  },
];

function formatMinutesLabel(mins: number): string {
  if (mins <= 0) return '0 min';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onSelectChargerForCharge }) => {
  const {
    chargers,
    user,
    sessions,
    isAuthenticated,
    openAuthModal,
    setDefaultVehicle,
    userLocation,
    nowMs,
    loading,
  } = useOrelData();

  // SoC Charging Time Estimator state
  const [calcPowerKw, setCalcPowerKw] = useState<number>(22.0);
  const [calcVehId, setCalcVehId] = useState<string>(
    user.vehicles.find((v) => v.is_default)?.id || user.vehicles[0]?.id || ''
  );
  const [startSoc, setStartSoc] = useState<number>(20);
  const [targetSoc, setTargetSoc] = useState<number>(80);

  // 4-Charger Compatible Vehicles tab state
  const [activeCompatTierId, setActiveCompatTierId] =
    useState<(typeof HARDWARE_TIERS)[number]['id']>('fastac-22kw');

  // Solutions tab & FAQ accordion state
  const [activeSolutionId, setActiveSolutionId] = useState<string>('commercial');
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  const activeVehicle = user.vehicles.find((v) => v.is_default) || user.vehicles[0];
  const calcVehicle = user.vehicles.find((v) => v.id === calcVehId) || activeVehicle;

  const activeStationsCount = chargers.filter((c) => {
    const st = getEffectiveStatus(c, nowMs);
    return st === 'Available' || st === 'Charging';
  }).length;
  const totalKwCapacity = chargers.reduce((acc, c) => acc + c.max_power_kw, 0);
  const smartSocketCount = chargers.filter(
    (c) => c.charger_id.includes('socket') || c.model.includes('BL0937')
  ).length;
  const liveSessionsCount = chargers.filter((c) => c.status === 'Charging').length;

  // SoC-to-SoC charging math
  const safeTargetSoc = Math.max(startSoc + 5, targetSoc);
  const socDeltaPct = Math.max(0, safeTargetSoc - startSoc);
  const effectiveChargeKw = Math.min(calcPowerKw, calcVehicle?.max_ac_kw || calcPowerKw);
  const efficiency = calcVehicle?.efficiency_kwh_per_100km || 16.0;
  const batteryKwh = calcVehicle?.battery_kwh || 60.0;
  const energyNeededKwh = Number(((batteryKwh * socDeltaPct) / 100).toFixed(1));
  const estMins = Math.round((energyNeededKwh / Math.max(0.5, effectiveChargeKw)) * 60);
  const kmAdded = Math.round((energyNeededKwh / efficiency) * 100);
  const estCostLkr = Math.round(energyNeededKwh * 95);
  const petrolCostEquiv = Math.round((kmAdded / 11) * 340);
  const savingsLkr = Math.max(0, petrolCostEquiv - estCostLkr);

  const activeCompatTier =
    HARDWARE_TIERS.find((h) => h.id === activeCompatTierId) || HARDWARE_TIERS[2];
  const activeCompatGroup = COMPATIBLE_VEHICLES_BY_CHARGER[activeCompatTier.id];

  const activeSolution =
    SOLUTIONS_TABS.find((s) => s.id === activeSolutionId) || SOLUTIONS_TABS[1];

  return (
    <div className="pb-24 lg:pb-12">
      {/* 1. HIGH-IMPACT IMAGE HERO SECTION (OREL GROUP OFFICIAL THEME) */}
      <section className="relative overflow-hidden bg-[#111827] text-white">
        <img
          src="/src/assets/images/hero_ev_charging_1796054445684.jpg"
          alt="OREL EV smart wallbox charging an electric SUV in Sri Lanka"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117]/95 via-[#111827]/85 to-[#111827]/45 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117]/90 via-transparent to-[#0D1117]/35 pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-200 tracking-wide">
                <span className="w-7 h-0.5 bg-[#E4002B] inline-block" />
                <span>OREL Group · Empowering Humanity — Power, Data & E-Mobility</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.15] text-balance">
                Powering Sri Lanka’s Electric Future — Precision Charging, Zero Guesswork
              </h1>

              <p className="text-base sm:text-lg text-slate-200/95 max-w-2xl leading-relaxed font-normal">
                Explore live OREL EV stations across Sri Lanka, calculate exact SoC charging times,
                check compatible vehicles across all 4 OREL charger tiers, and plan route-aware EV
                trips engineered by OREL Corporation.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('explore')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white font-semibold text-sm shadow-lg shadow-red-950/30 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Find a Charger</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('trip-planner')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-white text-[#111827] hover:bg-slate-100 font-semibold text-sm shadow-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Zap className="w-4 h-4 text-[#E4002B]" />
                  <span>Plan EV Trip (SoC Check)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('connect-ocpp')}
                  className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Connect OCPP Charger</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Companion Driver Portal Card Synced with Firebase Auth & Garage */}
            <div className="lg:col-span-5">
              <div className="bg-white text-[#111827] rounded-3xl p-5 sm:p-6 shadow-2xl border border-slate-200/90">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#111827] text-white flex items-center justify-center font-semibold text-sm">
                      {isAuthenticated
                        ? user.name
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()
                        : 'EV'}
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">
                        {isAuthenticated ? 'Welcome Back' : 'OREL EV Driver Portal'}
                      </div>
                      <div className="text-base font-semibold text-[#111827]">
                        {isAuthenticated ? `Hello, ${user.name.split(' ')[0]}` : 'Sign In or Join'}
                      </div>
                    </div>
                  </div>

                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('account')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FEF2F2] border border-red-200 text-xs font-semibold text-[#E4002B] tabular-nums hover:bg-red-100/70 transition-colors cursor-pointer"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>{formatLkr(user.wallet_balance_lkr)}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openAuthModal('signin')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Sign In</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAuthModal('signup')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Sign Up</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Car className="w-4 h-4 text-[#E4002B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      aria-label="Active EV Vehicle"
                      value={activeVehicle?.id || ''}
                      onChange={(e) => setDefaultVehicle(e.target.value)}
                      className="w-full appearance-none pl-10 pr-8 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#E4002B] cursor-pointer"
                    >
                      {user.vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.make} {v.model} ({v.battery_kwh} kWh)
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="button"
                    onClick={() => (isAuthenticated ? onNavigate('account') : openAuthModal('signup'))}
                    className="px-3.5 py-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                  >
                    + Add EV
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('charge')}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white font-semibold text-sm shadow-md shadow-red-600/20 transition-all cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Scan & Charge EV Now</span>
                </button>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('charge')}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 hover:bg-[#FEF2F2] border border-slate-200 hover:border-red-200 text-[#111827] text-xs font-semibold transition-all cursor-pointer group"
                  >
                    <span className="w-8 h-8 rounded-lg bg-white group-hover:bg-[#E4002B] text-[#E4002B] group-hover:text-white border border-slate-200 group-hover:border-[#E4002B] flex items-center justify-center transition-colors shrink-0">
                      <QrCode className="w-4 h-4" />
                    </span>
                    <span>Charge</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('explore')}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 hover:bg-[#FEF2F2] border border-slate-200 hover:border-red-200 text-[#111827] text-xs font-semibold transition-all cursor-pointer group"
                  >
                    <span className="w-8 h-8 rounded-lg bg-white group-hover:bg-[#E4002B] text-[#E4002B] group-hover:text-white border border-slate-200 group-hover:border-[#E4002B] flex items-center justify-center transition-colors shrink-0">
                      <MapPin className="w-4 h-4" />
                    </span>
                    <span>Stations</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('account')}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 hover:bg-[#FEF2F2] border border-slate-200 hover:border-red-200 text-[#111827] text-xs font-semibold transition-all cursor-pointer group"
                  >
                    <span className="w-8 h-8 rounded-lg bg-white group-hover:bg-[#E4002B] text-[#E4002B] group-hover:text-white border border-slate-200 group-hover:border-[#E4002B] flex items-center justify-center transition-colors shrink-0">
                      <Wallet className="w-4 h-4" />
                    </span>
                    <span>EV Wallet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('trip-planner')}
                    className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 hover:bg-[#FEF2F2] border border-slate-200 hover:border-red-200 text-[#111827] text-xs font-semibold transition-all cursor-pointer group"
                  >
                    <span className="w-8 h-8 rounded-lg bg-white group-hover:bg-[#E4002B] text-[#E4002B] group-hover:text-white border border-slate-200 group-hover:border-[#E4002B] flex items-center justify-center transition-colors shrink-0">
                      <Car className="w-4 h-4" />
                    </span>
                    <span>Trip Planner</span>
                  </button>
                </div>

                {sessions[0] && (
                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-[#111827]">{sessions[0].location_name}</div>
                      <div className="text-slate-500">
                        {sessions[0].date_label} · {sessions[0].energy_kwh.toFixed(1)} kWh
                      </div>
                    </div>
                    <div className="font-semibold text-[#E4002B] tabular-nums">
                      {formatLkr(sessions[0].cost_lkr)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Live Firestore Network Pulse Bar */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm px-5 py-4">
              <div className="text-xs font-medium text-slate-300">Active Network Units</div>
              <div className="mt-1 text-2xl font-semibold text-white tabular-nums">
                {loading ? '...' : activeStationsCount}{' '}
                <span className="text-sm font-normal text-slate-300">/ {chargers.length} registered</span>
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm px-5 py-4">
              <div className="text-xs font-medium text-slate-300">Total Rated Capacity</div>
              <div className="mt-1 text-2xl font-semibold text-white tabular-nums">
                {totalKwCapacity.toFixed(1)} kW
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm px-5 py-4">
              <div className="text-xs font-medium text-slate-300">Connected Smart Sockets</div>
              <div className="mt-1 text-2xl font-semibold text-white tabular-nums">
                {smartSocketCount} <span className="text-sm font-normal text-slate-300">BL0937 13A</span>
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm px-5 py-4">
              <div className="text-xs font-medium text-slate-300">Live Charging Sessions</div>
              <div className="mt-1 text-2xl font-semibold text-emerald-400 tabular-nums">
                {liveSessionsCount} <span className="text-sm font-normal text-slate-300">active now</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. OREL GROUP ECOSYSTEM PILLARS + ONE-TAP PWA INSTALL BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-8 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-6 space-y-1.5">
            <div className="text-xs font-semibold text-[#E4002B]">01. Power Infrastructure</div>
            <h2 className="text-base font-semibold text-[#111827]">OREL Electric & EV Hardware</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Backed by OREL Corporation’s electrical engineering legacy — 7.2 kW to 22 kW AC wallboxes
              and precision 13A smart sockets engineered for Sri Lankan grids.
            </p>
          </div>
          <div className="p-6 space-y-1.5">
            <div className="text-xs font-semibold text-[#E4002B]">02. Data & Cloud OS</div>
            <h2 className="text-base font-semibold text-[#111827]">OREL IT & OCPP 1.6-J Cloud</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Real-time Firestore telemetry, automated OCPP 1.6-J host onboarding, RFID card
              authorization, and transparent LKR per-kWh billing.
            </p>
          </div>
          <div className="p-6 space-y-1.5">
            <div className="text-xs font-semibold text-[#E4002B]">03. Sustainable E-Mobility</div>
            <h2 className="text-base font-semibold text-[#111827]">Island-Wide 2W, 3W & EV Grid</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Empowering Humanity with cleaner transport across passenger EVs, E-Tuks, commercial
              car parks, hotels, and highway corridors.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#111827] text-white border border-slate-800 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-4">
            <img
              src="/pwa-192x192.png"
              alt="OREL EV App"
              className="w-14 h-14 rounded-2xl border border-white/20 bg-white p-1 shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF4D6D]">
                <Smartphone className="w-3.5 h-3.5" />
                <span>OREL EV Companion Web App</span>
              </div>
              <h2 className="text-lg font-semibold text-white">
                Install OREL EV Directly to Your Home Screen
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                One tap adds OREL EV as a standalone app with live GPS station discovery, QR
                charging unlock, and route SoC planning.
              </p>
            </div>
          </div>
          <PWAInstallButton variant="banner" />
        </div>
      </section>

      {/* 3. INTERACTIVE SoC-TO-SoC CHARGING TIME & COST ESTIMATOR */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-10">
        <div className="bg-gradient-to-br from-[#0D1117] via-[#111827] to-[#1F2937] text-white rounded-3xl border border-slate-800 p-6 sm:p-8 shadow-lg space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-white/10">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF4D6D]">
                <Clock className="w-3.5 h-3.5" />
                <span>Live SoC Charging Time Estimator</span>
              </div>
              <h2 className="mt-1 text-2xl font-semibold">
                Calculate Exact Charging Time from Current SoC % to Target SoC %
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Enter your battery’s current state of charge, pick your target %, and compare the 4 OREL
                charger tiers with real Sri Lankan LKR vs. petrol savings.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: '13A Socket (3 kW)', kw: 3.0 },
                { label: '7 kW Wallbox', kw: 7.0 },
                { label: '7.2 kW Retrofit', kw: 7.2 },
                { label: '22 kW Fast AC', kw: 22.0 },
              ].map((tier) => (
                <button
                  key={tier.label}
                  type="button"
                  onClick={() => setCalcPowerKw(tier.kw)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    calcPowerKw === tier.kw
                      ? 'bg-[#E4002B] text-white shadow-sm'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20 border border-white/15'
                  }`}
                >
                  {tier.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div>
                <label htmlFor="calc-vehicle" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Select EV or 2W/3W Profile
                </label>
                <select
                  id="calc-vehicle"
                  value={calcVehicle?.id || ''}
                  onChange={(e) => setCalcVehId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm font-semibold text-white cursor-pointer [&>option]:text-[#111827]"
                >
                  {user.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.make} {v.model} · {v.battery_kwh} kWh (Max {v.max_ac_kw} kW AC)
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-300">
                  Effective charging power capped at vehicle’s onboard limit:{' '}
                  <strong className="text-emerald-400">{effectiveChargeKw.toFixed(1)} kW</strong>
                </p>
              </div>

              {/* Start SoC % & Target SoC % inputs + sliders */}
              <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold mb-1">
                      <span className="text-slate-300">Current SoC</span>
                      <span className="text-white tabular-nums">{startSoc}%</span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      value={startSoc}
                      onChange={(e) => {
                        const val = Math.min(95, Math.max(0, Number(e.target.value) || 0));
                        setStartSoc(val);
                        if (targetSoc <= val) setTargetSoc(Math.min(100, val + 10));
                      }}
                      className="w-full mb-2 px-3 py-1.5 rounded-lg bg-[#0D1117] border border-white/20 text-sm font-semibold text-white tabular-nums"
                    />
                    <input
                      type="range"
                      min={0}
                      max={95}
                      value={startSoc}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setStartSoc(val);
                        if (targetSoc <= val) setTargetSoc(Math.min(100, val + 10));
                      }}
                      className="w-full accent-[#E4002B]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold mb-1">
                      <span className="text-slate-300">Target SoC</span>
                      <span className="text-emerald-400 tabular-nums">{safeTargetSoc}%</span>
                    </div>
                    <input
                      type="number"
                      min={Math.min(100, startSoc + 5)}
                      max={100}
                      value={safeTargetSoc}
                      onChange={(e) =>
                        setTargetSoc(Math.min(100, Math.max(startSoc + 5, Number(e.target.value) || 80)))
                      }
                      className="w-full mb-2 px-3 py-1.5 rounded-lg bg-[#0D1117] border border-emerald-400/30 text-sm font-semibold text-emerald-300 tabular-nums"
                    />
                    <input
                      type="range"
                      min={Math.min(100, startSoc + 5)}
                      max={100}
                      value={safeTargetSoc}
                      onChange={(e) => setTargetSoc(Number(e.target.value))}
                      className="w-full accent-[#10B981]"
                    />
                  </div>
                </div>

                {/* Animated Dual-Segment Battery SoC Bar */}
                <div className="space-y-1.5">
                  <div className="h-3.5 w-full rounded-full bg-[#0D1117] overflow-hidden flex border border-white/15">
                    <div
                      style={{ width: `${startSoc}%` }}
                      className="h-full bg-[#E4002B] transition-all duration-300"
                    />
                    <div
                      style={{ width: `${socDeltaPct}%` }}
                      className="h-full bg-gradient-to-r from-[#34D399] to-[#10B981] transition-all duration-300"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span>
                      Charging +{socDeltaPct}% ({energyNeededKwh} kWh added)
                    </span>
                    <div className="flex gap-1.5">
                      {[
                        { label: '10→80%', s: 10, t: 80 },
                        { label: '20→80%', s: 20, t: 80 },
                        { label: '20→100%', s: 20, t: 100 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setStartSoc(p.s);
                            setTargetSoc(p.t);
                          }}
                          className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="rounded-2xl bg-white text-[#111827] p-4 shadow-md">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Clock className="w-4 h-4 text-[#E4002B]" />
                  <span>Est. Charge Time</span>
                </div>
                <div className="mt-2 text-2xl font-semibold text-[#E4002B] tabular-nums">
                  {formatMinutesLabel(estMins)}
                </div>
                <div className="mt-1 text-[11px] font-medium text-slate-500">
                  {startSoc}% → {safeTargetSoc}%
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <BatteryCharging className="w-4 h-4 text-emerald-400" />
                  <span>Energy Added</span>
                </div>
                <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
                  +{energyNeededKwh} kWh
                </div>
                <div className="mt-1 text-[11px] text-slate-300">
                  @ {effectiveChargeKw.toFixed(1)} kW AC
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 border border-white/15 p-4 backdrop-blur-sm">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Gauge className="w-4 h-4 text-[#FF4D6D]" />
                  <span>Range Added</span>
                </div>
                <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
                  +{kmAdded} km
                </div>
                <div className="mt-1 text-[11px] text-slate-300">
                  Est. Cost: {formatLkr(estCostLkr)}
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#059669] to-[#10B981] p-4 text-white shadow-md">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-50">
                  <Zap className="w-4 h-4" />
                  <span>vs. Petrol</span>
                </div>
                <div className="mt-2 text-xl font-semibold tabular-nums">
                  Save {formatLkr(savingsLkr)}
                </div>
                <div className="mt-1 text-[11px] text-emerald-50">
                  Petrol equiv: {formatLkr(petrolCostEquiv)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. COMPATIBLE SRI LANKAN VEHICLES FOR ALL 4 CHARGER TYPES (WITH VEHICLE IMAGES) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-50 px-6 py-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4002B]">
                <Car className="w-4 h-4" />
                <span>Vehicle Compatibility Matrix</span>
              </div>
              <h2 className="mt-1 text-2xl font-semibold text-[#111827]">
                Compatible Vehicles for Our 4 OREL EV Charger Types
              </h2>
              <p className="text-sm text-slate-600">
                Select any charger class to inspect compatible EV cars, SUVs, E-Tuks, and motorbikes in
                Sri Lanka.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {HARDWARE_TIERS.map((tier) => {
                const active = tier.id === activeCompatTierId;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setActiveCompatTierId(tier.id)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#E4002B] text-white shadow-xs'
                        : 'bg-white text-[#111827] border border-slate-200 hover:border-red-300 hover:text-[#E4002B]'
                    }`}
                  >
                    {tier.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="rounded-2xl bg-[#111827] text-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={activeCompatTier.image}
                  alt={activeCompatTier.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border border-white/20 shrink-0"
                />
                <div>
                  <div className="text-xs font-semibold text-[#FF4D6D]">
                    {activeCompatTier.name} · {activeCompatTier.powerKw} kW ({activeCompatTier.phase})
                  </div>
                  <h3 className="text-lg font-semibold">{activeCompatGroup.headline}</h3>
                  <p className="text-xs text-slate-300 mt-0.5">{activeCompatGroup.summary}</p>
                </div>
              </div>
              {(() => {
                const targetUnit =
                  chargers.find((c) => c.charger_id === activeCompatTier.targetChargerId) ||
                  chargers[0];
                return targetUnit ? (
                  <a
                    href={getGoogleMapsDirectionsUrl(targetUnit.lat, targetUnit.lng, userLocation)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Get Directions</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('explore')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Find Station</span>
                  </button>
                );
              })()}
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {activeCompatGroup.vehicles.map((veh) => {
                const effKw = Math.min(activeCompatTier.powerKw, veh.maxAcKw);
                const mins20to80 = Math.round(((veh.batteryKwh * 0.6) / Math.max(0.5, effKw)) * 60);
                return (
                  <div
                    key={veh.name}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 relative">
                        <img
                          src={veh.image}
                          alt={veh.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#111827]/85 text-white text-[10px] font-semibold">
                          {veh.category}
                        </span>
                      </div>
                      <div className="p-4 space-y-2">
                        <h4 className="text-base font-semibold text-[#111827]">{veh.name}</h4>
                        <div className="text-xs font-semibold text-[#E4002B]">{veh.connector}</div>
                        <p className="text-xs text-slate-600">{veh.note}</p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-[10px] text-slate-500">Battery</div>
                        <div className="font-semibold text-[#111827] tabular-nums">
                          {veh.batteryKwh} kWh
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Charge Rate</div>
                        <div className="font-semibold text-[#E4002B] tabular-nums">
                          {effKw.toFixed(1)} kW
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">20% → 80%</div>
                        <div className="font-semibold text-[#059669] tabular-nums">
                          {formatMinutesLabel(mins20to80)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 5. SOLUTIONS SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="bg-[#111827] text-white px-6 pt-6 pb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold">Charging Solutions Built for Sri Lanka</h2>
              <p className="text-sm text-slate-300">
                From residential wallboxes to commercial OCPP 1.6-J forecourts and 13A E-Tuk micro-grids.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SOLUTIONS_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeSolutionId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSolutionId(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#E4002B] text-white shadow-xs'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 relative min-h-[280px] bg-slate-900">
              <img
                src={activeSolution.image}
                alt={activeSolution.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-4 bg-white">
              <div className="text-xs font-semibold text-[#E4002B]">
                {activeSolution.eyebrow}
              </div>
              <h3 className="text-2xl font-semibold text-[#111827] leading-snug">
                {activeSolution.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{activeSolution.desc}</p>
              <ul className="space-y-2 pt-1">
                {activeSolution.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#111827]">
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('explore')}
                  className="px-5 py-2.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Explore Live Stations
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('connect-ocpp')}
                  className="px-5 py-2.5 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Partner With OREL EV
                </button>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-[#111827]">Supported Connectors & Standards:</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 font-medium">
              {['Type 2 AC', 'CCS2 Fast DC', 'Type 1', 'CHAdeMO', 'GB/T', '13A Smart Socket', 'OCPP 1.6-J'].map(
                (std, idx) => (
                  <React.Fragment key={std}>
                    {idx > 0 && <span className="text-slate-300" aria-hidden="true">·</span>}
                    <span className="text-[#111827]">{std}</span>
                  </React.Fragment>
                )
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. PHOTOREALISTIC HARDWARE LINEUP (4 PRODUCT TIERS) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-semibold text-[#111827]">
              OREL EV Smart Hardware Lineup (4 Charger Types)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Live status synced directly with the island-wide OREL EV hardware network.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('connect-ocpp')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E4002B] hover:underline cursor-pointer"
          >
            <Server className="w-4 h-4" />
            <span>Onboard Your OCPP 1.6-J Charger</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {HARDWARE_TIERS.map((hw, idx) => {
            const liveUnit = chargers.find((c) => c.charger_id === hw.targetChargerId);
            const liveStatus = liveUnit ? getEffectiveStatus(liveUnit, nowMs) : 'Offline';

            return (
              <motion.div
                key={hw.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:shadow-lg transition-shadow group"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-900">
                    <img
                      src={hw.image}
                      alt={hw.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E4002B]">{hw.rangePerHr}</span>
                      <StatusBadge status={liveStatus} compact />
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-[#111827] leading-snug">
                      {hw.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">{hw.subtitle}</p>
                    <div className="mt-2 text-xs font-medium text-slate-700">
                      {hw.phase} · {hw.connector}
                    </div>
                    <ul className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                      {hw.specs.map((sp) => (
                        <li key={sp} className="flex items-start gap-1.5">
                          <span className="text-[#E4002B] font-bold">•</span>
                          <span>{sp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  {liveUnit ? (
                    <a
                      href={getGoogleMapsDirectionsUrl(liveUnit.lat, liveUnit.lng, userLocation)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Get Directions (Google Maps)</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('explore')}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Find Nearest Hub</span>
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 7. SRI LANKA EV DRIVER INFORMATION & CHARGING GUIDE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
        <div className="rounded-3xl bg-gradient-to-br from-[#0D1117] via-[#111827] to-[#1F2937] text-white p-6 sm:p-8 shadow-lg border border-slate-800 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF4D6D]">
                <Info className="w-4 h-4" />
                <span>OREL EV Knowledge & Tariff Guide</span>
              </div>
              <h2 className="mt-1 text-2xl font-semibold">
                Everything EV Drivers Need to Know Before Plugging In
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              Browse All Live Stations →
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
              <div className="text-xs font-semibold text-emerald-400">Tariff & Savings</div>
              <h3 className="text-base font-semibold">Public AC Rate: ~LKR 95 / kWh</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Charging a BYD Atto 3 or Dolphin on OREL EV saves roughly 60–70% per kilometer compared
                to 92-octane petrol vehicles across Colombo, Kandy, and Southern Expressway routes.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
              <div className="text-xs font-semibold text-[#FF4D6D]">Plug & Authentication</div>
              <h3 className="text-base font-semibold">QR Scan, Charger ID or RFID Card</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Navigate to any station via Google Maps, scan the QR sticker or enter the Charger ID
                on the Charge tab, or tap your linked 13.56 MHz MIFARE card.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
              <div className="text-xs font-semibold text-slate-200">Safety & Telemetry</div>
              <h3 className="text-base font-semibold">Grid-Safe Protection Built In</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Every unit reports live voltage, current, and energy to OREL Cloud with automatic
                over-current (13.5 A on 13A sockets) and over-voltage (265 V) protection.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3 pt-2">
            {DRIVER_FAQS.map((item, i) => {
              const open = openFaqIdx === i;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-[#0D1117]/80 border border-white/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? -1 : i)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-semibold text-white cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-[#FF4D6D] shrink-0" />
                      <span>{item.q}</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="px-4 pb-4 text-xs text-slate-300 leading-relaxed border-t border-white/10 pt-2.5">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. LIVE NETWORK UNITS PREVIEW STRIP */}
      {chargers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-[#111827]">Live Network Units</h2>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="text-xs font-semibold text-[#E4002B] hover:underline cursor-pointer"
            >
              View Live Map →
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {chargers.slice(0, 4).map((ch) => {
              const effStatus = getEffectiveStatus(ch, nowMs);
              return (
                <div
                  key={ch.charger_id}
                  onClick={() => {
                    onSelectChargerForCharge(ch.charger_id);
                    onNavigate('explore');
                  }}
                  className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3.5 hover:border-[#E4002B] hover:shadow-md transition-all cursor-pointer"
                >
                  <img
                    src={getChargerHardwareImage(ch)}
                    alt={ch.location_name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-[#111827] truncate">
                        {ch.location_name}
                      </div>
                      <StatusBadge status={effStatus} compact />
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600 truncate">
                      {ch.address} · {ch.max_power_kw} kW
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
