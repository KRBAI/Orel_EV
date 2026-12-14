import React, { useEffect, useMemo, useState } from 'react';
import {
  Route as RouteIcon,
  Car,
  BatteryCharging,
  Fuel,
  Leaf,
  Zap,
  ArrowRight,
  MapPin,
  Clock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  LocateFixed,
  Navigation,
} from 'lucide-react';
import { AppPage } from '../types/orel';
import { useOrelData } from '../context/DataProvider';
import { SRI_LANKA_CITIES, TRIP_PRESETS } from '../data/seedData';
import { SriLankaMap } from '../components/SriLankaMap';
import { StatusBadge } from '../components/StatusBadge';
import { fetchSriLankaRoadRoute } from '../services/routing';
import {
  distancePointToRouteKm,
  formatLkr,
  getChargerHardwareImage,
  getEffectiveStatus,
  getGoogleMapsDirectionsUrl,
  haversineKm,
} from '../utils/telemetry';

interface TripPlannerPageProps {
  onNavigate: (page: AppPage) => void;
  onSelectChargerForCharge: (chargerId: string) => void;
}

export const TripPlannerPage: React.FC<TripPlannerPageProps> = ({
  onNavigate,
  onSelectChargerForCharge,
}) => {
  const { chargers, user, nowMs, userLocation, gpsStatus, requestGpsLocation } = useOrelData();
  const [selectedPresetId, setSelectedPresetId] = useState<string>(TRIP_PRESETS[0].id);
  const [originId, setOriginId] = useState<string>(() => (userLocation ? 'gps' : TRIP_PRESETS[0].originId));
  const [userPickedOrigin, setUserPickedOrigin] = useState<boolean>(false);
  const [destId, setDestId] = useState<string>(TRIP_PRESETS[0].destinationId);
  const [waypointId, setWaypointId] = useState<string>('none');
  const [vehicleId, setVehicleId] = useState<string>(
    user.vehicles.find((v) => v.is_default)?.id || user.vehicles[0]?.id || ''
  );
  const [startSoc, setStartSoc] = useState<number>(65);
  const [reserveSoc, setReserveSoc] = useState<number>(20);

  const [roadWaypoints, setRoadWaypoints] = useState<[number, number][]>([]);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number>(0);
  const [roadDurationMins, setRoadDurationMins] = useState<number>(0);
  const [routingLoading, setRoutingLoading] = useState<boolean>(false);

  const selectedVehicle = user.vehicles.find((v) => v.id === vehicleId) || user.vehicles[0];

  // Auto-select live GPS origin once GPS locks unless the user explicitly picked a city/preset
  useEffect(() => {
    if (userLocation && !userPickedOrigin) {
      setOriginId('gps');
    }
  }, [userLocation, userPickedOrigin]);

  const resolvedOrigin = useMemo(() => {
    if (originId === 'gps' && userLocation) {
      return {
        id: 'gps',
        name: 'My GPS Location',
        lat: userLocation.lat,
        lng: userLocation.lng,
      };
    }
    return SRI_LANKA_CITIES.find((c) => c.id === originId) || SRI_LANKA_CITIES[0];
  }, [originId, userLocation]);

  const handleSelectPreset = (presetId: string) => {
    const preset = TRIP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setUserPickedOrigin(true);
    setOriginId(preset.originId);
    setDestId(preset.destinationId);
    setWaypointId('none');
  };

  // Fetch accurate Sri Lankan driving route from OSRM whenever origin/waypoint/dest changes
  useEffect(() => {
    const origin = resolvedOrigin;
    const dest = SRI_LANKA_CITIES.find((c) => c.id === destId) || SRI_LANKA_CITIES[3];
    const waypoint =
      waypointId !== 'none' ? SRI_LANKA_CITIES.find((c) => c.id === waypointId) : null;

    const controlPoints: [number, number][] = waypoint
      ? [
          [origin.lat, origin.lng],
          [waypoint.lat, waypoint.lng],
          [dest.lat, dest.lng],
        ]
      : [
          [origin.lat, origin.lng],
          [dest.lat, dest.lng],
        ];

    let cancelled = false;
    setRoutingLoading(true);

    fetchSriLankaRoadRoute(controlPoints).then((res) => {
      if (cancelled) return;
      if (res.isRoadRoute && res.waypoints.length >= 2) {
        setRoadWaypoints(res.waypoints);
        setRoadDistanceKm(res.distanceKm);
        setRoadDurationMins(res.durationMins);
      } else {
        setRoadWaypoints(controlPoints);
        const fallbackDist = Math.max(
          12,
          Math.round(haversineKm(origin.lat, origin.lng, dest.lat, dest.lng) * 1.28)
        );
        setRoadDistanceKm(fallbackDist);
        setRoadDurationMins(Math.round((fallbackDist / 48) * 60));
      }
      setRoutingLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [resolvedOrigin, destId, waypointId]);

  const tripCalculation = useMemo(() => {
    const origin = resolvedOrigin;
    const dest = SRI_LANKA_CITIES.find((c) => c.id === destId) || SRI_LANKA_CITIES[3];

    const activeRoute =
      roadWaypoints.length >= 2
        ? roadWaypoints
        : ([
            [origin.lat, origin.lng],
            [dest.lat, dest.lng],
          ] as [number, number][]);

    const distanceKm =
      roadDistanceKm > 0
        ? roadDistanceKm
        : Math.max(12, Math.round(haversineKm(origin.lat, origin.lng, dest.lat, dest.lng) * 1.28));

    const eff = selectedVehicle?.efficiency_kwh_per_100km || 16.0;
    const battery = selectedVehicle?.battery_kwh || 60.0;
    const requiredKwh = Number(((distanceKm / 100) * eff).toFixed(1));
    const currentAvailableKwh = Number(((battery * startSoc) / 100).toFixed(1));
    const usableStartKwh = battery * Math.max(0, (startSoc - reserveSoc) / 100);
    const deficitKwh = Math.max(0, Number((requiredKwh - usableStartKwh).toFixed(1)));
    const estimatedArrivalSoc = Math.round(startSoc - (requiredKwh / battery) * 100);
    const isChargeEnough = estimatedArrivalSoc >= reserveSoc;

    // Show corridor chargers within 40 km of the road route
    const corridorChargers = chargers
      .map((ch) => ({
        charger: ch,
        corridorDistKm: distancePointToRouteKm(ch.lat, ch.lng, activeRoute),
        effStatus: getEffectiveStatus(ch, nowMs),
      }))
      .filter((item) => item.corridorDistKm <= 40)
      .sort((a, b) => a.corridorDistKm - b.corridorDistKm);

    // Best recommended station: prioritize Available/Charging along corridor, then highest kW / closest
    const pool = corridorChargers.length > 0
      ? corridorChargers
      : chargers
          .map((ch) => ({
            charger: ch,
            corridorDistKm: distancePointToRouteKm(ch.lat, ch.lng, activeRoute),
            effStatus: getEffectiveStatus(ch, nowMs),
          }))
          .sort((a, b) => a.corridorDistKm - b.corridorDistKm);

    const recommendedStop =
      [...pool].sort((a, b) => {
        const aAvail = a.effStatus === 'Available' || a.effStatus === 'Charging' ? 1 : 0;
        const bAvail = b.effStatus === 'Available' || b.effStatus === 'Charging' ? 1 : 0;
        if (aAvail !== bAvail) return bAvail - aAvail;
        if (Math.abs(a.corridorDistKm - b.corridorDistKm) > 8) {
          return a.corridorDistKm - b.corridorDistKm;
        }
        return b.charger.max_power_kw - a.charger.max_power_kw;
      })[0] || null;

    const avgTariff = 95;
    const evCostLkr = Math.round(requiredKwh * avgTariff);
    const petrolCostLkr = Math.round((distanceKm / 11) * 340);
    const savingsLkr = Math.max(0, petrolCostLkr - evCostLkr);
    const co2SavedKg = Number(((distanceKm / 100) * 14.5).toFixed(1));

    return {
      origin,
      dest,
      routeWaypoints: activeRoute,
      distanceKm,
      durationMins: roadDurationMins || Math.round((distanceKm / 48) * 60),
      requiredKwh,
      currentAvailableKwh,
      deficitKwh,
      estimatedArrivalSoc,
      isChargeEnough,
      corridorChargers,
      recommendedStop,
      evCostLkr,
      petrolCostLkr,
      savingsLkr,
      co2SavedKg,
    };
  }, [
    resolvedOrigin,
    destId,
    roadWaypoints,
    roadDistanceKm,
    roadDurationMins,
    selectedVehicle,
    startSoc,
    reserveSoc,
    chargers,
    nowMs,
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* Banner Header with Roadtrip Image */}
      <div className="relative rounded-3xl overflow-hidden bg-[#0D1117] text-white shadow-xl">
        <img
          src="/src/assets/images/srilanka_ev_roadtrip_1796054697629.jpg"
          alt="Electric vehicle driving along Sri Lanka coast"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117]/95 via-[#111827]/85 to-[#0D1117]/55" />
        <div className="relative p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#FF4D6D] mb-1">
              OREL Group · Island-Wide EV Routing
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold">
              Sri Lanka Smart EV Trip & SoC Route Planner
            </h1>
            <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
              Enter your current battery SoC (%) to verify if your charge covers the road route, find
              nearby OREL EV stations, and get an automatic recommended charging stop if needed.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {TRIP_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedPresetId === preset.id && waypointId === 'none'
                    ? 'bg-[#E4002B] text-white shadow-sm'
                    : 'bg-white/10 text-white hover:bg-white/20 border border-white/20'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Prominent SoC Trip Sufficiency Verdict Banner */}
      <div
        className={`rounded-3xl p-5 sm:p-6 border shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
          tripCalculation.isChargeEnough
            ? 'bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#059669] border-emerald-400/30 text-white'
            : 'bg-gradient-to-r from-[#111827] via-[#7F1D1D] to-[#B45309] border-red-400/30 text-white'
        }`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              tripCalculation.isChargeEnough ? 'bg-white/15 text-emerald-200' : 'bg-amber-400/20 text-amber-300'
            }`}
          >
            {tripCalculation.isChargeEnough ? (
              <CheckCircle2 className="w-7 h-7" />
            ) : (
              <AlertTriangle className="w-7 h-7" />
            )}
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-white/80">
              {tripCalculation.isChargeEnough
                ? 'Charge Sufficient · Direct Arrival Confirmed'
                : 'Charge Insufficient · Charging Stop Recommended'}
            </div>
            <h2 className="text-lg sm:text-xl font-bold mt-0.5">
              {tripCalculation.isChargeEnough
                ? `Your ${startSoc}% battery is enough for ${tripCalculation.origin.name} → ${tripCalculation.dest.name}`
                : `Your ${startSoc}% battery needs +${tripCalculation.deficitKwh} kWh more to keep ${reserveSoc}% reserve`}
            </h2>
            <p className="text-xs sm:text-sm text-white/85 mt-1">
              {tripCalculation.isChargeEnough
                ? `Estimated arrival SoC: ${tripCalculation.estimatedArrivalSoc}% (${tripCalculation.requiredKwh} kWh used of ${tripCalculation.currentAvailableKwh} kWh available).`
                : `Without a stop, arrival SoC drops to ${tripCalculation.estimatedArrivalSoc}% (below your ${reserveSoc}% safety buffer). Stop at our recommended station below.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-2xl bg-black/25 px-4 py-2.5 text-center">
            <div className="text-[10px] uppercase text-white/75 font-bold">Arrival SoC</div>
            <div className="text-xl font-bold tabular-nums">
              {Math.max(0, tripCalculation.estimatedArrivalSoc)}%
            </div>
          </div>
          <div className="rounded-2xl bg-black/25 px-4 py-2.5 text-center">
            <div className="text-[10px] uppercase text-white/75 font-bold">Corridor Hubs</div>
            <div className="text-xl font-bold tabular-nums">
              {tripCalculation.corridorChargers.length}
            </div>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#111827] flex items-center gap-2">
                <RouteIcon className="w-4 h-4 text-[#E4002B]" />
                <span>Route, Vehicle & Current SoC</span>
              </h2>
              {routingLoading && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4002B]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Routing road...
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-600">Origin</label>
                  <button
                    type="button"
                    onClick={() => {
                      requestGpsLocation();
                      setUserPickedOrigin(false);
                      setOriginId('gps');
                      setSelectedPresetId('');
                    }}
                    className={`inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                      originId === 'gps' && userLocation
                        ? 'text-[#059669]'
                        : 'text-[#E4002B] hover:underline'
                    }`}
                  >
                    <LocateFixed className="w-3 h-3" />
                    <span>
                      {gpsStatus === 'locating'
                        ? 'Locating...'
                        : originId === 'gps' && userLocation
                        ? 'GPS Active'
                        : 'Use GPS'}
                    </span>
                  </button>
                </div>
                <select
                  value={originId === 'gps' && !userLocation ? SRI_LANKA_CITIES[0].id : originId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'gps') {
                      requestGpsLocation();
                      setUserPickedOrigin(false);
                    } else {
                      setUserPickedOrigin(true);
                    }
                    setOriginId(val);
                    setSelectedPresetId('');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-[#111827] cursor-pointer focus:outline-none focus:border-[#E4002B]"
                >
                  {userLocation && (
                    <option value="gps">
                      My Current Location (GPS: {userLocation.lat.toFixed(3)}, {userLocation.lng.toFixed(3)})
                    </option>
                  )}
                  {SRI_LANKA_CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Destination</label>
                <select
                  value={destId}
                  onChange={(e) => {
                    setDestId(e.target.value);
                    setSelectedPresetId('');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-[#111827] cursor-pointer focus:outline-none focus:border-[#E4002B]"
                >
                  {SRI_LANKA_CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Optional Waypoint Stop
              </label>
              <select
                value={waypointId}
                onChange={(e) => setWaypointId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-[#111827] cursor-pointer focus:outline-none focus:border-[#E4002B]"
              >
                <option value="none">Direct Highway / Road Route</option>
                {SRI_LANKA_CITIES.filter((c) => c.id !== originId && c.id !== destId).map((c) => (
                  <option key={c.id} value={c.id}>
                    Via {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Vehicle from Garage
              </label>
              <div className="relative">
                <Car className="w-4 h-4 text-[#E4002B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedVehicle?.id || ''}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-[#111827] cursor-pointer focus:outline-none focus:border-[#E4002B]"
                >
                  {user.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.make} {v.model} ({v.battery_kwh} kWh · {v.efficiency_kwh_per_100km} kWh/100km)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Current SoC & Arrival Reserve Controls */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#111827] mb-1.5">
                  <span>Current Battery SoC (%)</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={startSoc}
                      onChange={(e) => setStartSoc(Math.min(100, Math.max(5, Number(e.target.value) || 5)))}
                      className="w-16 px-2 py-1 rounded-lg bg-white border border-slate-200 text-right font-bold text-[#E4002B] tabular-nums"
                    />
                    <span className="text-[#E4002B] font-bold">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={startSoc}
                  onChange={(e) => setStartSoc(Number(e.target.value))}
                  className="w-full accent-[#E4002B]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#111827] mb-1.5">
                  <span>Minimum Arrival Reserve (%)</span>
                  <span className="text-[#059669] font-bold tabular-nums">{reserveSoc}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={40}
                  value={reserveSoc}
                  onChange={(e) => setReserveSoc(Number(e.target.value))}
                  className="w-full accent-[#10B981]"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#FEF2F2] p-3.5 border border-red-100">
                <div className="text-[11px] font-semibold text-slate-600">Road Distance</div>
                <div className="mt-1 text-xl font-bold text-[#E4002B] tabular-nums">
                  {tripCalculation.distanceKm} km
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200">
                <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#E4002B]" />
                  <span>Drive Time</span>
                </div>
                <div className="mt-1 text-xl font-bold text-[#111827] tabular-nums">
                  {Math.floor(tripCalculation.durationMins / 60)}h {tripCalculation.durationMins % 60}m
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200">
                <div className="text-[11px] font-semibold text-slate-600">Energy Needed</div>
                <div className="mt-1 text-xl font-bold text-[#111827] tabular-nums">
                  {tripCalculation.requiredKwh} kWh
                </div>
              </div>
              <div
                className={`rounded-2xl p-3.5 border ${
                  tripCalculation.deficitKwh > 0
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-[#ECFDF5] border-emerald-200'
                }`}
              >
                <div
                  className={`text-[11px] font-semibold ${
                    tripCalculation.deficitKwh > 0 ? 'text-amber-800' : 'text-emerald-800'
                  }`}
                >
                  Top-Up Needed
                </div>
                <div
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    tripCalculation.deficitKwh > 0 ? 'text-amber-700' : 'text-[#059669]'
                  }`}
                >
                  {tripCalculation.deficitKwh > 0 ? `+${tripCalculation.deficitKwh} kWh` : '0 kWh'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#0D1117] via-[#111827] to-[#1F2937] text-white p-5 space-y-3 shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  Estimated EV vs. Petrol Trip Cost
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                  <Leaf className="w-3.5 h-3.5" />
                  {tripCalculation.co2SavedKg} kg CO₂ saved
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <Zap className="w-3.5 h-3.5 text-[#FF4D6D]" />
                    <span>OREL EV Cost</span>
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums">
                    {formatLkr(tripCalculation.evCostLkr)}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <Fuel className="w-3.5 h-3.5 text-amber-300" />
                    <span>Petrol Car Est.</span>
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums">
                    {formatLkr(tripCalculation.petrolCostLkr)}
                  </div>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between text-sm font-bold text-emerald-300">
                <span>Net Trip Savings</span>
                <span className="tabular-nums">{formatLkr(tripCalculation.savingsLkr)} saved</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          {/* Recommended Charging Stop Highlight Card */}
          {tripCalculation.recommendedStop && (
            <div className="rounded-3xl bg-gradient-to-r from-[#0D1117] via-[#111827] to-[#1F2937] text-white p-5 sm:p-6 shadow-lg border border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <img
                    src={getChargerHardwareImage(tripCalculation.recommendedStop.charger)}
                    alt={tripCalculation.recommendedStop.charger.location_name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-2xl object-cover border border-white/20 shrink-0"
                  />
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FF4D6D]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {tripCalculation.isChargeEnough
                          ? 'Best Optional Corridor Top-Up Stop'
                          : 'Recommended Charging Station On Route'}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold mt-0.5">
                      {tripCalculation.recommendedStop.charger.location_name}
                    </h3>
                    <div className="mt-1 text-xs text-slate-300 flex flex-wrap items-center gap-2">
                      <span>{tripCalculation.recommendedStop.charger.address}</span>
                      <span>·</span>
                      <span className="font-bold text-white">
                        {tripCalculation.recommendedStop.corridorDistKm.toFixed(1)} km from route
                      </span>
                      <span>·</span>
                      <span>{tripCalculation.recommendedStop.charger.max_power_kw} kW</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <StatusBadge status={tripCalculation.recommendedStop.effStatus} compact />
                  {(() => {
                    const ch = tripCalculation.recommendedStop.charger;
                    const rate = Math.min(ch.max_power_kw, selectedVehicle?.max_ac_kw || 22);
                    const neededKwh = Math.max(8, tripCalculation.deficitKwh || 12);
                    const estMins = Math.round((neededKwh / Math.max(1, rate)) * 60);
                    return (
                      <a
                        href={getGoogleMapsDirectionsUrl(ch.lat, ch.lng, userLocation)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>
                          Get Directions · +{neededKwh} kWh (~{estMins}m)
                        </span>
                      </a>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          <SriLankaMap
            chargers={chargers}
            routeWaypoints={tripCalculation.routeWaypoints}
            highlightChargerIds={tripCalculation.corridorChargers.map((c) => c.charger.charger_id)}
            userLocation={userLocation}
            onSelectCharger={(ch) => {
              onSelectChargerForCharge(ch.charger_id);
              onNavigate('explore');
            }}
            className="h-[420px] w-full rounded-3xl shadow-md border border-slate-200"
          />

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#111827] flex items-center gap-2">
                  <BatteryCharging className="w-4 h-4 text-[#E4002B]" />
                  <span>
                    Nearby Chargers Along Route ({tripCalculation.corridorChargers.length})
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Live Firestore OREL EV hubs within 40 km of your road route.
                </p>
              </div>
            </div>

            {tripCalculation.corridorChargers.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600">
                No OREL EV chargers registered within 40 km of this exact highway segment yet. You
                can onboard a partner station via Connect OCPP or view all stations in Explore.
              </div>
            ) : (
              <div className="space-y-3">
                {tripCalculation.corridorChargers.map(({ charger, corridorDistKm, effStatus }) => {
                  const chargeRate = Math.min(charger.max_power_kw, selectedVehicle?.max_ac_kw || 22);
                  const stopKwh = Math.max(8, tripCalculation.deficitKwh || 12);
                  const estStopMins = Math.round((stopKwh / Math.max(1, chargeRate)) * 60);
                  const isRecommended =
                    tripCalculation.recommendedStop?.charger.charger_id === charger.charger_id;

                  return (
                    <div
                      key={charger.charger_id}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isRecommended
                          ? 'border-[#E4002B] bg-[#FEF2F2]/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={getChargerHardwareImage(charger)}
                          alt={charger.location_name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#111827]">
                              {charger.location_name}
                            </span>
                            <StatusBadge status={effStatus} compact />
                            {isRecommended && (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#E4002B] text-white text-[10px] font-bold">
                                Recommended
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-slate-600 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <MapPin className="w-3 h-3 text-[#E4002B]" />
                              {corridorDistKm.toFixed(1)} km from road
                            </span>
                            <span>·</span>
                            <span>
                              {charger.max_power_kw} kW ({charger.connector_type})
                            </span>
                            <span>·</span>
                            <span className="font-bold text-[#E4002B]">
                              Est. +{stopKwh} kWh in ~{estStopMins} min
                            </span>
                          </div>
                        </div>
                      </div>

                      <a
                        href={getGoogleMapsDirectionsUrl(charger.lat, charger.lng, userLocation)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold whitespace-nowrap transition-colors shrink-0"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Get Directions</span>
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
