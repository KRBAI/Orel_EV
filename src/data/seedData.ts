import { EVVehicle } from '../types/orel';

export const DEFAULT_EV_CATALOG: EVVehicle[] = [
  {
    id: 'veh_1',
    make: 'Tesla',
    model: 'Roadster',
    battery_kwh: 80.3,
    max_ac_kw: 22.0,
    connector: 'Type 2 AC',
    efficiency_kwh_per_100km: 16.5,
    is_default: true,
  },
  {
    id: 'veh_2',
    make: 'BYD',
    model: 'Atto 3 Extended',
    battery_kwh: 60.4,
    max_ac_kw: 11.0,
    connector: 'Type 2 AC',
    efficiency_kwh_per_100km: 15.8,
    is_default: false,
  },
  {
    id: 'veh_3',
    make: 'BYD',
    model: 'Dolphin Dynamic',
    battery_kwh: 44.9,
    max_ac_kw: 7.0,
    connector: 'Type 2 AC',
    efficiency_kwh_per_100km: 14.2,
    is_default: false,
  },
  {
    id: 'veh_4',
    make: 'Nissan',
    model: 'Leaf 40 kWh',
    battery_kwh: 40.0,
    max_ac_kw: 6.6,
    connector: 'Type 1 / Type 2',
    efficiency_kwh_per_100km: 16.0,
    is_default: false,
  },
  {
    id: 'veh_5',
    make: 'MG',
    model: 'ZS EV',
    battery_kwh: 51.1,
    max_ac_kw: 11.0,
    connector: 'Type 2 AC',
    efficiency_kwh_per_100km: 17.2,
    is_default: false,
  },
  {
    id: 'veh_6',
    make: 'OREL',
    model: 'E-Tuk 3-Wheeler',
    battery_kwh: 7.5,
    max_ac_kw: 3.0,
    connector: '13A Smart Socket (2W/3W)',
    efficiency_kwh_per_100km: 6.2,
    is_default: false,
  },
  {
    id: 'veh_7',
    make: 'Yadea / TailG',
    model: 'Electric Motorbike',
    battery_kwh: 3.2,
    max_ac_kw: 1.5,
    connector: '13A Smart Socket (2W/3W)',
    efficiency_kwh_per_100km: 3.1,
    is_default: false,
  },
];

export interface TripCity {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export const SRI_LANKA_CITIES: TripCity[] = [
  { id: 'colombo', name: 'Colombo (Port City)', lat: 6.9271, lng: 79.8428 },
  { id: 'meegoda', name: 'Meegoda (OREL IT Park)', lat: 6.8685, lng: 80.0642 },
  { id: 'dehiwala', name: 'Dehiwala (KDU)', lat: 6.8178, lng: 79.8899 },
  { id: 'kandy', name: 'Kandy', lat: 7.2936, lng: 80.635 },
  { id: 'galle', name: 'Galle', lat: 6.0329, lng: 80.2168 },
  { id: 'matara', name: 'Matara', lat: 5.9549, lng: 80.555 },
  { id: 'nuwara_eliya', name: 'Nuwara Eliya', lat: 6.9708, lng: 80.7661 },
  { id: 'ella', name: 'Ella', lat: 6.8667, lng: 81.0466 },
  { id: 'jaffna', name: 'Jaffna', lat: 9.6615, lng: 80.0255 },
];

export interface TripPreset {
  id: string;
  label: string;
  originId: string;
  destinationId: string;
  waypoints: [number, number][];
  distanceKm: number;
}

export const TRIP_PRESETS: TripPreset[] = [
  {
    id: 'colombo-kandy',
    label: 'Colombo → Kandy',
    originId: 'colombo',
    destinationId: 'kandy',
    distanceKm: 118,
    waypoints: [
      [6.9271, 79.8428],
      [6.985, 79.94],
      [7.152, 80.16],
      [7.248, 80.348],
      [7.2936, 80.635],
    ],
  },
  {
    id: 'colombo-galle',
    label: 'Colombo → Galle / Matara',
    originId: 'colombo',
    destinationId: 'matara',
    distanceKm: 158,
    waypoints: [
      [6.9271, 79.8428],
      [6.8178, 79.8899],
      [6.585, 79.96],
      [6.0329, 80.2168],
      [5.9549, 80.555],
    ],
  },
  {
    id: 'colombo-ella',
    label: 'Colombo → Ella',
    originId: 'colombo',
    destinationId: 'ella',
    distanceKm: 230,
    waypoints: [
      [6.9271, 79.8428],
      [6.8685, 80.0642],
      [6.6828, 80.3992],
      [6.768, 80.79],
      [6.8667, 81.0466],
    ],
  },
  {
    id: 'meegoda-nuwara',
    label: 'Meegoda → Nuwara Eliya',
    originId: 'meegoda',
    destinationId: 'nuwara_eliya',
    distanceKm: 146,
    waypoints: [
      [6.8685, 80.0642],
      [6.95, 80.22],
      [7.02, 80.42],
      [6.98, 80.62],
      [6.9708, 80.7661],
    ],
  },
  {
    id: 'colombo-jaffna',
    label: 'Colombo → Jaffna',
    originId: 'colombo',
    destinationId: 'jaffna',
    distanceKm: 398,
    waypoints: [
      [6.9271, 79.8428],
      [7.486, 80.362],
      [8.3114, 80.4037],
      [8.7542, 80.4982],
      [9.6615, 80.0255],
    ],
  },
];
