import { Charger, ChargerStatus } from '../types/orel';

export function getHeartbeatAgeSeconds(lastUpdatedIso: string): number {
  const ts = Date.parse(lastUpdatedIso);
  if (Number.isNaN(ts)) return 999999;
  return Math.max(0, Math.floor((Date.now() - ts) / 1000));
}

export function formatHeartbeatAge(secs: number): string {
  if (secs < 60) return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

/**
 * Evaluates live charger effective status directly from Firestore charger telemetry.
 */
export function getEffectiveStatus(charger: Charger, _nowMs?: number): ChargerStatus {
  if (charger.error_code && charger.error_code !== 'NoError') {
    return 'Faulted';
  }
  if (charger.status === 'Faulted') {
    return 'Faulted';
  }
  if (charger.status === 'Unavailable') {
    return 'Offline';
  }
  if (!charger.connected && charger.status !== 'Charging') {
    return 'Offline';
  }
  return charger.status || 'Available';
}

export function formatCurrentAmps(amps: number): string {
  if (amps < 1.0 && amps > 0) {
    return `${amps.toFixed(4)} A`;
  }
  return `${amps.toFixed(1)} A`;
}

export function formatPowerSmart(kw: number, isSocket = false): { value: string; unit: string; full: string } {
  if (isSocket || (kw > 0 && kw < 0.1)) {
    const watts = kw * 1000;
    if (watts < 1000) {
      return { value: watts.toFixed(1), unit: 'W', full: `${watts.toFixed(1)} W` };
    }
  }
  const decimals = kw > 0 && kw < 1 ? 4 : 1;
  return { value: kw.toFixed(decimals), unit: 'kW', full: `${kw.toFixed(decimals)} kW` };
}

export function formatLkr(amount: number): string {
  return `LKR ${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatLkrDecimal(amount: number): string {
  return `LKR ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDurationHms(totalSecs: number): string {
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = Math.floor(totalSecs % 60);
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function distancePointToRouteKm(lat: number, lng: number, route: [number, number][]): number {
  if (route.length === 0) return 999;
  let minKm = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = haversineKm(lat, lng, route[i][0], route[i][1]);
    if (d < minKm) minKm = d;
    if (i < route.length - 1) {
      const midLat = (route[i][0] + route[i + 1][0]) / 2;
      const midLng = (route[i][1] + route[i + 1][1]) / 2;
      const dMid = haversineKm(lat, lng, midLat, midLng);
      if (dMid < minKm) minKm = dMid;
    }
  }
  return minKm;
}

export function getChargerHardwareImage(charger: Charger): string {
  if (charger.charger_id.includes('socket') || charger.model.includes('BL0937')) {
    return '/src/assets/images/hw_smart_socket_13a_1796054447190.jpg';
  }
  if (charger.model.includes('C3') || charger.vendor.includes('QC1070')) {
    return '/src/assets/images/hw_retrofit_esp32_1796054446828.jpg';
  }
  if (charger.max_power_kw >= 20 || charger.model.toLowerCase().includes('22')) {
    return '/src/assets/images/hw_fastac_22kw_1796054448103.jpg';
  }
  return '/src/assets/images/hw_wallbox_7kw_1796054447009.jpg';
}

export function getGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  origin?: { lat: number; lng: number } | null
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destLat},${destLng}`,
    travelmode: 'driving',
  });
  if (origin) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

