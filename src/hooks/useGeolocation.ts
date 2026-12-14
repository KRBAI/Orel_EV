import { useCallback, useEffect, useRef, useState } from 'react';

export interface GpsCoordinates {
  lat: number;
  lng: number;
  accuracy?: number;
  updatedAt: number;
}

export type GpsStatus = 'idle' | 'locating' | 'granted' | 'denied' | 'unavailable' | 'error';

const GPS_CACHE_KEY = 'orel_ev_last_gps_v1';

function loadCachedGps(): GpsCoordinates | null {
  try {
    const raw = sessionStorage.getItem(GPS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GpsCoordinates;
    if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function useGeolocation() {
  const [userLocation, setUserLocation] = useState<GpsCoordinates | null>(() => loadCachedGps());
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return 'unavailable';
    return loadCachedGps() ? 'granted' : 'idle';
  });
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const handleSuccess = useCallback((pos: GeolocationPosition) => {
    const next: GpsCoordinates = {
      lat: Number(pos.coords.latitude.toFixed(6)),
      lng: Number(pos.coords.longitude.toFixed(6)),
      accuracy: Math.round(pos.coords.accuracy),
      updatedAt: Date.now(),
    };
    setUserLocation(next);
    setGpsStatus('granted');
    setGpsError(null);
    try {
      sessionStorage.setItem(GPS_CACHE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const handleError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setGpsStatus('denied');
      setGpsError('Location permission denied. Enable GPS in your browser settings.');
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setGpsStatus('error');
      setGpsError('GPS signal unavailable right now.');
    } else {
      setGpsStatus('error');
      setGpsError('GPS request timed out. Try refreshing location.');
    }
  }, []);

  const startWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    if (watchIdRef.current !== null) return;

    watchIdRef.current = navigator.geolocation.watchPosition(handleSuccess, () => {}, {
      enableHighAccuracy: true,
      maximumAge: 30000,
      timeout: 15000,
    });
  }, [handleSuccess]);

  const requestGpsLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      setGpsError('Geolocation is not supported by this browser.');
      return;
    }

    setGpsStatus((prev) => (prev === 'granted' ? 'granted' : 'locating'));
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handleSuccess(pos);
        startWatch();
      },
      (err) => {
        handleError(err);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  }, [handleError, handleSuccess, startWatch]);

  useEffect(() => {
    requestGpsLocation();
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [requestGpsLocation]);

  return {
    userLocation,
    gpsStatus,
    gpsError,
    requestGpsLocation,
  };
}
