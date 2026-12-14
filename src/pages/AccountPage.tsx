import React, { useMemo, useState } from 'react';
import {
  Wallet,
  CreditCard,
  Car,
  Plus,
  Check,
  Search,
  Download,
  Leaf,
  Zap,
  Nfc,
  Fuel,
  LogIn,
  LogOut,
  Trash2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useOrelData } from '../context/DataProvider';
import { ChargingSession } from '../types/orel';
import { formatDurationHms, formatLkr, formatLkrDecimal } from '../utils/telemetry';

export const AccountPage: React.FC = () => {
  const {
    isAuthenticated,
    openAuthModal,
    logout,
    user,
    sessions,
    walletActivity,
    topUpWallet,
    setDefaultVehicle,
    addVehicle,
    deleteVehicle,
    addRfidCard,
    toggleRfidCard,
  } = useOrelData();

  const [activeTab, setActiveTab] = useState<'wallet' | 'garage' | 'analytics'>('garage');
  const [activityFilter, setActivityFilter] = useState<'All' | 'Top-Up' | 'Payment' | 'Refund'>('All');
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState(5000);

  const [showAddVeh, setShowAddVeh] = useState(false);
  const [vehMake, setVehMake] = useState('BYD');
  const [vehModel, setVehModel] = useState('Atto 3');
  const [vehNickname, setVehNickname] = useState('');
  const [vehYear, setVehYear] = useState(2025);
  const [vehPlate, setVehPlate] = useState('WP CAB-');
  const [vehBattery, setVehBattery] = useState(60.5);
  const [vehMaxAc, setVehMaxAc] = useState(11.0);
  const [vehConnector, setVehConnector] = useState('Type 2 AC');
  const [savingVeh, setSavingVeh] = useState(false);

  const [rfidUid, setRfidUid] = useState('');
  const [rfidLabel, setRfidLabel] = useState('');
  const [sessionSearch, setSessionSearch] = useState('');

  const filteredWalletActivity = useMemo(() => {
    if (activityFilter === 'All') return walletActivity;
    return walletActivity.filter((w) => w.type === activityFilter);
  }, [walletActivity, activityFilter]);

  const filteredSessions = useMemo(() => {
    if (!sessionSearch.trim()) return sessions;
    const q = sessionSearch.toLowerCase();
    return sessions.filter(
      (s) =>
        s.location_name.toLowerCase().includes(q) ||
        s.vehicle_name.toLowerCase().includes(q) ||
        s.charger_id.toLowerCase().includes(q)
    );
  }, [sessions, sessionSearch]);

  const stationAnalytics = useMemo(() => {
    const byStation = new Map<string, { station: string; costLkr: number; kwh: number }>();
    sessions.forEach((s) => {
      const key = s.location_name.replace('Orel EV - ', '').slice(0, 14);
      const curr = byStation.get(key) || { station: key, costLkr: 0, kwh: 0 };
      curr.costLkr += s.cost_lkr;
      curr.kwh = Number((curr.kwh + s.energy_kwh).toFixed(2));
      byStation.set(key, curr);
    });
    return Array.from(byStation.values());
  }, [sessions]);

  const analyticsSummary = useMemo(() => {
    const totalKwh = sessions.reduce((acc, s) => acc + s.energy_kwh, 0);
    const totalSpend = sessions.reduce((acc, s) => acc + s.cost_lkr, 0);
    const co2Kg = Number((totalKwh * 0.92).toFixed(1));
    const petrolSavedLkr = Math.round(totalKwh * 150);
    return {
      totalKwh: Number(totalKwh.toFixed(2)),
      totalSpend: Math.round(totalSpend),
      co2Kg,
      petrolSavedLkr,
    };
  }, [sessions]);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehMake.trim() || !vehModel.trim()) return;
    setSavingVeh(true);
    await addVehicle({
      make: vehMake.trim(),
      model: vehModel.trim(),
      nickname: vehNickname.trim() || `${vehMake.trim()} ${vehModel.trim()}`,
      year: vehYear,
      license_plate: vehPlate.trim(),
      battery_kwh: vehBattery,
      max_ac_kw: vehMaxAc,
      connector: vehConnector,
      efficiency_kwh_per_100km: vehConnector.includes('13A') ? 6.2 : 15.8,
    });
    setSavingVeh(false);
    setShowAddVeh(false);
    setVehNickname('');
  };

  const handleAddRfid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfidUid.trim()) return;
    await addRfidCard(rfidUid.trim(), rfidLabel.trim() || 'OREL RFID Tag');
    setRfidUid('');
    setRfidLabel('');
  };

  const downloadReceipt = (s: ChargingSession) => {
    const content = [
      'OREL EV — SESSION INVOICE',
      `Transaction ID: ${s.id}`,
      `Station: ${s.location_name}`,
      `Date: ${s.date_label}`,
      `Energy: ${s.energy_kwh.toFixed(2)} kWh`,
      `Duration: ${formatDurationHms(s.duration_secs)}`,
      `Amount Paid: ${formatLkr(s.cost_lkr)}`,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OREL-EV-Invoice-${s.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 pb-28">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
          <div className="relative bg-[#0D1117] text-white p-8 sm:p-10 text-center space-y-4 overflow-hidden">
            <img
              src="/src/assets/images/srilanka_ev_roadtrip_1796054697629.jpg"
              alt="OREL EV Driver Hub"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-25"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#0D1117]/95 via-[#111827]/90 to-[#111827]/80" />
            <div className="relative space-y-4">
              <img
                src="/pwa-192x192.png"
                alt="OREL EV"
                className="w-16 h-16 rounded-2xl bg-white p-1.5 mx-auto shadow-lg"
              />
              <h1 className="text-2xl sm:text-3xl font-bold">
                Sign In to Your OREL EV Driver Hub
              </h1>
              <p className="text-sm text-slate-300 max-w-lg mx-auto">
                Create an account or sign in with your OREL EV credentials to manage your EV Garage,
                LKR wallet balance, RFID keycards, slot bookings, and live charging history.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-sm font-semibold shadow-md cursor-pointer transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  <span>Create New Account</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 grid sm:grid-cols-3 gap-4 text-center text-xs text-slate-600">
            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200">
              <Car className="w-5 h-5 text-[#E4002B] mx-auto mb-2" />
              <div className="font-bold text-[#111827]">Cloud EV Garage</div>
              <p className="mt-1">Save your EVs to Firestore & sync with the mobile app</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200">
              <Wallet className="w-5 h-5 text-[#E4002B] mx-auto mb-2" />
              <div className="font-bold text-[#111827]">LKR Wallet & RFID</div>
              <p className="mt-1">Top up balance & link 13.56 MHz OREL keycards</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200">
              <Zap className="w-5 h-5 text-[#E4002B] mx-auto mb-2" />
              <div className="font-bold text-[#111827]">Remote Start & History</div>
              <p className="mt-1">Start OCPP chargers & download GST/LKR receipts</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      <div className="bg-gradient-to-r from-[#0D1117] via-[#111827] to-[#1F2937] text-white rounded-3xl border border-slate-800 shadow-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#E4002B] text-white flex items-center justify-center text-xl font-bold shadow-md">
            {user.name
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-white">{user.name}</h1>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-white/25 bg-white/10 hover:bg-[#E4002B] hover:border-[#E4002B] text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
            <div className="mt-0.5 text-xs text-slate-300 flex flex-wrap items-center gap-2">
              <span>{user.email}</span>
              {user.phone && (
                <>
                  <span>·</span>
                  <span>{user.phone}</span>
                </>
              )}
              <span>·</span>
              <span className="font-mono-tabular">UID: {user.uid}</span>
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15 self-start md:self-auto">
          {[
            { id: 'garage' as const, label: 'EV Garage' },
            { id: 'wallet' as const, label: 'Wallet & RFID' },
            { id: 'analytics' as const, label: 'Activity & Analytics' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#E4002B] text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: EV GARAGE (Users/{uid}/Vehicles) */}
      {activeTab === 'garage' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#111827]">My EV Garage</h2>
              <p className="text-xs text-slate-500">
                Vehicles saved in Firestore (`Users/{user.uid}/Vehicles`) sync directly with the OREL EV mobile app.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddVeh((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Vehicle</span>
            </button>
          </div>

          {showAddVeh && (
            <form
              onSubmit={handleAddVehicle}
              className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-4"
            >
              <div className="text-sm font-bold text-[#111827]">Add New EV to Your Garage</div>
              <div className="grid sm:grid-cols-3 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Make</label>
                  <input
                    type="text"
                    required
                    value={vehMake}
                    onChange={(e) => setVehMake(e.target.value)}
                    placeholder="e.g. BYD, Tesla, Nissan"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Model</label>
                  <input
                    type="text"
                    required
                    value={vehModel}
                    onChange={(e) => setVehModel(e.target.value)}
                    placeholder="e.g. Atto 3, Leaf, Dolphin"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Nickname</label>
                  <input
                    type="text"
                    value={vehNickname}
                    onChange={(e) => setVehNickname(e.target.value)}
                    placeholder="e.g. My Daily EV"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">License Plate</label>
                  <input
                    type="text"
                    value={vehPlate}
                    onChange={(e) => setVehPlate(e.target.value)}
                    placeholder="WP CAB-1234"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono-tabular text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Year</label>
                  <input
                    type="number"
                    min={2010}
                    max={2030}
                    value={vehYear}
                    onChange={(e) => setVehYear(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono-tabular text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Battery (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={1}
                    value={vehBattery}
                    onChange={(e) => setVehBattery(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono-tabular text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Max AC (kW)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    max={22}
                    value={vehMaxAc}
                    onChange={(e) => setVehMaxAc(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono-tabular text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Connector</label>
                  <select
                    value={vehConnector}
                    onChange={(e) => setVehConnector(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#111827]"
                  >
                    <option value="Type 2 AC">Type 2 AC</option>
                    <option value="Type 1">Type 1</option>
                    <option value="CCS2">CCS2</option>
                    <option value="GB/T">GB/T</option>
                    <option value="13A Smart Socket (2W/3W)">13A Smart Socket (2W/3W)</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddVeh(false)}
                  className="px-4 py-2 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVeh}
                  className="px-5 py-2 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingVeh ? 'Saving...' : 'Save Vehicle to Firestore'}
                </button>
              </div>
            </form>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {user.vehicles.map((v) => {
              const isCustomFirestore = !v.id.startsWith('veh_');
              return (
                <div
                  key={v.id}
                  onClick={() => setDefaultVehicle(v.id)}
                  className={`rounded-2xl border p-4 cursor-pointer transition-all ${
                    v.is_default
                      ? 'border-[#E4002B] bg-[#FEF2F2]/60 shadow-xs'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] flex items-center justify-center text-[#E4002B]">
                        <Car className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#111827]">
                          {v.make} {v.model}
                        </div>
                        <div className="text-xs text-slate-500">
                          {v.connector}
                          {v.license_plate ? ` · ${v.license_plate}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {v.is_default && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E4002B] text-white text-[10px] font-bold">
                          <Check className="w-3 h-3" />
                          Primary
                        </span>
                      )}
                      {isCustomFirestore && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteVehicle(v.id);
                          }}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove vehicle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-200/70 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Battery</span>
                      <div className="font-bold text-[#111827] tabular-nums">{v.battery_kwh} kWh</div>
                    </div>
                    <div>
                      <span className="text-slate-500">Max AC Rate</span>
                      <div className="font-bold text-[#111827] tabular-nums">{v.max_ac_kw} kW</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: WALLET & RFID */}
      {activeTab === 'wallet' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl bg-gradient-to-br from-[#0D1117] via-[#111827] to-[#991B1B] text-white p-6 shadow-xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-slate-300">
                  <Wallet className="w-4 h-4 text-[#FF4D6D]" />
                  <span>Orel EV Wallet</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">
                  LKR CURRENCY
                </span>
              </div>

              <div>
                <div className="text-3xl sm:text-4xl font-bold tabular-nums">
                  {formatLkrDecimal(user.wallet_balance_lkr)}
                </div>
                <div className="mt-1 text-xs text-slate-300 tabular-nums">
                  Reserved Deposit: {formatLkrDecimal(user.reserved_deposit_lkr)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTopUpOpen(true)}
                className="w-full py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                + Add Money
              </button>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#111827]">Payment Methods</h2>
                <span className="text-xs font-bold text-[#E4002B]">PCI-DSS Tokenized</span>
              </div>
              {user.payment_methods.map((pm) => (
                <div
                  key={pm.id}
                  className="rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-5 h-5 text-[#E4002B]" />
                    <div>
                      <div className="text-xs font-bold text-[#111827] font-mono-tabular">
                        {pm.brand} **** **** **** {pm.last4}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Expires: {pm.expiry} · {pm.holder}
                      </div>
                    </div>
                  </div>
                  {pm.is_default && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-bold">
                      DEFAULT
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#111827]">
                  Live Firestore Transactions ({filteredWalletActivity.length})
                </h2>
                <div className="flex items-center gap-2">
                  {(['All', 'Top-Up', 'Payment', 'Refund'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActivityFilter(tab)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        activityFilter === tab
                          ? 'bg-[#FEF2F2] text-[#E4002B]'
                          : 'text-slate-500 hover:text-[#111827]'
                      }`}
                    >
                      {tab === 'All' ? 'All' : `${tab}s`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {filteredWalletActivity.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No transaction records for this account yet.
                  </div>
                ) : (
                  filteredWalletActivity.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[#111827]">{item.title}</div>
                        <div className="text-xs text-slate-500">{item.subtitle}</div>
                      </div>
                      <div
                        className={`text-sm font-bold font-mono-tabular ${
                          item.amount_lkr >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                        }`}
                      >
                        {item.amount_lkr >= 0 ? '+' : '-'} {formatLkr(Math.abs(item.amount_lkr))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
                  <Nfc className="w-4 h-4 text-[#E4002B]" />
                  <span>RFID Keycards (13.56 MHz MIFARE)</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Synced with Firestore `RfidCards` and `Users/{user.uid}`.
                </p>
              </div>

              <div className="space-y-2.5">
                {user.rfid_cards.length === 0 ? (
                  <div className="text-xs text-slate-500 py-2">
                    No RFID cards linked yet. Link your physical card UID below.
                  </div>
                ) : (
                  user.rfid_cards.map((card) => (
                    <div
                      key={card.uid}
                      className="rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#111827]">{card.label}</div>
                        <div className="text-xs font-mono-tabular text-slate-500">
                          UID: {card.uid} · Linked {card.added_at}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRfidCard(card.uid)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                          card.active
                            ? 'bg-[#ECFDF5] text-[#059669] border border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        {card.active ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddRfid} className="grid sm:grid-cols-12 gap-2 pt-2">
                <input
                  type="text"
                  value={rfidUid}
                  onChange={(e) => setRfidUid(e.target.value)}
                  placeholder="Card UID (e.g. 619AA20A)"
                  className="sm:col-span-5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono-tabular text-[#111827]"
                />
                <input
                  type="text"
                  value={rfidLabel}
                  onChange={(e) => setRfidLabel(e.target.value)}
                  placeholder="Label (e.g. Orel Keycard)"
                  className="sm:col-span-5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#111827]"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Link Tag
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ACTIVITY & ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <Zap className="w-4 h-4 text-[#E4002B]" />
                <span>Recorded Energy Charged</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-[#E4002B] tabular-nums">
                {analyticsSummary.totalKwh} kWh
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <Leaf className="w-4 h-4 text-[#10B981]" />
                <span>CO₂ Emissions Avoided</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-[#059669] tabular-nums">
                {analyticsSummary.co2Kg} kg CO₂
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <Fuel className="w-4 h-4 text-[#D97706]" />
                <span>Total Billed (Transactions)</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-[#111827] tabular-nums">
                {formatLkr(analyticsSummary.totalSpend)}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6">
              <h3 className="text-base font-bold text-[#111827] mb-4">
                Spend by Station (LKR)
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stationAnalytics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="station" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} width={45} />
                    <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                    <Bar dataKey="costLkr" name="Cost (LKR)" fill="#E4002B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-base font-bold text-[#111827]">
                  Live Firestore Charging Sessions ({filteredSessions.length})
                </h3>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    placeholder="Filter station..."
                    className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#111827]"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {filteredSessions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No charging sessions recorded for this account yet.
                  </div>
                ) : (
                  filteredSessions.map((s) => (
                    <div key={s.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[#111827]">{s.location_name}</div>
                        <div className="text-xs text-slate-500">
                          {s.date_label} · {s.energy_kwh.toFixed(2)} kWh · {s.duration_secs}s
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-[#E4002B] tabular-nums">
                          {formatLkr(s.cost_lkr)}
                        </span>
                        <button
                          type="button"
                          onClick={() => downloadReceipt(s)}
                          className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                          title="Download Receipt"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {topUpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-bold text-[#111827]">Top Up Orel EV Wallet</h3>
            <div className="grid grid-cols-3 gap-2">
              {[1000, 2500, 5000, 10000, 15000, 25000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTopUpAmount(amt)}
                  className={`py-2.5 rounded-xl border text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                    topUpAmount === amt
                      ? 'bg-[#E4002B] border-[#E4002B] text-white'
                      : 'border-slate-200 text-[#111827] hover:bg-slate-50'
                  }`}
                >
                  LKR {amt.toLocaleString()}
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTopUpOpen(false)}
                className="flex-1 py-2.5 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await topUpWallet(topUpAmount);
                  setTopUpOpen(false);
                }}
                className="flex-2 py-2.5 px-5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Add {formatLkr(topUpAmount)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
