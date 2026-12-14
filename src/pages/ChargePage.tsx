import React, { useEffect, useMemo, useState } from 'react';
import {
  QrCode,
  Keyboard,
  ShieldCheck,
  AlertTriangle,
  Square,
  Car,
  Wallet,
  Radio,
  Navigation,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { CommandLimitType } from '../types/orel';
import { useOrelData } from '../context/DataProvider';
import { RadialPowerGauge } from '../components/RadialPowerGauge';
import { SlideToConfirm } from '../components/SlideToConfirm';
import { StatusBadge } from '../components/StatusBadge';
import { QrScannerModal, extractChargerIdFromQr } from '../components/QrScannerModal';
import {
  formatCurrentAmps,
  formatHeartbeatAge,
  formatLkr,
  formatPowerSmart,
  getChargerHardwareImage,
  getEffectiveStatus,
  getGoogleMapsDirectionsUrl,
  getHeartbeatAgeSeconds,
} from '../utils/telemetry';

function getChargerIdFromUrl(): string | null {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const qId = searchParams.get('charger_id');
    if (qId?.trim()) return qId.trim();

    const hash = window.location.hash;
    const hashQueryIdx = hash.indexOf('?');
    if (hashQueryIdx !== -1) {
      const hashParams = new URLSearchParams(hash.slice(hashQueryIdx + 1));
      const hId = hashParams.get('charger_id');
      if (hId?.trim()) return hId.trim();
    }
  } catch {
    // Ignore malformed query string
  }
  return null;
}

export const ChargePage: React.FC = () => {
  const {
    chargers,
    commands,
    user,
    isAuthenticated,
    openAuthModal,
    setSelectedChargerId,
    telemetryHistory,
    startCharging,
    stopCharging,
    userLocation,
    nowMs,
  } = useOrelData();

  // Charger control stays locked until user scans a QR code or manually enters a valid Charger ID
  const [unlockedChargerId, setUnlockedChargerId] = useState<string | null>(() =>
    getChargerIdFromUrl()
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualId, setManualId] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [limitType, setLimitType] = useState<CommandLimitType>('cost');
  const [costAmount, setCostAmount] = useState<number>(2000);
  const [energyLimit, setEnergyLimit] = useState<number>(15);
  const [durationLimit, setDurationLimit] = useState<number>(60);
  const [chartWindow, setChartWindow] = useState<'5m' | '15m' | 'full'>('5m');
  const [sendingCmd, setSendingCmd] = useState(false);

  const unlockedCharger = useMemo(() => {
    if (!unlockedChargerId) return null;
    return (
      chargers.find((c) => c.charger_id.toLowerCase() === unlockedChargerId.toLowerCase()) || null
    );
  }, [chargers, unlockedChargerId]);

  useEffect(() => {
    if (unlockedCharger) {
      setSelectedChargerId(unlockedCharger.charger_id);
    }
  }, [unlockedCharger, setSelectedChargerId]);

  const attemptUnlockById = (rawInput: string) => {
    const cleaned = extractChargerIdFromQr(rawInput);
    if (!cleaned) {
      setUnlockError('Please scan a valid OREL EV QR sticker or enter a Charger ID.');
      return;
    }

    const match = chargers.find(
      (c) =>
        c.charger_id.toLowerCase() === cleaned.toLowerCase() ||
        c.serial_number.toLowerCase() === cleaned.toLowerCase()
    );

    if (!match) {
      setUnlockError(
        `No active OREL EV station found for ID "${cleaned}". Check the sticker on the charger and try again.`
      );
      return;
    }

    setUnlockError(null);
    setUnlockedChargerId(match.charger_id);
    setSelectedChargerId(match.charger_id);
    setShowManualEntry(false);
    setManualId('');
  };

  const handleManualConnect = (e: React.FormEvent) => {
    e.preventDefault();
    attemptUnlockById(manualId);
  };

  const handleDisconnect = () => {
    setUnlockedChargerId(null);
    setUnlockError(null);
    setManualId('');
  };

  const effectiveStatus = unlockedCharger ? getEffectiveStatus(unlockedCharger, nowMs) : 'Offline';
  const isSocket =
    unlockedCharger?.charger_id === 'socket_1' ||
    unlockedCharger?.model.includes('BL0937') ||
    false;

  const activeVehicle = user.vehicles.find((v) => v.is_default) || user.vehicles[0];
  const isCharging = effectiveStatus === 'Charging';

  const effectiveRateKw = Math.min(
    unlockedCharger?.max_power_kw || 7.2,
    activeVehicle?.max_ac_kw || 22.0
  );
  const tariff = unlockedCharger?.tariff_lkr || 95;

  const setupPreview = useMemo(() => {
    if (limitType === 'cost') {
      const kwh = costAmount / tariff;
      const mins = Math.round((kwh / Math.max(0.5, effectiveRateKw)) * 60);
      return {
        primaryLabel: 'Max Cost',
        primaryVal: formatLkr(costAmount),
        duration: `~ ${mins} mins @ ${effectiveRateKw.toFixed(0)} kW`,
        energy: `~ ${kwh.toFixed(1)} kWh`,
        limitValue: costAmount,
      };
    }
    if (limitType === 'energy') {
      const mins = Math.round((energyLimit / Math.max(0.5, effectiveRateKw)) * 60);
      return {
        primaryLabel: 'Target Energy',
        primaryVal: `${energyLimit} kWh`,
        duration: `~ ${mins} mins @ ${effectiveRateKw.toFixed(0)} kW`,
        energy: formatLkr(energyLimit * tariff),
        limitValue: energyLimit,
      };
    }
    if (limitType === 'duration') {
      const kwh = (effectiveRateKw * durationLimit) / 60;
      return {
        primaryLabel: 'Duration',
        primaryVal: `${durationLimit} mins`,
        duration: `~ ${kwh.toFixed(1)} kWh`,
        energy: formatLkr(kwh * tariff),
        limitValue: durationLimit,
      };
    }
    const fullKwh = (activeVehicle?.battery_kwh || 60) * 0.8;
    const mins = Math.round((fullKwh / Math.max(0.5, effectiveRateKw)) * 60);
    return {
      primaryLabel: 'Target',
      primaryVal: 'Full Charge',
      duration: `~ ${mins} mins`,
      energy: `~ ${fullKwh.toFixed(1)} kWh`,
      limitValue: 100,
    };
  }, [limitType, costAmount, energyLimit, durationLimit, tariff, effectiveRateKw, activeVehicle]);

  const handleStart = async () => {
    if (!unlockedCharger) return;
    setSendingCmd(true);
    await startCharging(unlockedCharger.charger_id, limitType, setupPreview.limitValue);
    setSendingCmd(false);
  };

  const handleStop = async () => {
    if (!unlockedCharger) return;
    setSendingCmd(true);
    await stopCharging(unlockedCharger.charger_id);
    setSendingCmd(false);
  };

  const chartData = useMemo(() => {
    const raw = telemetryHistory[unlockedCharger?.charger_id || ''] || [];
    if (raw.length === 0) {
      return [{ time: 'Live', power_kw: unlockedCharger?.current_power_kw || 0 }];
    }
    if (chartWindow === '5m') return raw.slice(-20);
    if (chartWindow === '15m') return raw.slice(-45);
    return raw;
  }, [telemetryHistory, unlockedCharger, chartWindow]);

  const latestCommand = commands.find((c) => c.charger_id === unlockedCharger?.charger_id);
  const currentFee = Math.round((unlockedCharger?.energy_delivered_kwh || 0) * tariff);
  const smartPower = formatPowerSmart(unlockedCharger?.current_power_kw || 0, isSocket);

  const gaugePct = useMemo(() => {
    if (!unlockedCharger) return 0;
    if (!isCharging) {
      return unlockedCharger.max_power_kw > 0
        ? Math.round((unlockedCharger.current_power_kw / unlockedCharger.max_power_kw) * 100)
        : 0;
    }
    return Math.min(
      99,
      Math.max(12, Math.round((unlockedCharger.current_power_kw / unlockedCharger.max_power_kw) * 100))
    );
  }, [unlockedCharger, isCharging]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* Locked State: Scan QR Code or Enter Charger ID Manually */}
      {!unlockedCharger ? (
        <div className="max-w-xl mx-auto py-4 sm:py-8">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-10 text-center space-y-6">
            <div className="mx-auto w-24 h-24 rounded-full bg-[#FEF2F2] border border-red-100 flex items-center justify-center">
              <QrCode className="w-11 h-11 text-[#E4002B]" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E4002B]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                <span>On-Site Charger Verification</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#111827]">Scan QR Code</h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                Scan the QR code on any compatible OREL EV charger across Sri Lanka, or enter the
                printed Charger ID to unlock remote start/stop and live charging telemetry.
              </p>
            </div>

            {unlockError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-semibold text-rose-700 text-left flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{unlockError}</span>
              </div>
            )}

            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setUnlockError(null);
                  setScannerOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2.5 py-4 px-5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white font-semibold text-sm shadow-md shadow-red-600/20 transition-colors cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Open QR Scanner</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUnlockError(null);
                  setShowManualEntry((v) => !v);
                }}
                className="w-full inline-flex items-center justify-center gap-2.5 py-4 px-5 rounded-full border-2 border-[#E4002B] bg-white hover:bg-[#FEF2F2] text-[#E4002B] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Keyboard className="w-4 h-4" />
                <span>Enter Charger ID Manually</span>
              </button>
            </div>

            {showManualEntry && (
              <form
                onSubmit={handleManualConnect}
                className="pt-2 text-left space-y-2.5 border-t border-slate-100"
              >
                <label className="block text-xs font-bold text-[#111827]">
                  Charger ID (Printed below the station QR sticker)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualId}
                    onChange={(e) => setManualId(e.target.value)}
                    placeholder="Enter Charger ID (e.g. from station label)"
                    autoFocus
                    className="flex-1 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-[#111827] text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#E4002B]/30 focus:border-[#E4002B]"
                  />
                  <button
                    type="submit"
                    className="px-5 py-3 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold cursor-pointer"
                  >
                    Connect
                  </button>
                </div>
              </form>
            )}

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 text-left">
              Need to drive to a charging station first? Open the{' '}
              <strong className="text-[#111827]">Explore</strong> map to locate nearby hubs and get
              turn-by-turn Google Maps directions.
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Unlocked Banner for Verified QR / ID Charger Only */}
          <div className="relative rounded-3xl overflow-hidden bg-[#0D1117] text-white shadow-lg p-5 sm:p-6">
            <img
              src="/src/assets/images/hero_ev_charging_1796054445684.jpg"
              alt="OREL EV Live Charging Control"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117]/95 via-[#111827]/90 to-[#111827]/75" />
            <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#FF4D6D]">
                  OREL EV Verified Session · ID {unlockedCharger.charger_id}
                </div>
                <h1 className="mt-1 text-xl sm:text-2xl font-bold">
                  {unlockedCharger.location_name}
                </h1>
                <p className="text-xs text-slate-300 mt-0.5">
                  {unlockedCharger.address} · {unlockedCharger.connector_type} (
                  {unlockedCharger.max_power_kw.toFixed(1)} kW)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={getGoogleMapsDirectionsUrl(
                    unlockedCharger.lat,
                    unlockedCharger.lng,
                    userLocation
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Google Maps Directions</span>
                </a>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-[#111827] hover:bg-slate-100 text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#E4002B]" />
                  <span>Scan Another Charger</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Charging Setup Panel */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#111827]">Charging Setup</h2>
                <QrCode className="w-5 h-5 text-[#E4002B]" />
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={getChargerHardwareImage(unlockedCharger)}
                      alt={unlockedCharger.location_name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                    />
                    <div>
                      <div className="text-sm font-bold text-[#111827]">
                        {unlockedCharger.location_name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono-tabular">
                        Charger ID: {unlockedCharger.charger_id}
                      </div>
                      <div className="text-xs font-semibold text-[#E4002B] mt-0.5">
                        Connector #{unlockedCharger.connector_id} · {unlockedCharger.connector_type} (
                        {unlockedCharger.max_power_kw.toFixed(1)} kW)
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-500">Tariff</span>
                    <div className="font-bold text-[#111827] text-sm">
                      LKR {unlockedCharger.tariff_lkr} / kWh
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Charger Status</span>
                    <div className="mt-0.5">
                      <StatusBadge status={effectiveStatus} compact />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100">
                <div className="p-3.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <Car className="w-4 h-4 text-[#E4002B]" />
                    <div>
                      <div className="font-bold text-[#111827]">
                        {activeVehicle?.make} {activeVehicle?.model}
                      </div>
                      <div className="text-slate-500">Battery: {activeVehicle?.battery_kwh} kWh</div>
                    </div>
                  </div>
                  <span className="text-[#E4002B] font-bold">Active</span>
                </div>
                <div className="p-3.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <Wallet className="w-4 h-4 text-[#E4002B]" />
                    <div>
                      <div className="font-bold text-[#111827]">Orel EV Wallet</div>
                      <div className="text-slate-500 tabular-nums">
                        {isAuthenticated
                          ? `Balance: ${formatLkr(user.wallet_balance_lkr)}`
                          : 'Sign in to use wallet & remote start'}
                      </div>
                    </div>
                  </div>
                  {!isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => openAuthModal('signin')}
                      className="px-3.5 py-1.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white font-semibold cursor-pointer"
                    >
                      Sign In
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-sm font-bold text-[#111827]">Select Charging Limit</div>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'full', label: 'Full' },
                      { id: 'duration', label: 'Duration' },
                      { id: 'energy', label: 'Energy' },
                      { id: 'cost', label: 'By Cost' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isCharging}
                      onClick={() => setLimitType(opt.id)}
                      className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                        limitType === opt.id
                          ? 'bg-[#E4002B] border-[#E4002B] text-white'
                          : 'bg-white border-slate-200 text-[#111827] hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {limitType === 'cost' && (
                  <div className="flex flex-wrap gap-2">
                    {[500, 1000, 2000, 3500, 5000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={isCharging}
                        onClick={() => setCostAmount(amt)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums cursor-pointer disabled:opacity-50 ${
                          costAmount === amt
                            ? 'bg-[#E4002B] border-[#E4002B] text-white'
                            : 'bg-white border-slate-200 text-[#111827]'
                        }`}
                      >
                        LKR {amt}
                      </button>
                    ))}
                  </div>
                )}

                {limitType === 'energy' && (
                  <div className="flex flex-wrap gap-2">
                    {[5, 10, 15, 25, 40].map((kwh) => (
                      <button
                        key={kwh}
                        type="button"
                        disabled={isCharging}
                        onClick={() => setEnergyLimit(kwh)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums cursor-pointer ${
                          energyLimit === kwh
                            ? 'bg-[#E4002B] border-[#E4002B] text-white'
                            : 'bg-white border-slate-200 text-[#111827]'
                        }`}
                      >
                        {kwh} kWh
                      </button>
                    ))}
                  </div>
                )}

                {limitType === 'duration' && (
                  <div className="flex flex-wrap gap-2">
                    {[15, 30, 60, 90, 120].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        disabled={isCharging}
                        onClick={() => setDurationLimit(mins)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums cursor-pointer ${
                          durationLimit === mins
                            ? 'bg-[#E4002B] border-[#E4002B] text-white'
                            : 'bg-white border-slate-200 text-[#111827]'
                        }`}
                      >
                        {mins} mins
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#FEF2F2] border border-red-100 p-4 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[11px] text-slate-600">{setupPreview.primaryLabel}</div>
                  <div className="mt-1 text-sm font-bold text-[#E4002B] tabular-nums">
                    {setupPreview.primaryVal}
                  </div>
                </div>
                <div className="border-x border-red-200/70 px-1">
                  <div className="text-[11px] text-slate-600">Est. Duration</div>
                  <div className="mt-1 text-xs font-bold text-[#111827] tabular-nums">
                    {setupPreview.duration}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-600">Est. Energy</div>
                  <div className="mt-1 text-sm font-bold text-[#E4002B] tabular-nums">
                    {setupPreview.energy}
                  </div>
                </div>
              </div>

              {isCharging ? (
                <button
                  type="button"
                  disabled={sendingCmd}
                  onClick={handleStop}
                  className="w-full inline-flex items-center justify-center gap-2 py-4 px-5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-sm shadow-lg shadow-red-600/20 transition-colors cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-white" />
                  <span>{sendingCmd ? 'Sending RemoteStopTransaction...' : 'Stop Charging Session'}</span>
                </button>
              ) : (
                <SlideToConfirm
                  disabled={effectiveStatus === 'Offline' || effectiveStatus === 'Faulted'}
                  loading={sendingCmd}
                  onConfirm={handleStart}
                />
              )}
            </div>

            {/* Live Charging Dashboard */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#111827]">Live Charging Dashboard</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {unlockedCharger.location_name} · Serial: {unlockedCharger.serial_number} · Model:{' '}
                    {unlockedCharger.model}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {latestCommand && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                        latestCommand.status === 'EXECUTED'
                          ? 'bg-[#ECFDF5] text-[#059669] border-emerald-200'
                          : latestCommand.status === 'FAILED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-[#FFFBEB] text-[#D97706] border-amber-200'
                      }`}
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>
                        {latestCommand.command}: {latestCommand.status}
                      </span>
                    </span>
                  )}
                  <StatusBadge status={effectiveStatus} />
                </div>
              </div>

              <div className="flex flex-col items-center justify-center py-2">
                {isCharging && (
                  <div className="w-full max-w-md mb-2">
                    <svg viewBox="0 0 360 28" className="w-full h-7">
                      <line
                        x1="20"
                        y1="14"
                        x2="340"
                        y2="14"
                        stroke="#FECACA"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <line
                        x1="20"
                        y1="14"
                        x2="340"
                        y2="14"
                        stroke="#E4002B"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray="10 14"
                        className="animate-energy-flow"
                      />
                      <circle cx="20" cy="14" r="5" fill="#E4002B" />
                      <circle cx="340" cy="14" r="5" fill="#10B981" />
                    </svg>
                  </div>
                )}

                <RadialPowerGauge
                  currentKw={unlockedCharger.current_power_kw}
                  maxKw={unlockedCharger.max_power_kw}
                  currentAmps={unlockedCharger.current_a}
                  status={effectiveStatus}
                  progressPct={gaugePct}
                  isSocket={isSocket}
                />

                <div className="mt-2 text-xs font-mono-tabular text-slate-500">
                  Heartbeat: {formatHeartbeatAge(getHeartbeatAgeSeconds(unlockedCharger.last_updated))}{' '}
                  · Tx #{unlockedCharger.active_transaction_id}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-medium text-slate-500">Energy Delivered</div>
                  <div className="mt-1.5 text-xl font-bold text-[#E4002B] font-mono-tabular">
                    {unlockedCharger.energy_delivered_kwh.toFixed(isSocket ? 4 : 2)} kWh
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-medium text-slate-500">Current Power</div>
                  <div className="mt-1.5 text-xl font-bold text-[#E4002B] font-mono-tabular">
                    {smartPower.full}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-medium text-slate-500">Voltage & Current</div>
                  <div className="mt-1.5 text-lg font-bold text-[#111827] font-mono-tabular">
                    {unlockedCharger.voltage_v.toFixed(1)}V ·{' '}
                    {formatCurrentAmps(unlockedCharger.current_a)}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-medium text-slate-500">Session Fee Est.</div>
                  <div className="mt-1.5 text-xl font-bold text-[#059669] font-mono-tabular">
                    {formatLkr(currentFee)}
                  </div>
                </div>

                <div className="col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Safety & Protection Status
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#111827]">
                      {unlockedCharger.error_code === 'NoError'
                        ? 'Nominal · NoError'
                        : `Hardware Flag: ${unlockedCharger.error_code}`}
                    </div>
                  </div>
                  {unlockedCharger.error_code === 'NoError' ? (
                    <ShieldCheck className="w-6 h-6 text-[#10B981] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-6 h-6 text-[#DC2626] shrink-0" />
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#111827]">Live Telemetry Chart (kW)</h3>
                    <span className="text-xs text-slate-500">
                      Max {unlockedCharger.max_power_kw.toFixed(1)} kW
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                    {(
                      [
                        { id: '5m', label: 'Last 5m' },
                        { id: '15m', label: 'Last 15m' },
                        { id: 'full', label: 'Full Session' },
                      ] as const
                    ).map((win) => (
                      <button
                        key={win.id}
                        type="button"
                        onClick={() => setChartWindow(win.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          chartWindow === win.id
                            ? 'bg-[#E4002B] text-white'
                            : 'text-slate-600 hover:text-[#111827]'
                        }`}
                      >
                        {win.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="orelPowerArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#E4002B" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#E4002B" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="time"
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickLine={false}
                        axisLine={false}
                        width={40}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="power_kw"
                        name="Power (kW)"
                        stroke="#E4002B"
                        strokeWidth={2.5}
                        fill="url(#orelPowerArea)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanValue={(val) => {
          setScannerOpen(false);
          attemptUnlockById(val);
        }}
      />
    </div>
  );
};
