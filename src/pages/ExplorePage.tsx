import React, { useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Navigation,
  Zap,
  ShieldAlert,
  Calendar,
  QrCode,
  CheckCircle2,
  X,
  LocateFixed,
  Loader2,
} from 'lucide-react';
import { AppPage, Charger } from '../types/orel';
import { useOrelData } from '../context/DataProvider';
import { SriLankaMap } from '../components/SriLankaMap';
import { StatusBadge } from '../components/StatusBadge';
import {
  getEffectiveStatus,
  haversineKm,
  formatLkr,
  getChargerHardwareImage,
  getGoogleMapsDirectionsUrl,
} from '../utils/telemetry';

interface ExplorePageProps {
  onNavigate: (page: AppPage) => void;
  onSelectChargerForCharge: (chargerId: string) => void;
}

type FilterKey = 'all' | 'available' | 'fast22' | 'ac7' | 'socket13a';

export const ExplorePage: React.FC<ExplorePageProps> = ({
  onNavigate,
  onSelectChargerForCharge,
}) => {
  const {
    chargers,
    nowMs,
    createBooking,
    bookings,
    selectedChargerId,
    userLocation,
    gpsStatus,
    gpsError,
    requestGpsLocation,
  } = useOrelData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sortByDistance, setSortByDistance] = useState(true);
  const [detailCharger, setDetailCharger] = useState<Charger | null>(() =>
    chargers.find((c) => c.charger_id === selectedChargerId) || null
  );
  const [bookingOpen, setBookingOpen] = useState(false);
  const [slotTime, setSlotTime] = useState('Today · 17:00');
  const [slotDuration, setSlotDuration] = useState(60);
  const [bookingConfirmMsg, setBookingConfirmMsg] = useState<string | null>(null);
  const [focusGpsTick, setFocusGpsTick] = useState(() => (userLocation ? 1 : 0));

  React.useEffect(() => {
    if (userLocation && focusGpsTick === 0) {
      setFocusGpsTick(1);
    }
  }, [userLocation, focusGpsTick]);

  // Live GPS coordinates when granted, falling back to Colombo Fort if GPS is unavailable
  const refLat = userLocation?.lat ?? 6.9271;
  const refLng = userLocation?.lng ?? 79.8612;
  const usingLiveGps = Boolean(userLocation);

  const filteredChargers = useMemo(() => {
    return chargers
      .map((ch) => ({
        charger: ch,
        effStatus: getEffectiveStatus(ch, nowMs),
        distanceKm: haversineKm(refLat, refLng, ch.lat, ch.lng),
      }))
      .filter(({ charger, effStatus }) => {
        if (search.trim()) {
          const q = search.toLowerCase();
          const match =
            charger.location_name.toLowerCase().includes(q) ||
            charger.address.toLowerCase().includes(q) ||
            charger.charger_id.toLowerCase().includes(q) ||
            charger.model.toLowerCase().includes(q);
          if (!match) return false;
        }
        if (filter === 'available') return effStatus === 'Available' || effStatus === 'Charging';
        if (filter === 'fast22') return charger.max_power_kw >= 20;
        if (filter === 'ac7') return charger.max_power_kw >= 6 && charger.max_power_kw < 20;
        if (filter === 'socket13a')
          return charger.charger_id.includes('socket') || charger.connector_type.includes('13A');
        return true;
      })
      .sort((a, b) => (sortByDistance ? a.distanceKm - b.distanceKm : b.charger.max_power_kw - a.charger.max_power_kw));
  }, [chargers, nowMs, search, filter, sortByDistance, refLat, refLng]);

  const activeDetail =
    chargers.find((c) => c.charger_id === detailCharger?.charger_id) ||
    filteredChargers[0]?.charger ||
    null;

  const handleConfirmBooking = async () => {
    if (!activeDetail) return;
    const bk = await createBooking(activeDetail.charger_id, slotTime, slotDuration);
    setBookingOpen(false);
    if (!bk) return;
    setBookingConfirmMsg(
      `Reserved ${activeDetail.location_name} for ${bk.start_time} (${bk.duration_mins} min). LKR 200 deposit held.`
    );
    setTimeout(() => setBookingConfirmMsg(null), 6000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-5">
      {/* Header Banner with Sri Lanka EV Hub Photography */}
      <div className="relative rounded-3xl overflow-hidden bg-[#111827] text-white shadow-lg">
        <img
          src="/src/assets/images/srilanka_ev_hub_1796085240894.jpg"
          alt="OREL EV Charging Hub Sri Lanka"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117]/95 via-[#111827]/85 to-[#0D1117]/50" />
        <div className="relative p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#FF4D6D]">
              OREL Group · Live EV Station Directory
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold">
              Explore Sri Lanka EV Charging Hubs
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-2xl">
              Live street map, connector power ratings, LKR tariffs, and instant slot reservation across
              the OREL EV network.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm px-4 py-2.5 text-center">
              <div className="text-[10px] uppercase text-slate-300 font-semibold">Total Hubs</div>
              <div className="text-xl font-semibold tabular-nums">{chargers.length}</div>
            </div>
            <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/30 backdrop-blur-sm px-4 py-2.5 text-center">
              <div className="text-[10px] uppercase text-emerald-200 font-semibold">Online / Ready</div>
              <div className="text-xl font-semibold text-emerald-300 tabular-nums">
                {chargers.filter((c) => {
                  const s = getEffectiveStatus(c, nowMs);
                  return s === 'Available' || s === 'Charging';
                }).length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Top Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Colombo, OREL Park, Meegoda, or Charger ID..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E4002B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all' as FilterKey, label: 'All Hubs' },
              { id: 'available' as FilterKey, label: 'Available Only' },
              { id: 'fast22' as FilterKey, label: '22 kW Fast AC' },
              { id: 'ac7' as FilterKey, label: '7 kW AC' },
              { id: 'socket13a' as FilterKey, label: '13A Smart Socket (2W/3W)' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#E4002B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setSortByDistance((s) => !s)}
              className={`px-3.5 py-2 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                sortByDistance
                  ? 'border-[#E4002B] bg-[#FEF2F2] text-[#E4002B]'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              Sort: {sortByDistance ? 'Distance' : 'Power (kW)'}
            </button>

            <button
              type="button"
              onClick={() => {
                requestGpsLocation();
                if (userLocation) setFocusGpsTick((t) => t + 1);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                usingLiveGps
                  ? 'border-emerald-300 bg-[#ECFDF5] text-[#059669]'
                  : 'border-slate-200 bg-white text-[#111827] hover:border-red-300 hover:text-[#E4002B]'
              }`}
            >
              {gpsStatus === 'locating' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              <span>
                {gpsStatus === 'locating'
                  ? 'Locating GPS...'
                  : usingLiveGps
                  ? `GPS Active${userLocation?.accuracy ? ` (±${userLocation.accuracy}m)` : ''}`
                  : 'Use My GPS'}
              </span>
            </button>
          </div>
        </div>

        {gpsError && !usingLiveGps && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-800">
            <span>{gpsError} Showing distances from Colombo Fort until GPS is enabled.</span>
            <button
              type="button"
              onClick={requestGpsLocation}
              className="font-semibold text-[#E4002B] hover:underline shrink-0 cursor-pointer"
            >
              Retry GPS
            </button>
          </div>
        )}

        {bookingConfirmMsg && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#ECFDF5] border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
              <span>{bookingConfirmMsg}</span>
            </div>
            <button type="button" onClick={() => setBookingConfirmMsg(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Split Screen: Left Station List + Details, Right Leaflet Map */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          {/* Station List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#111827]">
                {filteredChargers.length} Charging Hubs
              </span>
              <span className="text-xs font-medium text-[#E4002B]">
                {usingLiveGps ? 'Sorted from your live GPS' : 'From Colombo Fort'}
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
              {filteredChargers.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No charging hubs match this filter.
                </div>
              ) : (
                filteredChargers.map(({ charger, effStatus, distanceKm }) => {
                  const isSelected = activeDetail?.charger_id === charger.charger_id;
                  const freeCount = effStatus === 'Available' ? 1 : 0;

                  return (
                    <div
                      key={charger.charger_id}
                      onClick={() => setDetailCharger(charger)}
                      className={`p-4 cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#FEF2F2]/75' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-[#111827]">
                            {charger.location_name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {charger.address} · ID: {charger.charger_id}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            freeCount > 0 ? 'text-[#059669]' : 'text-[#E4002B]'
                          }`}
                        >
                          {freeCount} / 1 Free
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-3 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#E4002B]">
                            <Zap className="w-3.5 h-3.5" />
                            LKR {charger.tariff_lkr} / kWh
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                            <Navigation className="w-3 h-3" />
                            {distanceKm.toFixed(1)} km away
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-[#111827] tabular-nums">
                          {charger.max_power_kw} kW
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Station Details Panel */}
          {activeDetail && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
              {/* Corporate Obsidian Header Card */}
              <div className="rounded-2xl bg-gradient-to-br from-[#111827] via-[#1F2937] to-[#2B1218] text-white p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={getChargerHardwareImage(activeDetail)}
                      alt={activeDetail.location_name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-white/20 shrink-0 bg-white/10"
                    />
                    <div>
                      <h3 className="text-lg font-semibold leading-tight">{activeDetail.location_name}</h3>
                      <p className="mt-0.5 text-xs text-slate-300 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#FF4D6D]" />
                        <span>
                          {activeDetail.address} · ID: {activeDetail.charger_id}
                        </span>
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={getEffectiveStatus(activeDetail, nowMs)} compact />
                </div>

                <div className="rounded-xl bg-white/10 px-3.5 py-2 text-xs font-medium text-slate-200 flex items-center justify-between">
                  <span>Model: {activeDetail.model}</span>
                  <span>{activeDetail.vendor}</span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div>
                    <div className="text-[11px] text-slate-300">Charging Rate</div>
                    <div className="text-base font-semibold tabular-nums">
                      LKR {activeDetail.tariff_lkr} / kWh
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-300">
                      {usingLiveGps ? 'Distance from Your GPS' : 'Distance (Colombo Fort)'}
                    </div>
                    <div className="text-base font-semibold tabular-nums">
                      {haversineKm(refLat, refLng, activeDetail.lat, activeDetail.lng).toFixed(1)} km away
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation & QR Verification Note */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-2.5 text-xs text-slate-700">
                <ShieldAlert className="w-4 h-4 text-[#E4002B] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#111827]">On-Site Charging:</strong> Reserve a slot ahead of arrival (LKR 200
                  deposit) or get Google Maps directions, then scan the charger QR sticker on the
                  Charge tab to start charging.
                </span>
              </div>

              {/* Available Connectors */}
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-2">Available Connectors</div>
                <div className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#FEF2F2] flex items-center justify-center text-[#E4002B]">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#111827]">
                        Connector #{activeDetail.connector_id} - {activeDetail.connector_type}
                      </div>
                      <div className="text-xs text-slate-500">
                        Max Power: {activeDetail.max_power_kw.toFixed(1)} kW
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={getEffectiveStatus(activeDetail, nowMs)} compact />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setBookingOpen(true)}
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full border border-slate-300 text-[#111827] hover:border-[#E4002B] hover:text-[#E4002B] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book Slot (LKR 200)</span>
                </button>
                <a
                  href={getGoogleMapsDirectionsUrl(activeDetail.lat, activeDetail.lng, userLocation)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Get Directions</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Right Map Panel */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative">
            <SriLankaMap
              chargers={filteredChargers.map((f) => f.charger)}
              selectedChargerId={activeDetail?.charger_id}
              onSelectCharger={(ch) => setDetailCharger(ch)}
              userLocation={userLocation}
              focusUserTrigger={focusGpsTick}
              center={userLocation ? [userLocation.lat, userLocation.lng] : undefined}
              className="h-[460px] lg:h-[640px] w-full rounded-2xl shadow-xs"
            />
            <button
              type="button"
              onClick={() => {
                requestGpsLocation();
                setFocusGpsTick((t) => t + 1);
              }}
              className="absolute bottom-4 right-4 z-[400] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/95 hover:bg-white text-[#111827] border border-slate-200 shadow-lg text-xs font-semibold cursor-pointer"
            >
              <LocateFixed className="w-4 h-4 text-[#E4002B]" />
              <span>{usingLiveGps ? 'Center on My GPS' : 'Locate My GPS'}</span>
            </button>
          </div>

          {/* Upcoming Bookings Strip */}
          {bookings.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500 mb-2">
                Active Slot Reservations ({bookings.length})
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {bookings.slice(0, 2).map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#111827]">{b.charger_name || b.charger_id}</div>
                      <div className="text-slate-500">
                        {b.start_time} · {b.duration_mins} mins · {b.vehicle_name}
                      </div>
                    </div>
                    <span className="font-semibold text-[#059669]">{formatLkr(b.deposit_lkr)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Book Slot Modal */}
      {bookingOpen && activeDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#111827]">Reserve Charging Slot</h3>
              <button
                type="button"
                onClick={() => setBookingOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs">
              <div className="font-semibold text-[#111827]">{activeDetail.location_name}</div>
              <div className="text-slate-600 mt-0.5">
                {activeDetail.connector_type} · {activeDetail.max_power_kw} kW
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Arrival Time Slot
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['Today · 17:00', 'Today · 18:30', 'Today · 20:00', 'Tomorrow · 09:00'].map(
                    (slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSlotTime(slot)}
                        className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                          slotTime === slot
                            ? 'border-[#E4002B] bg-[#FEF2F2] text-[#E4002B]'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {slot}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Duration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[30, 60, 90].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setSlotDuration(mins)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        slotDuration === mins
                          ? 'border-[#E4002B] bg-[#FEF2F2] text-[#E4002B]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {mins} mins
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between text-xs">
              <span className="text-slate-600">Refundable Slot Deposit</span>
              <span className="font-semibold text-[#111827]">LKR 200</span>
            </div>

            <button
              type="button"
              onClick={handleConfirmBooking}
              className="w-full py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-sm font-semibold shadow-md shadow-red-600/20 transition-colors cursor-pointer"
            >
              Confirm Booking (LKR 200 Deposit)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
