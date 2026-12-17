import React, { createContext, useContext, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';

const BUILD_TIME_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

interface GoogleMapsConfigContextValue {
  apiKey: string;
  hasGoogleMapsKey: boolean;
  configResolved: boolean;
}

const GoogleMapsConfigContext = createContext<GoogleMapsConfigContextValue>({
  apiKey: BUILD_TIME_MAPS_KEY,
  hasGoogleMapsKey: Boolean(BUILD_TIME_MAPS_KEY),
  configResolved: Boolean(BUILD_TIME_MAPS_KEY),
});

export function useGoogleMapsConfig(): GoogleMapsConfigContextValue {
  return useContext(GoogleMapsConfigContext);
}

/**
 * Single root-level Google Maps APIProvider so interactive location pickers
 * and the researcher radar map share one loaded Google Maps JS instance
 * without mounting conflicting script loaders. Also checks `/api/public-config`
 * at runtime when no Vite build-time key is present.
 */
export const GoogleMapsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [apiKey, setApiKey] = useState(BUILD_TIME_MAPS_KEY);
  const [configResolved, setConfigResolved] = useState(Boolean(BUILD_TIME_MAPS_KEY));

  useEffect(() => {
    if (BUILD_TIME_MAPS_KEY) return;
    let active = true;
    fetch('/api/public-config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { googleMapsApiKey?: string } | null) => {
        if (!active) return;
        const runtimeKey = typeof data?.googleMapsApiKey === 'string' ? data.googleMapsApiKey.trim() : '';
        if (runtimeKey) {
          setApiKey(runtimeKey);
        }
        setConfigResolved(true);
      })
      .catch(() => {
        if (active) setConfigResolved(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasGoogleMapsKey = Boolean(apiKey);

  return (
    <GoogleMapsConfigContext.Provider value={{ apiKey, hasGoogleMapsKey, configResolved }}>
      {hasGoogleMapsKey ? (
        <APIProvider
          apiKey={apiKey}
          libraries={['marker']}
          language="id"
          region="ID"
        >
          {children}
        </APIProvider>
      ) : (
        children
      )}
    </GoogleMapsConfigContext.Provider>
  );
};
