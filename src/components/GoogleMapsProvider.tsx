import React, { createContext, useContext } from 'react';

interface GoogleMapsConfigContextValue {
  apiKey: string;
  hasGoogleMapsKey: boolean;
  configResolved: boolean;
}

const DEFAULT_FREE_MAPS_CONFIG: GoogleMapsConfigContextValue = {
  apiKey: '',
  hasGoogleMapsKey: false,
  configResolved: true,
};

const GoogleMapsConfigContext = createContext<GoogleMapsConfigContextValue>(DEFAULT_FREE_MAPS_CONFIG);

export function useGoogleMapsConfig(): GoogleMapsConfigContextValue {
  return useContext(GoogleMapsConfigContext);
}

/**
 * Lightweight passthrough kept for tree compatibility.
 * The app now uses free, zero-quota satellite & street maps (Esri World Imagery +
 * place labels overlay and OpenStreetMap + Nominatim search) so no Google Maps
 * JS script, API key, or billing configuration is required.
 */
export const GoogleMapsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <GoogleMapsConfigContext.Provider value={DEFAULT_FREE_MAPS_CONFIG}>
      {children}
    </GoogleMapsConfigContext.Provider>
  );
};
