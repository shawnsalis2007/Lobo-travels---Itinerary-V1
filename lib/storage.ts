import { useSyncExternalStore } from 'react';
import { Itinerary, Hotel, Destination, Attraction, VehicleOption, AppSettings, FleetVehicle, Driver, OperationalBooking, OperationalBookingStatus } from '@/types';
import {
  DEFAULT_SETTINGS,
  INITIAL_VEHICLES,
  INITIAL_DESTINATIONS,
  INITIAL_ATTRACTIONS,
  INITIAL_HOTELS,
  INITIAL_ITINERARIES,
  INITIAL_FLEET,
  INITIAL_DRIVERS,
  INITIAL_OPERATIONAL_BOOKINGS
} from './mock-data';
import { getAttractionImage } from './catalog-data';

const STORAGE_KEYS = {
  SETTINGS: 'lobo_settings_v1',
  VEHICLES: 'lobo_vehicles_v1',
  DESTINATIONS: 'lobo_destinations_v9',
  ATTRACTIONS: 'lobo_attractions_v13',
  HOTELS: 'lobo_hotels_v1',
  ITINERARIES: 'lobo_itineraries_v3',
  NEXT_REF: 'lobo_next_ref_v1',
  FLEET: 'lobo_fleet_v1',
  DRIVERS: 'lobo_drivers_v1',
  BOOKINGS: 'lobo_bookings_v1',
  DELETED_DESTS: 'lobo_deleted_destinations_v1',
  DELETED_ATTS: 'lobo_deleted_attractions_v1',
  DELETED_FLEET: 'lobo_deleted_fleet_v1',
};

export function getDeletedFleet(): Set<string> {
  const list = getStorageItem<string[]>(STORAGE_KEYS.DELETED_FLEET, []);
  return new Set(Array.isArray(list) ? list.map(s => s.toLowerCase().trim()) : []);
}

export function recordDeletedFleet(id: string): void {
  const set = getDeletedFleet();
  set.add(id.toLowerCase().trim());
  try {
    localStorage.setItem(STORAGE_KEYS.DELETED_FLEET, JSON.stringify(Array.from(set)));
  } catch (_) {}
}

export function unrecordDeletedFleet(id: string): void {
  const set = getDeletedFleet();
  if (set.delete(id.toLowerCase().trim())) {
    try {
      localStorage.setItem(STORAGE_KEYS.DELETED_FLEET, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }
}

export function getDeletedDestinations(): Set<string> {
  const list = getStorageItem<string[]>(STORAGE_KEYS.DELETED_DESTS, []);
  return new Set(Array.isArray(list) ? list.map(s => s.toLowerCase().trim()) : []);
}

export function recordDeletedDestination(id: string): void {
  const set = getDeletedDestinations();
  set.add(id.toLowerCase().trim());
  try {
    localStorage.setItem(STORAGE_KEYS.DELETED_DESTS, JSON.stringify(Array.from(set)));
  } catch (_) {}
}

export function unrecordDeletedDestination(id: string): void {
  const set = getDeletedDestinations();
  if (set.delete(id.toLowerCase().trim())) {
    try {
      localStorage.setItem(STORAGE_KEYS.DELETED_DESTS, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }
}

export function getDeletedAttractions(): Set<string> {
  const list = getStorageItem<string[]>(STORAGE_KEYS.DELETED_ATTS, []);
  return new Set(Array.isArray(list) ? list.map(s => s.toLowerCase().trim()) : []);
}

export function recordDeletedAttraction(id: string): void {
  const set = getDeletedAttractions();
  set.add(id.toLowerCase().trim());
  try {
    localStorage.setItem(STORAGE_KEYS.DELETED_ATTS, JSON.stringify(Array.from(set)));
  } catch (_) {}
}

export function unrecordDeletedAttraction(id: string): void {
  const set = getDeletedAttractions();
  if (set.delete(id.toLowerCase().trim())) {
    try {
      localStorage.setItem(STORAGE_KEYS.DELETED_ATTS, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }
}

// In-memory cache for synchronous snapshots
let isInitialized = false;
let itinerariesCache: Itinerary[] | null = null;
let hotelsCache: Hotel[] | null = null;
let destinationsCache: Destination[] | null = null;
let attractionsCache: Attraction[] | null = null;
let vehiclesCache: VehicleOption[] | null = null;
let settingsCache: AppSettings | null = null;
let fleetCache: FleetVehicle[] | null = null;
let driversCache: Driver[] | null = null;
let bookingsCache: OperationalBooking[] | null = null;

function getStorageItem<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    console.error(`Error reading ${key} from storage`, e);
    return fallback;
  }
}

// Sanitizes raw or partially initialized settings by deep-merging with DEFAULT_SETTINGS
export function sanitizeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS, connectedCalendars: [] };
  }
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    companyName: raw.companyName || DEFAULT_SETTINGS.companyName,
    tagline: raw.tagline !== undefined ? raw.tagline : DEFAULT_SETTINGS.tagline,
    logoUrl: (raw.logoUrl && !raw.logoUrl.includes('github.com/VensonLobo')) ? raw.logoUrl : DEFAULT_SETTINGS.logoUrl,
    phones: Array.isArray(raw.phones) && raw.phones.length > 0 ? raw.phones : [...DEFAULT_SETTINGS.phones],
    email: raw.email || DEFAULT_SETTINGS.email,
    address: raw.address !== undefined ? raw.address : DEFAULT_SETTINGS.address,
    website: raw.website !== undefined ? raw.website : DEFAULT_SETTINGS.website,
    referencePrefix: raw.referencePrefix || DEFAULT_SETTINGS.referencePrefix,
    nextReferenceSequence: typeof raw.nextReferenceSequence === 'number' ? raw.nextReferenceSequence : DEFAULT_SETTINGS.nextReferenceSequence,
    voucherTerms: raw.voucherTerms !== undefined ? raw.voucherTerms : DEFAULT_SETTINGS.voucherTerms,
    defaultInclusions: Array.isArray(raw.defaultInclusions) && raw.defaultInclusions.length > 0 ? raw.defaultInclusions : [...DEFAULT_SETTINGS.defaultInclusions],
    defaultExclusions: Array.isArray(raw.defaultExclusions) && raw.defaultExclusions.length > 0 ? raw.defaultExclusions : [...DEFAULT_SETTINGS.defaultExclusions],
    brandColorPrimary: raw.brandColorPrimary || DEFAULT_SETTINGS.brandColorPrimary,
    brandColorSecondary: raw.brandColorSecondary || DEFAULT_SETTINGS.brandColorSecondary,
    brandColorAccent: raw.brandColorAccent || DEFAULT_SETTINGS.brandColorAccent,
    connectedCalendars: Array.isArray(raw.connectedCalendars) ? raw.connectedCalendars : []
  };
}

let isRefreshing = false;

function refreshAllCaches(): void {
  if (typeof window === 'undefined') return;
  if (isRefreshing) return;
  isRefreshing = true;

  try {
    try {
      localStorage.removeItem('lobo_destinations_v2');
      localStorage.removeItem('lobo_destinations_v3');
      localStorage.removeItem('lobo_destinations_v4');
      localStorage.removeItem('lobo_destinations_v5');
      localStorage.removeItem('lobo_destinations_v6');
      localStorage.removeItem('lobo_attractions_v2');
      localStorage.removeItem('lobo_attractions_v3');
      localStorage.removeItem('lobo_attractions_v7');
      localStorage.removeItem('lobo_attractions_v8');
      localStorage.removeItem('lobo_attractions_v9');
      localStorage.removeItem('lobo_attractions_v10');
    } catch (_) {}
    
    // Load itineraries v3 with fallback to v2 or INITIAL_ITINERARIES
    let loadedItins = getStorageItem<Itinerary[] | null>(STORAGE_KEYS.ITINERARIES, null);
    if (!loadedItins) {
      const v2 = getStorageItem<Itinerary[] | null>('lobo_itineraries_v2', null);
      if (v2 && Array.isArray(v2)) {
        // Sanitize v2 itineraries by clearing unmapped dummy day images
        loadedItins = v2.map(itin => ({
          ...itin,
          days: itin.days.map(d => ({
            ...d,
            images: []
          }))
        }));
      } else {
        loadedItins = INITIAL_ITINERARIES;
      }
      try {
        localStorage.setItem(STORAGE_KEYS.ITINERARIES, JSON.stringify(loadedItins));
      } catch (_) {}
    }
    itinerariesCache = loadedItins;

    // Auto-merge newly loaded hotels catalog
    const storedHotels = getStorageItem<Hotel[]>(STORAGE_KEYS.HOTELS, []);
    const hotelMap = new Map<string, Hotel>();
    // 1. Initial canonical hotels present as baseline
    INITIAL_HOTELS.forEach(h => hotelMap.set(h.id.toLowerCase(), h));
    // 2. User edits and custom hotels take precedence
    if (Array.isArray(storedHotels)) {
      storedHotels.forEach(h => {
        hotelMap.set(h.id.toLowerCase(), h);
      });
    }
    hotelsCache = Array.from(hotelMap.values());
    try {
      localStorage.setItem(STORAGE_KEYS.HOTELS, JSON.stringify(hotelsCache));
    } catch (_) {}

    // Auto-merge newly loaded destinations catalog
    const storedDests = getStorageItem<Destination[]>(STORAGE_KEYS.DESTINATIONS, []);
    const deletedDests = getDeletedDestinations();
    const destMap = new Map<string, Destination>();

    // 1. Initial canonical destinations as baseline (excluding deleted and standalone kempty-falls)
    INITIAL_DESTINATIONS.forEach(d => {
      const lowerId = d.id.toLowerCase();
      if (!deletedDests.has(lowerId) && lowerId !== 'kempty-falls') {
        destMap.set(lowerId, d);
      }
    });

    // 2. User edits and custom destinations take precedence (excluding deleted and standalone kempty-falls)
    if (Array.isArray(storedDests)) {
      storedDests.forEach(d => {
        const lowerName = (d.name || '').toLowerCase();
        const lowerId = (d.id || '').toLowerCase();
        if ((lowerName.includes('dalhousie') && lowerName.includes('mcleodganj')) || lowerId === 'dalhousie-mcleodganj') {
          return; // Remove obsolete combined entry
        }
        if (deletedDests.has(lowerId) || lowerId === 'kempty-falls' || lowerName === 'kempty falls') {
          return; // Strictly exclude deleted or duplicate kempty-falls destination
        }
        destMap.set(lowerId, d);
      });
    }

    // Strictly ensure kempty-falls standalone destination is purged
    destMap.delete('kempty-falls');

    // Ensure Mussoorie gallery has the clean high-resolution photo
    const kemptyCleanUrl = 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Kempty_Waterfalls.jpg/1280px-Kempty_Waterfalls.jpg';
    const mussoorieD = destMap.get('mussoorie');
    if (mussoorieD && (!mussoorieD.gallery || mussoorieD.gallery.length === 0)) {
      mussoorieD.gallery = [kemptyCleanUrl];
    }
    destinationsCache = Array.from(destMap.values());
    try {
      localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(destinationsCache));
    } catch (_) {}

    // Auto-merge newly loaded attractions catalog
    const storedAtts = getStorageItem<Attraction[]>(STORAGE_KEYS.ATTRACTIONS, []);
    const deletedAtts = getDeletedAttractions();
    const attMap = new Map<string, Attraction>();

    // 1. Initial canonical attractions as baseline (excluding deleted)
    INITIAL_ATTRACTIONS.forEach(a => {
      const lowerId = a.id.toLowerCase();
      if (!deletedAtts.has(lowerId)) {
        const overrideImg = getAttractionImage(a.name, a.image) || getAttractionImage(a.id, a.image);
        attMap.set(lowerId, { ...a, image: overrideImg || a.image });
      }
    });

    // 2. User edits and custom attractions take precedence (excluding deleted)
    if (Array.isArray(storedAtts)) {
      storedAtts.forEach(a => {
        const lowerId = a.id.toLowerCase();
        if (!deletedAtts.has(lowerId)) {
          attMap.set(lowerId, a);
        }
      });
    }

    // 3. Re-apply canonical attraction overrides only if an attraction has no image or has a known broken URL
    attMap.forEach((att, key) => {
      const isBroken = !att.image || 
        att.image.includes('googleusercontent.com') || 
        att.image.includes('photo-1600100397608-f010f44383a1');
      if (isBroken) {
        const overrideImg = getAttractionImage(att.name, att.image) || getAttractionImage(att.id, att.image);
        if (overrideImg) {
          attMap.set(key, { ...att, image: overrideImg });
        }
      }
    });

    // Ensure Kempty Falls is correctly mapped under Mussoorie
    const kemptyAtt = attMap.get('mussoorie-kempty-falls');
    if (kemptyAtt) {
      kemptyAtt.destinationId = 'mussoorie';
      kemptyAtt.destinationName = 'Mussoorie';
      kemptyAtt.name = 'Kempty Falls';
      kemptyAtt.image = kemptyCleanUrl;
    }

    attractionsCache = Array.from(attMap.values());
    try {
      localStorage.setItem(STORAGE_KEYS.ATTRACTIONS, JSON.stringify(attractionsCache));
    } catch (_) {}

    vehiclesCache = getStorageItem<VehicleOption[]>(STORAGE_KEYS.VEHICLES, INITIAL_VEHICLES);
    const rawSettings = getStorageItem<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    settingsCache = sanitizeSettings(rawSettings);
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settingsCache));
    } catch (_) {}
    const deletedFleet = getDeletedFleet();
    const rawFleet = getStorageItem<FleetVehicle[]>(STORAGE_KEYS.FLEET, INITIAL_FLEET);
    fleetCache = Array.isArray(rawFleet) ? rawFleet.filter(v => !deletedFleet.has(v.id.toLowerCase().trim())) : [];
    driversCache = getStorageItem<Driver[]>(STORAGE_KEYS.DRIVERS, INITIAL_DRIVERS);
    bookingsCache = getStorageItem<OperationalBooking[]>(STORAGE_KEYS.BOOKINGS, INITIAL_OPERATIONAL_BOOKINGS);
    isInitialized = true;
  } finally {
    isRefreshing = false;
  }
}

// Convert Itinerary Ref (e.g. LT-2026-0001) to Voucher Ref (LTV-2026-0001)
export function getVoucherReferenceNumber(itineraryRef: string): string {
  if (!itineraryRef) return 'LTV-2026-0001';
  if (itineraryRef.startsWith('LT-')) {
    return itineraryRef.replace(/^LT-/, 'LTV-');
  }
  if (itineraryRef.startsWith('LT')) {
    return itineraryRef.replace(/^LT/, 'LTV');
  }
  return `LTV-${itineraryRef}`;
}

function setStorageItem<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    switch (key) {
      case STORAGE_KEYS.SETTINGS: settingsCache = sanitizeSettings(value as Partial<AppSettings>); break;
      case STORAGE_KEYS.VEHICLES: vehiclesCache = value as VehicleOption[]; break;
      case STORAGE_KEYS.DESTINATIONS: destinationsCache = value as Destination[]; break;
      case STORAGE_KEYS.ATTRACTIONS: attractionsCache = value as Attraction[]; break;
      case STORAGE_KEYS.HOTELS: hotelsCache = value as Hotel[]; break;
      case STORAGE_KEYS.ITINERARIES: itinerariesCache = value as Itinerary[]; break;
      case STORAGE_KEYS.FLEET: fleetCache = value as FleetVehicle[]; break;
      case STORAGE_KEYS.DRIVERS: driversCache = value as Driver[]; break;
      case STORAGE_KEYS.BOOKINGS: bookingsCache = value as OperationalBooking[]; break;
    }
    window.dispatchEvent(new Event('lobo_storage_updated'));
  } catch (e) {
    console.error(`Error saving ${key} to storage`, e);
  }
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleUpdate = () => {
    refreshAllCaches();
    callback();
  };

  window.addEventListener('lobo_storage_updated', handleUpdate);
  window.addEventListener('storage', handleUpdate);

  return () => {
    window.removeEventListener('lobo_storage_updated', handleUpdate);
    window.removeEventListener('storage', handleUpdate);
  };
}

// React useSyncExternalStore Hooks (Guarantees zero SSR hydration mismatches)
export function useItineraries(): Itinerary[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(itinerariesCache) ? itinerariesCache : INITIAL_ITINERARIES;
    },
    () => INITIAL_ITINERARIES
  );
}

export function useHotels(): Hotel[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(hotelsCache) ? hotelsCache : INITIAL_HOTELS;
    },
    () => INITIAL_HOTELS
  );
}

export function useDestinations(): Destination[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(destinationsCache) ? destinationsCache : INITIAL_DESTINATIONS;
    },
    () => INITIAL_DESTINATIONS
  );
}

export function useAttractions(): Attraction[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(attractionsCache) ? attractionsCache : INITIAL_ATTRACTIONS;
    },
    () => INITIAL_ATTRACTIONS
  );
}

export function useVehicles(): VehicleOption[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(vehiclesCache) ? vehiclesCache : INITIAL_VEHICLES;
    },
    () => INITIAL_VEHICLES
  );
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return settingsCache || DEFAULT_SETTINGS;
    },
    () => DEFAULT_SETTINGS
  );
}

// Standard synchronous getters (fallbacks)
export function getSettings(): AppSettings {
  if (settingsCache) return settingsCache;
  const rawSettings = getStorageItem<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  settingsCache = sanitizeSettings(rawSettings);
  return settingsCache;
}

export function saveSettings(settings: AppSettings): void {
  const sanitized = sanitizeSettings(settings);
  setStorageItem(STORAGE_KEYS.SETTINGS, sanitized);
  if (typeof window !== 'undefined') {
    fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitized)
    }).catch(err => console.error('[Storage] Error persisting settings to cloud DB:', err));
  }
}

export async function saveSettingsAsync(settings: AppSettings): Promise<{ success: boolean; settings?: AppSettings; error?: string }> {
  const sanitized = sanitizeSettings(settings);
  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify(sanitized)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save settings to database' };
    }
    const saved = sanitizeSettings(data.settings || sanitized);
    settingsCache = saved;
    setStorageItem(STORAGE_KEYS.SETTINGS, saved);
    notifySyncStatus('synced');
    return { success: true, settings: saved };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

// Vehicles
export function getVehicles(): VehicleOption[] {
  return getStorageItem<VehicleOption[]>(STORAGE_KEYS.VEHICLES, INITIAL_VEHICLES);
}

export function saveVehicles(vehicles: VehicleOption[]): void {
  setStorageItem(STORAGE_KEYS.VEHICLES, vehicles);
}

// Destinations
export function getDestinations(): Destination[] {
  return getStorageItem<Destination[]>(STORAGE_KEYS.DESTINATIONS, INITIAL_DESTINATIONS);
}

export function saveDestination(destination: Destination): void {
  unrecordDeletedDestination(destination.id);
  const current = getDestinations();
  const index = current.findIndex(d => d.id.toLowerCase() === destination.id.toLowerCase());
  let updated: Destination[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = destination;
  } else {
    updated = [destination, ...current];
  }
  setStorageItem(STORAGE_KEYS.DESTINATIONS, updated);
  if (typeof window !== 'undefined') {
    fetch('/api/destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'destination', data: destination })
    }).catch(err => console.error('[Storage] Error persisting destination to cloud DB:', err));
  }
}

export async function saveDestinationAsync(destination: Destination): Promise<{ success: boolean; item?: Destination; error?: string }> {
  unrecordDeletedDestination(destination.id);
  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/destinations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify({ type: 'destination', data: destination })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save destination to database' };
    }
    const saved = (data.item || destination) as Destination;
    const current = getDestinations();
    const index = current.findIndex(d => d.id.toLowerCase() === saved.id.toLowerCase());
    let updated: Destination[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = saved;
    } else {
      updated = [saved, ...current];
    }
    destinationsCache = updated;
    setStorageItem(STORAGE_KEYS.DESTINATIONS, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true, item: saved };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export function deleteDestination(id: string): void {
  const current = getDestinations();
  const lowerId = id.toLowerCase().trim();

  // Record tombstone so refreshAllCaches does not resurrect deleted destination
  recordDeletedDestination(lowerId);

  // Remove from destinations
  const updatedDests = current.filter(d => d.id.toLowerCase() !== lowerId && d.name.toLowerCase() !== lowerId);
  setStorageItem(STORAGE_KEYS.DESTINATIONS, updatedDests);

  // Cascade delete any attractions belonging to this destination locally
  const currentAtts = getAttractions();
  const updatedAtts = currentAtts.filter(a => a.destinationId?.toLowerCase() !== lowerId && a.destinationName?.toLowerCase() !== lowerId);
  setStorageItem(STORAGE_KEYS.ATTRACTIONS, updatedAtts);

  if (typeof window !== 'undefined') {
    fetch(`/api/destinations?id=${encodeURIComponent(id)}&type=destination`, {
      method: 'DELETE'
    }).catch(err => console.error('[Storage] Error deleting destination in cloud DB:', err));
  }
}

export async function deleteDestinationAsync(id: string): Promise<{ success: boolean; error?: string }> {
  const lowerId = id.toLowerCase().trim();
  recordDeletedDestination(lowerId);

  try {
    notifySyncStatus('syncing');
    const res = await fetch(`/api/destinations?id=${encodeURIComponent(id)}&type=destination`, {
      method: 'DELETE',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to delete destination from database' };
    }
    const current = getDestinations();
    const updatedDests = current.filter(d => d.id.toLowerCase() !== lowerId && d.name.toLowerCase() !== lowerId);
    destinationsCache = updatedDests;
    setStorageItem(STORAGE_KEYS.DESTINATIONS, updatedDests);

    const currentAtts = getAttractions();
    const updatedAtts = currentAtts.filter(a => a.destinationId?.toLowerCase() !== lowerId && a.destinationName?.toLowerCase() !== lowerId);
    attractionsCache = updatedAtts;
    setStorageItem(STORAGE_KEYS.ATTRACTIONS, updatedAtts);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

// Attractions
export function getAttractions(): Attraction[] {
  return getStorageItem<Attraction[]>(STORAGE_KEYS.ATTRACTIONS, INITIAL_ATTRACTIONS);
}

export function saveAttraction(attraction: Attraction): void {
  unrecordDeletedAttraction(attraction.id);
  const current = getAttractions();
  const index = current.findIndex(a => a.id.toLowerCase() === attraction.id.toLowerCase());
  let updated: Attraction[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = attraction;
  } else {
    updated = [attraction, ...current];
  }
  setStorageItem(STORAGE_KEYS.ATTRACTIONS, updated);
  if (typeof window !== 'undefined') {
    fetch('/api/destinations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'attraction', data: attraction })
    }).catch(err => console.error('[Storage] Error persisting attraction to cloud DB:', err));
  }
}

export async function saveAttractionAsync(attraction: Attraction): Promise<{ success: boolean; item?: Attraction; error?: string }> {
  unrecordDeletedAttraction(attraction.id);
  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/destinations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify({ type: 'attraction', data: attraction })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save attraction to database' };
    }
    const saved = (data.item || attraction) as Attraction;
    const current = getAttractions();
    const index = current.findIndex(a => a.id.toLowerCase() === saved.id.toLowerCase());
    let updated: Attraction[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = saved;
    } else {
      updated = [saved, ...current];
    }
    attractionsCache = updated;
    setStorageItem(STORAGE_KEYS.ATTRACTIONS, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true, item: saved };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export function deleteAttraction(id: string): void {
  const current = getAttractions();
  const lowerId = id.toLowerCase().trim();

  // Record tombstone so refreshAllCaches does not resurrect deleted attraction
  recordDeletedAttraction(lowerId);

  const updated = current.filter(a => a.id.toLowerCase() !== lowerId && a.name.toLowerCase() !== lowerId);
  setStorageItem(STORAGE_KEYS.ATTRACTIONS, updated);

  if (typeof window !== 'undefined') {
    fetch(`/api/destinations?id=${encodeURIComponent(id)}&type=attraction`, {
      method: 'DELETE'
    }).catch(err => console.error('[Storage] Error deleting attraction in cloud DB:', err));
  }
}

export async function deleteAttractionAsync(id: string): Promise<{ success: boolean; error?: string }> {
  const lowerId = id.toLowerCase().trim();
  recordDeletedAttraction(lowerId);

  try {
    notifySyncStatus('syncing');
    const res = await fetch(`/api/destinations?id=${encodeURIComponent(id)}&type=attraction`, {
      method: 'DELETE',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to delete attraction from database' };
    }
    const current = getAttractions();
    const updated = current.filter(a => a.id.toLowerCase() !== lowerId && a.name.toLowerCase() !== lowerId);
    attractionsCache = updated;
    setStorageItem(STORAGE_KEYS.ATTRACTIONS, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

// Hotels
export function getHotels(): Hotel[] {
  return getStorageItem<Hotel[]>(STORAGE_KEYS.HOTELS, INITIAL_HOTELS);
}

export function saveHotel(hotel: Hotel): void {
  const current = getHotels();
  const index = current.findIndex(h => h.id.toLowerCase() === hotel.id.toLowerCase());
  let updated: Hotel[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = hotel;
  } else {
    updated = [hotel, ...current];
  }
  setStorageItem(STORAGE_KEYS.HOTELS, updated);
  if (typeof window !== 'undefined') {
    fetch('/api/hotels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hotel)
    }).catch(err => console.error('[Storage] Error persisting hotel to cloud DB:', err));
  }
}

export async function saveHotelAsync(hotel: Hotel): Promise<{ success: boolean; hotel?: Hotel; error?: string }> {
  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/hotels', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify(hotel)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save hotel to database' };
    }
    const saved = (data.hotel || hotel) as Hotel;
    const current = getHotels();
    const index = current.findIndex(h => h.id.toLowerCase() === saved.id.toLowerCase());
    let updated: Hotel[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = saved;
    } else {
      updated = [saved, ...current];
    }
    hotelsCache = updated;
    setStorageItem(STORAGE_KEYS.HOTELS, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true, hotel: saved };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export function deleteHotel(id: string): void {
  const current = getHotels();
  setStorageItem(STORAGE_KEYS.HOTELS, current.filter(h => h.id.toLowerCase() !== id.toLowerCase()));
  if (typeof window !== 'undefined') {
    fetch(`/api/hotels?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }).catch(err => console.error('[Storage] Error deleting hotel in cloud DB:', err));
  }
}

export async function deleteHotelAsync(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    notifySyncStatus('syncing');
    const res = await fetch(`/api/hotels?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to delete hotel from database' };
    }
    const current = getHotels();
    const updated = current.filter(h => h.id.toLowerCase() !== id.toLowerCase());
    hotelsCache = updated;
    setStorageItem(STORAGE_KEYS.HOTELS, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export type SyncState = 'synced' | 'syncing' | 'offline' | 'error';

export interface ItineraryPortfolioStats {
  totalCount: number;
  draftCount: number;
  sentOrGenCount: number;
  confirmedCount: number;
  cancelledCount: number;
  totalTourValue: number;
}

export interface ItineraryPortfolioMeta {
  totalFilteredCount: number;
  hasMore: boolean;
  stats: ItineraryPortfolioStats | null;
  isLoadingMore: boolean;
  search: string;
  status: string;
}

let currentSyncState: SyncState = 'synced';
let lastSyncTimestamp: string = '';
let syncStatusSnapshot: { state: SyncState; lastSync: string } = { state: currentSyncState, lastSync: lastSyncTimestamp };
const serverSyncStatusSnapshot: { state: SyncState; lastSync: string } = { state: 'synced', lastSync: '' };
let syncListeners: (() => void)[] = [];

let portfolioMetaSnapshot: ItineraryPortfolioMeta = {
  totalFilteredCount: 0,
  hasMore: false,
  stats: null,
  isLoadingMore: false,
  search: '',
  status: 'all',
};
const serverPortfolioMetaSnapshot: ItineraryPortfolioMeta = {
  totalFilteredCount: 0,
  hasMore: false,
  stats: null,
  isLoadingMore: false,
  search: '',
  status: 'all',
};
let portfolioMetaListeners: (() => void)[] = [];

function updatePortfolioMeta(patch: Partial<ItineraryPortfolioMeta>) {
  portfolioMetaSnapshot = { ...portfolioMetaSnapshot, ...patch };
  portfolioMetaListeners.forEach(cb => {
    try { cb(); } catch (_) {}
  });
}

export function useItineraryPortfolioMeta(): ItineraryPortfolioMeta {
  return useSyncExternalStore(
    (cb) => {
      portfolioMetaListeners.push(cb);
      return () => {
        portfolioMetaListeners = portfolioMetaListeners.filter(l => l !== cb);
      };
    },
    () => portfolioMetaSnapshot,
    () => serverPortfolioMetaSnapshot
  );
}

export function getSyncStatus(): { state: SyncState; lastSync: string } {
  return syncStatusSnapshot;
}

export function useSyncStatus(): { state: SyncState; lastSync: string } {
  return useSyncExternalStore(
    (cb) => {
      syncListeners.push(cb);
      return () => {
        syncListeners = syncListeners.filter(l => l !== cb);
      };
    },
    () => syncStatusSnapshot,
    () => serverSyncStatusSnapshot
  );
}

function notifySyncStatus(state: SyncState) {
  currentSyncState = state;
  if (state === 'synced') {
    lastSyncTimestamp = new Date().toISOString();
  }
  syncStatusSnapshot = { state: currentSyncState, lastSync: lastSyncTimestamp };
  syncListeners.forEach(cb => {
    try { cb(); } catch (_) {}
  });
}

const CATALOG_CACHE_TS_KEY = 'lobo_catalog_sync_ts_v1';
const CATALOG_TTL_MS = 5 * 60 * 1000; // 5 minutes stale-while-revalidate window
const DEFAULT_PAGE_LIMIT = 40;

let inFlightSyncPromise: Promise<boolean> | null = null;
let lastSyncCompletedAtMs = 0;

export function invalidateCatalogCache(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CATALOG_CACHE_TS_KEY);
  } catch (_) {}
}

function isCatalogCacheFresh(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const tsRaw = localStorage.getItem(CATALOG_CACHE_TS_KEY);
    if (!tsRaw) return false;
    const age = Date.now() - parseInt(tsRaw, 10);
    if (Number.isNaN(age) || age > CATALOG_TTL_MS) return false;
    const hasDests = Boolean(destinationsCache && destinationsCache.length > 0) || Boolean(localStorage.getItem(STORAGE_KEYS.DESTINATIONS));
    const hasHotels = Boolean(hotelsCache && hotelsCache.length > 0) || Boolean(localStorage.getItem(STORAGE_KEYS.HOTELS));
    return hasDests && hasHotels;
  } catch (_) {
    return false;
  }
}

function mergeItineraryListsPreservingFull(serverList: Itinerary[], existingList: Itinerary[] | null): Itinerary[] {
  if (!Array.isArray(existingList) || existingList.length === 0) return serverList;
  const fullById = new Map<string, Itinerary>();
  existingList.forEach(item => {
    if (item && item.id && Array.isArray(item.days) && item.days.length > 0) {
      fullById.set(item.id, item);
    }
  });
  return serverList.map(summary => {
    const cachedFull = fullById.get(summary.id);
    if (
      cachedFull &&
      (!summary.days || summary.days.length === 0) &&
      cachedFull.updatedAt === summary.updatedAt &&
      cachedFull.version === summary.version
    ) {
      return cachedFull;
    }
    return summary;
  });
}

export interface SyncCloudOptions {
  force?: boolean;
  includeCatalogs?: boolean;
  limit?: number;
  search?: string;
  status?: string;
}

/**
 * Asynchronously synchronizes itineraries (lightweight summaries) and operational state
 * from cloud PostgreSQL API routes, using SWR TTL caching for static catalogs.
 */
export async function syncFromCloudDatabase(options: SyncCloudOptions = {}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const {
    force = false,
    includeCatalogs = false,
    limit = DEFAULT_PAGE_LIMIT,
    search = portfolioMetaSnapshot.search || '',
    status = portfolioMetaSnapshot.status || 'all',
  } = options;

  // Deduplicate concurrent sync calls and prevent redundant rapid polls
  if (inFlightSyncPromise && !force) {
    return inFlightSyncPromise;
  }
  if (!force && Date.now() - lastSyncCompletedAtMs < 3000) {
    return true;
  }

  const shouldFetchCatalogs = force || includeCatalogs || !isCatalogCacheFresh();

  const runSync = async (): Promise<boolean> => {
    notifySyncStatus('syncing');

    try {
      const itinParams = new URLSearchParams({
        limit: String(limit),
        offset: '0',
      });
      if (search.trim()) itinParams.set('search', search.trim());
      if (status && status !== 'all') itinParams.set('status', status);

      const [destRes, hotelsRes, settingsRes, itinRes, fleetRes, driversRes, bookingsRes] = await Promise.all([
        shouldFetchCatalogs
          ? fetch('/api/destinations', { credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null)
          : Promise.resolve(null),
        shouldFetchCatalogs
          ? fetch('/api/hotels', { credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null)
          : Promise.resolve(null),
        fetch('/api/settings', { cache: 'no-store', credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch(`/api/itineraries?${itinParams.toString()}`, { cache: 'no-store', credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null),
        shouldFetchCatalogs
          ? fetch('/api/fleet', { cache: 'no-store', credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null)
          : Promise.resolve(null),
        shouldFetchCatalogs
          ? fetch('/api/drivers', { cache: 'no-store', credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null)
          : Promise.resolve(null),
        fetch('/api/bookings', { cache: 'no-store', credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null)
      ]);

      let hasUpdates = false;
      let catalogsSynced = false;

      // 1. Sync Destinations & Attractions
      if (destRes?.success) {
        const deletedDests = getDeletedDestinations();
        const deletedAtts = getDeletedAttractions();
        const kemptyCleanUrl = 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Kempty_Waterfalls.jpg/1280px-Kempty_Waterfalls.jpg';

        if (Array.isArray(destRes.destinations) && destRes.destinations.length > 0) {
          const filteredDests = destRes.destinations
            .filter((d: Destination) => {
              const lowerId = (d.id || '').toLowerCase();
              const lowerName = (d.name || '').toLowerCase();
              return !deletedDests.has(lowerId) && lowerId !== 'kempty-falls' && lowerName !== 'kempty falls';
            })
            .map((d: Destination) => {
              if (d.id === 'mussoorie' && (!d.gallery || d.gallery.length === 0)) {
                return { ...d, gallery: [kemptyCleanUrl] };
              }
              return d;
            });

          destinationsCache = filteredDests;
          try { localStorage.setItem(STORAGE_KEYS.DESTINATIONS, JSON.stringify(filteredDests)); } catch (_) {}
          hasUpdates = true;
          catalogsSynced = true;
        }
        if (Array.isArray(destRes.attractions) && destRes.attractions.length > 0) {
          const filteredAtts = destRes.attractions
            .filter((a: Attraction) => {
              const lowerId = (a.id || '').toLowerCase();
              return !deletedAtts.has(lowerId);
            })
            .map((a: Attraction) => {
              if (a.id === 'mussoorie-kempty-falls' || (a.name && (a.name.toLowerCase() === 'kempty falls' || a.name.toLowerCase() === 'kempty falls cascades'))) {
                return {
                  ...a,
                  destinationId: 'mussoorie',
                  destinationName: 'Mussoorie',
                  name: 'Kempty Falls',
                  image: kemptyCleanUrl
                };
              }
              return a;
            });

          attractionsCache = filteredAtts;
          try { localStorage.setItem(STORAGE_KEYS.ATTRACTIONS, JSON.stringify(filteredAtts)); } catch (_) {}
          hasUpdates = true;
          catalogsSynced = true;
        }
      }

      // 2. Sync Hotels
      if (hotelsRes?.success && Array.isArray(hotelsRes.hotels) && hotelsRes.hotels.length > 0) {
        hotelsCache = hotelsRes.hotels;
        try { localStorage.setItem(STORAGE_KEYS.HOTELS, JSON.stringify(hotelsRes.hotels)); } catch (_) {}
        hasUpdates = true;
        catalogsSynced = true;
      }

      if (catalogsSynced) {
        try { localStorage.setItem(CATALOG_CACHE_TS_KEY, String(Date.now())); } catch (_) {}
      }

      // 3. Sync Settings
      if (settingsRes?.success && settingsRes.settings) {
        settingsCache = sanitizeSettings(settingsRes.settings);
        try { localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settingsCache)); } catch (_) {}
        hasUpdates = true;
      }

      // 4. Sync Itineraries (Lightweight Summaries + Portfolio Stats)
      if (itinRes?.success && Array.isArray(itinRes.itineraries)) {
        const merged = mergeItineraryListsPreservingFull(itinRes.itineraries, itinerariesCache);
        itinerariesCache = merged;
        try { localStorage.setItem(STORAGE_KEYS.ITINERARIES, JSON.stringify(merged)); } catch (_) {}
        updatePortfolioMeta({
          totalFilteredCount: typeof itinRes.totalFilteredCount === 'number' ? itinRes.totalFilteredCount : merged.length,
          hasMore: Boolean(itinRes.hasMore),
          stats: itinRes.stats || portfolioMetaSnapshot.stats,
          search,
          status,
        });
        hasUpdates = true;
      }

      // 5. Sync Fleet
      if (fleetRes?.success && Array.isArray(fleetRes.fleet)) {
        const deletedFleet = getDeletedFleet();
        const cleanFleet = fleetRes.fleet.filter((v: FleetVehicle) => !deletedFleet.has(v.id.toLowerCase().trim()) && !v.isDeleted);
        fleetCache = cleanFleet;
        try { localStorage.setItem(STORAGE_KEYS.FLEET, JSON.stringify(cleanFleet)); } catch (_) {}
        hasUpdates = true;
      }

      // 6. Sync Drivers
      if (driversRes?.success && Array.isArray(driversRes.drivers)) {
        driversCache = driversRes.drivers;
        try { localStorage.setItem(STORAGE_KEYS.DRIVERS, JSON.stringify(driversRes.drivers)); } catch (_) {}
        hasUpdates = true;
      }

      // 7. Sync Bookings
      if (bookingsRes?.success && Array.isArray(bookingsRes.bookings)) {
        bookingsCache = bookingsRes.bookings;
        try { localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookingsRes.bookings)); } catch (_) {}
        hasUpdates = true;
      }

      if (hasUpdates) {
        window.dispatchEvent(new Event('lobo_storage_updated'));
      }

      lastSyncCompletedAtMs = Date.now();
      notifySyncStatus('synced');
      return true;
    } catch (err) {
      console.warn('[Storage] Cloud sync error:', err);
      notifySyncStatus('offline');
      return false;
    } finally {
      inFlightSyncPromise = null;
    }
  };

  inFlightSyncPromise = runSync();
  return inFlightSyncPromise;
}

/**
 * Fetches server-filtered/paginated itinerary summaries cleanly when searching or switching status tabs.
 */
export async function fetchItinerariesPageAsync(
  search: string = '',
  status: string = 'all',
  limit: number = DEFAULT_PAGE_LIMIT,
  offset: number = 0
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
    });
    if (search.trim()) params.set('search', search.trim());
    if (status && status !== 'all') params.set('status', status);

    const res = await fetch(`/api/itineraries?${params.toString()}`, {
      cache: 'no-store',
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success || !Array.isArray(data.itineraries)) {
      return false;
    }

    const incoming: Itinerary[] = data.itineraries;
    if (offset === 0) {
      itinerariesCache = mergeItineraryListsPreservingFull(incoming, itinerariesCache);
      try { localStorage.setItem(STORAGE_KEYS.ITINERARIES, JSON.stringify(itinerariesCache)); } catch (_) {}
    } else {
      const existing = Array.isArray(itinerariesCache) ? itinerariesCache : getItineraries();
      const seenIds = new Set(existing.map(i => i.id));
      const appended = [
        ...existing,
        ...incoming.filter(i => !seenIds.has(i.id)),
      ];
      itinerariesCache = appended;
    }

    updatePortfolioMeta({
      totalFilteredCount: typeof data.totalFilteredCount === 'number' ? data.totalFilteredCount : (itinerariesCache?.length || 0),
      hasMore: Boolean(data.hasMore),
      stats: data.stats || portfolioMetaSnapshot.stats,
      isLoadingMore: false,
      search,
      status,
    });
    window.dispatchEvent(new Event('lobo_storage_updated'));
    return true;
  } catch (err) {
    console.warn('[Storage] fetchItinerariesPageAsync error:', err);
    updatePortfolioMeta({ isLoadingMore: false });
    return false;
  }
}

export async function loadMoreItinerariesAsync(): Promise<boolean> {
  if (portfolioMetaSnapshot.isLoadingMore || !portfolioMetaSnapshot.hasMore) return false;
  updatePortfolioMeta({ isLoadingMore: true });
  const currentCount = Array.isArray(itinerariesCache) ? itinerariesCache.length : 0;
  return fetchItinerariesPageAsync(
    portfolioMetaSnapshot.search,
    portfolioMetaSnapshot.status,
    DEFAULT_PAGE_LIMIT,
    currentCount
  );
}

/**
 * Fetches the complete full itinerary record (including all days, photos, shopping toggles,
 * custom vehicles, flight legs, and category-wise hotel pricing) by ID or reference number.
 */
export async function getFullItineraryByIdAsync(idOrRef: string): Promise<Itinerary | null> {
  if (!idOrRef) return null;
  if (typeof window === 'undefined') {
    return getItineraryById(idOrRef) || null;
  }

  try {
    const res = await fetch(`/api/itineraries/${encodeURIComponent(idOrRef)}`, {
      cache: 'no-store',
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.itinerary) {
      const fullRecord = data.itinerary as Itinerary;
      const current = Array.isArray(itinerariesCache) ? [...itinerariesCache] : getItineraries();
      const idx = current.findIndex(item => item.id === fullRecord.id);
      if (idx >= 0) {
        current[idx] = fullRecord;
      } else {
        current.unshift(fullRecord);
      }
      itinerariesCache = current;
      try { localStorage.setItem(STORAGE_KEYS.ITINERARIES, JSON.stringify(current)); } catch (_) {}
      window.dispatchEvent(new Event('lobo_storage_updated'));
      return fullRecord;
    }
  } catch (err) {
    console.warn('[Storage] getFullItineraryByIdAsync error, falling back to local cache:', err);
  }

  const cached = getItineraryById(idOrRef);
  return cached && Array.isArray(cached.days) && cached.days.length > 0 ? cached : (cached || null);
}

// Background Cloud Sync (throttled 30s interval + visibility/focus refresh without redundant catalog downloads)
if (typeof window !== 'undefined') {
  setInterval(() => {
    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      syncFromCloudDatabase({ force: false, includeCatalogs: false }).catch(() => {});
    }
  }, 30000);

  window.addEventListener('focus', () => {
    syncFromCloudDatabase({ force: false, includeCatalogs: false }).catch(() => {});
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncFromCloudDatabase({ force: false, includeCatalogs: false }).catch(() => {});
    }
  });

  window.addEventListener('online', () => {
    syncFromCloudDatabase({ force: false, includeCatalogs: false }).catch(() => {});
  });
}

// Reference Number Generator
export function getNextReferenceNumber(): string {
  const settings = getSettings();
  const prefix = settings.referencePrefix || 'LT-2026-';
  const defaultSeq = Math.max(280, settings.nextReferenceSequence || 280);
  let currentSeq = getStorageItem<number>(STORAGE_KEYS.NEXT_REF, defaultSeq);
  if (typeof currentSeq !== 'number' || currentSeq < 280) {
    currentSeq = 280;
  }
  const formatted = `${prefix}${String(currentSeq).padStart(4, '0')}`;
  setStorageItem(STORAGE_KEYS.NEXT_REF, currentSeq + 1);

  // Also query atomic cloud counter in background
  if (typeof window !== 'undefined') {
    fetch('/api/reference-number')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.sequenceNumber && data.sequenceNumber > currentSeq) {
          setStorageItem(STORAGE_KEYS.NEXT_REF, data.sequenceNumber + 1);
        }
      })
      .catch(() => {});
  }

  return formatted;
}

// Itineraries
export function getItineraries(): Itinerary[] {
  if (itinerariesCache && itinerariesCache.length > 0) return itinerariesCache;
  refreshAllCaches();
  if (itinerariesCache && itinerariesCache.length > 0) return itinerariesCache;
  return getStorageItem<Itinerary[]>(STORAGE_KEYS.ITINERARIES, INITIAL_ITINERARIES);
}

export function getItineraryById(id: string): Itinerary | undefined {
  const all = getItineraries();
  return all.find(item => item.id === id || item.referenceNumber.toLowerCase() === id.toLowerCase());
}

export async function saveItineraryAsync(
  itinerary: Itinerary,
  expectedVersion?: number
): Promise<{ success: boolean; itinerary?: Itinerary; conflict?: boolean; currentItinerary?: Itinerary; error?: string }> {
  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/itineraries', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify({ data: itinerary, expectedVersion })
    });

    const data = await res.json().catch(() => ({}));

    if (res.status === 409 || data.conflict) {
      notifySyncStatus('error');
      return {
        success: false,
        conflict: true,
        currentItinerary: data.currentItinerary,
        error: data.error || 'Conflict detected: this itinerary was modified on another device.'
      };
    }

    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save itinerary to database' };
    }

    const savedRecord = data.itinerary as Itinerary;
    const current = getItineraries();
    const index = current.findIndex(item => item.id === savedRecord.id);
    let updated: Itinerary[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = savedRecord;
    } else {
      updated = [savedRecord, ...current];
    }
    itinerariesCache = updated;
    setStorageItem(STORAGE_KEYS.ITINERARIES, updated);
    notifySyncStatus('synced');
    return { success: true, itinerary: savedRecord };
  } catch (err: any) {
    console.error('[Storage] saveItineraryAsync error:', err);
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export function saveItinerary(itinerary: Itinerary): Itinerary {
  const current = getItineraries();
  const index = current.findIndex(item => item.id === itinerary.id);
  const now = new Date().toISOString();
  let updated: Itinerary[];

  const updatedRecord: Itinerary = {
    ...itinerary,
    updatedAt: now,
  };

  if (index >= 0) {
    updated = [...current];
    updated[index] = updatedRecord;
  } else {
    updatedRecord.createdAt = updatedRecord.createdAt || now;
    updated = [updatedRecord, ...current];
  }

  setStorageItem(STORAGE_KEYS.ITINERARIES, updated);

  if (typeof window !== 'undefined') {
    fetch('/api/itineraries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: updatedRecord, expectedVersion: itinerary.version })
    })
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (data?.itinerary) {
        const cur = getItineraries();
        const idx = cur.findIndex(i => i.id === data.itinerary.id);
        if (idx >= 0) {
          cur[idx] = data.itinerary;
          setStorageItem(STORAGE_KEYS.ITINERARIES, cur);
        }
      }
    })
    .catch(e => console.warn('[Storage] Sync save to /api/itineraries failed:', e));
  }

  return updatedRecord;
}

export async function deleteItineraryAsync(
  id: string,
  hardDelete: boolean = false
): Promise<{ success: boolean; isProtected?: boolean; error?: string }> {
  try {
    notifySyncStatus('syncing');
    const res = await fetch(`/api/itineraries?id=${encodeURIComponent(id)}&hardDelete=${hardDelete}`, {
      method: 'DELETE',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, isProtected: data.isProtected, error: data.error || 'Failed to delete itinerary from database' };
    }

    const current = getItineraries();
    const filtered = current.filter(item => item.id !== id);
    itinerariesCache = filtered;
    setStorageItem(STORAGE_KEYS.ITINERARIES, filtered);
    notifySyncStatus('synced');
    return { success: true };
  } catch (e: any) {
    console.error('[Storage] deleteItineraryAsync error:', e);
    notifySyncStatus('offline');
    return { success: false, error: e?.message || 'Database connection error' };
  }
}

export function deleteItinerary(id: string): void {
  const current = getItineraries();
  setStorageItem(STORAGE_KEYS.ITINERARIES, current.filter(item => item.id !== id));

  if (typeof window !== 'undefined') {
    fetch(`/api/itineraries?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }).catch(e => console.warn('[Storage] Sync delete to /api/itineraries failed:', e));
  }
}

export async function restoreItinerary(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/itineraries/${encodeURIComponent(id)}/restore`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.itinerary) {
      const current = getItineraries();
      const idx = current.findIndex(i => i.id === id);
      if (idx >= 0) current[idx] = data.itinerary;
      else current.unshift(data.itinerary);
      setStorageItem(STORAGE_KEYS.ITINERARIES, current);
      return true;
    }
  } catch (e) {
    console.error('Error restoring itinerary:', e);
  }
  return false;
}

export async function toggleProtectItinerary(id: string, isProtected: boolean): Promise<boolean> {
  try {
    const res = await fetch(`/api/itineraries/${encodeURIComponent(id)}/protect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isProtected })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      const current = getItineraries();
      const idx = current.findIndex(i => i.id === id);
      if (idx >= 0) {
        current[idx] = { ...current[idx], isProtected };
        setStorageItem(STORAGE_KEYS.ITINERARIES, current);
      }
      return true;
    }
  } catch (e) {
    console.error('Error toggling protect:', e);
  }
  return false;
}

export async function importBrowserDataNow(): Promise<{ success: boolean; stats?: any; error?: string }> {
  if (typeof window === 'undefined') return { success: false, error: 'Browser environment only' };
  try {
    const payload = {
      itineraries: getItineraries(),
      fleet: getFleet(),
      drivers: getDrivers(),
      bookings: getOperationalBookings(),
      settings: getSettings()
    };

    const res = await fetch('/api/import/browser', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      await syncFromCloudDatabase();
      return { success: true, stats: data.stats };
    }
    return { success: false, error: data.error || 'Failed to import browser data' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error during import' };
  }
}

export function duplicateItinerary(sourceId: string): Itinerary | null {
  const source = getItineraryById(sourceId);
  if (!source) return null;

  const newRef = getNextReferenceNumber();
  const newId = 'itn-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();

  const duplicated: Itinerary = {
    ...JSON.parse(JSON.stringify(source)),
    id: newId,
    referenceNumber: newRef,
    tourName: `${source.tourName} (Copy)`,
    status: 'Draft',
    advancePaid: 0,
    pendingAmount: source.totalCost,
    paymentStatus: 'Unpaid',
    confirmedAt: undefined,
    createdAt: now,
    updatedAt: now,
  };

  saveItinerary(duplicated);
  return duplicated;
}

export async function duplicateItineraryAsync(sourceId: string): Promise<Itinerary | null> {
  const source = getItineraryById(sourceId);
  if (!source) throw new Error('Source itinerary not found');

  const newRef = getNextReferenceNumber();
  const newId = 'itn-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);
  const now = new Date().toISOString();

  const duplicated: Itinerary = {
    ...JSON.parse(JSON.stringify(source)),
    id: newId,
    referenceNumber: newRef,
    tourName: `${source.tourName} (Copy)`,
    status: 'Draft',
    advancePaid: 0,
    pendingAmount: source.totalCost,
    paymentStatus: 'Unpaid',
    confirmedAt: undefined,
    createdAt: now,
    updatedAt: now,
  };

  const res = await saveItineraryAsync(duplicated);
  if (!res.success || !res.itinerary) {
    throw new Error(res.error || 'Failed to save duplicated itinerary to database');
  }
  return res.itinerary;
}

export function resetAllToDefaults(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.SETTINGS);
  localStorage.removeItem(STORAGE_KEYS.VEHICLES);
  localStorage.removeItem(STORAGE_KEYS.DESTINATIONS);
  localStorage.removeItem(STORAGE_KEYS.ATTRACTIONS);
  localStorage.removeItem(STORAGE_KEYS.HOTELS);
  localStorage.removeItem(STORAGE_KEYS.ITINERARIES);
  localStorage.removeItem(STORAGE_KEYS.NEXT_REF);
  localStorage.removeItem(STORAGE_KEYS.FLEET);
  localStorage.removeItem(STORAGE_KEYS.DRIVERS);
  localStorage.removeItem(STORAGE_KEYS.BOOKINGS);
  isInitialized = false;
  refreshAllCaches();
  window.dispatchEvent(new Event('lobo_storage_updated'));
}

// ===================== ADD-ON MODULE: FLEET VEHICLES =====================

export function useFleet(): FleetVehicle[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(fleetCache) ? fleetCache : INITIAL_FLEET;
    },
    () => INITIAL_FLEET
  );
}

export function getFleet(): FleetVehicle[] {
  return getStorageItem<FleetVehicle[]>(STORAGE_KEYS.FLEET, INITIAL_FLEET);
}

export function saveFleetVehicle(vehicle: FleetVehicle): void {
  const modelName = vehicle.modelName || (vehicle.brand && vehicle.model ? `${vehicle.brand} ${vehicle.model}` : '') || vehicle.model || vehicle.brand || 'Toyota Innova Crysta';
  const regNumber = vehicle.registrationNumber || vehicle.plateNumber || 'DL 1ZA 4072';
  const capacity = Number(vehicle.capacity || vehicle.seats || 7);
  const category = vehicle.category || vehicle.type || 'MUV';
  const fuelType = vehicle.fuelType || 'Diesel';
  const sanitizedVehicle: FleetVehicle = {
    ...vehicle,
    modelName,
    registrationNumber: regNumber,
    plateNumber: vehicle.plateNumber || regNumber,
    capacity,
    seats: vehicle.seats || capacity,
    category,
    type: vehicle.type || category,
    fuelType,
    isActive: vehicle.isActive !== false && vehicle.status !== 'inactive'
  };

  unrecordDeletedFleet(sanitizedVehicle.id);
  const current = getFleet();
  const index = current.findIndex(v => v.id === sanitizedVehicle.id);
  let updated: FleetVehicle[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = sanitizedVehicle;
  } else {
    updated = [sanitizedVehicle, ...current];
  }
  setStorageItem(STORAGE_KEYS.FLEET, updated);

  if (typeof window !== 'undefined') {
    fetch('/api/fleet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(sanitizedVehicle)
    }).catch(e => console.warn('[Storage] Sync save to /api/fleet failed:', e));
  }
}

export function deleteFleetVehicle(id: string): void {
  const bookings = getOperationalBookings();
  const referenced = bookings.some(b => b.ownVehicleId === id && b.status !== 'cancelled');
  if (referenced) {
    throw new Error('Cannot delete vehicle: it is referenced by one or more active bookings. Cancel the bookings first.');
  }
  recordDeletedFleet(id);
  const current = getFleet();
  setStorageItem(STORAGE_KEYS.FLEET, current.filter(v => v.id !== id));

  if (typeof window !== 'undefined') {
    fetch(`/api/fleet?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }).catch(e => console.warn('[Storage] Sync delete to /api/fleet failed:', e));
  }
}

export async function saveFleetVehicleAsync(vehicle: FleetVehicle): Promise<{ success: boolean; vehicle?: FleetVehicle; error?: string }> {
  const modelName = vehicle.modelName || (vehicle.brand && vehicle.model ? `${vehicle.brand} ${vehicle.model}` : '') || vehicle.model || vehicle.brand || 'Toyota Innova Crysta';
  const regNumber = vehicle.registrationNumber || vehicle.plateNumber || 'DL 1ZA 4072';
  const capacity = Number(vehicle.capacity || vehicle.seats || 7);
  const category = vehicle.category || vehicle.type || 'MUV';
  const fuelType = vehicle.fuelType || 'Diesel';
  const sanitizedVehicle: FleetVehicle = {
    ...vehicle,
    modelName,
    registrationNumber: regNumber,
    plateNumber: vehicle.plateNumber || regNumber,
    capacity,
    seats: vehicle.seats || capacity,
    category,
    type: vehicle.type || category,
    fuelType,
    isActive: vehicle.isActive !== false && vehicle.status !== 'inactive'
  };

  unrecordDeletedFleet(sanitizedVehicle.id);

  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/fleet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
      credentials: 'include',
      body: JSON.stringify(sanitizedVehicle)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save vehicle' };
    }
    const saved = (data.vehicle || sanitizedVehicle) as FleetVehicle;
    const current = getFleet();
    const index = current.findIndex(v => v.id === saved.id);
    let updated: FleetVehicle[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = saved;
    } else {
      updated = [saved, ...current];
    }
    fleetCache = updated;
    setStorageItem(STORAGE_KEYS.FLEET, updated);
    notifySyncStatus('synced');
    return { success: true, vehicle: saved };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export async function deleteFleetVehicleAsync(id: string): Promise<{ success: boolean; error?: string }> {
  const bookings = getOperationalBookings();
  const referenced = bookings.some(b => b.ownVehicleId === id && b.status !== 'cancelled');
  if (referenced) {
    throw new Error('Cannot delete vehicle: it is referenced by one or more active bookings. Cancel the bookings first.');
  }

  recordDeletedFleet(id);

  try {
    notifySyncStatus('syncing');
    const res = await fetch(`/api/fleet?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to delete vehicle' };
    }
    const current = getFleet();
    const updated = current.filter(v => v.id !== id);
    fleetCache = updated;
    setStorageItem(STORAGE_KEYS.FLEET, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

// ===================== ADD-ON MODULE: DRIVERS =====================

export function useDrivers(): Driver[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(driversCache) ? driversCache : INITIAL_DRIVERS;
    },
    () => INITIAL_DRIVERS
  );
}

export function getDrivers(): Driver[] {
  return getStorageItem<Driver[]>(STORAGE_KEYS.DRIVERS, INITIAL_DRIVERS);
}

export function saveDriver(driver: Driver): void {
  const current = getDrivers();
  const index = current.findIndex(d => d.id === driver.id);
  let updated: Driver[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = driver;
  } else {
    updated = [driver, ...current];
  }
  setStorageItem(STORAGE_KEYS.DRIVERS, updated);

  if (typeof window !== 'undefined') {
    fetch('/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(driver)
    }).catch(e => console.warn('[Storage] Sync save to /api/drivers failed:', e));
  }
}

export function deleteDriver(id: string): void {
  const bookings = getOperationalBookings();
  const referenced = bookings.some(b => b.ownDriverId === id && b.status !== 'cancelled');
  if (referenced) {
    throw new Error('Cannot delete driver: they are referenced by one or more active bookings. Cancel the bookings first.');
  }
  const current = getDrivers();
  setStorageItem(STORAGE_KEYS.DRIVERS, current.filter(d => d.id !== id));

  if (typeof window !== 'undefined') {
    fetch(`/api/drivers?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }).catch(e => console.warn('[Storage] Sync delete to /api/drivers failed:', e));
  }
}

export async function saveDriverAsync(driver: Driver): Promise<{ success: boolean; driver?: Driver; error?: string }> {
  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
      body: JSON.stringify(driver)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save driver' };
    }
    const saved = (data.driver || driver) as Driver;
    const current = getDrivers();
    const index = current.findIndex(d => d.id === saved.id);
    let updated: Driver[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = saved;
    } else {
      updated = [saved, ...current];
    }
    driversCache = updated;
    setStorageItem(STORAGE_KEYS.DRIVERS, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true, driver: saved };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export async function deleteDriverAsync(id: string): Promise<{ success: boolean; error?: string }> {
  const bookings = getOperationalBookings();
  const referenced = bookings.some(b => b.ownDriverId === id && b.status !== 'cancelled');
  if (referenced) {
    throw new Error('Cannot delete driver: they are referenced by one or more active bookings. Cancel the bookings first.');
  }

  try {
    notifySyncStatus('syncing');
    const res = await fetch(`/api/drivers?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to delete driver' };
    }
    const current = getDrivers();
    const updated = current.filter(d => d.id !== id);
    driversCache = updated;
    setStorageItem(STORAGE_KEYS.DRIVERS, updated);
    invalidateCatalogCache();
    notifySyncStatus('synced');
    return { success: true };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

// ===================== ADD-ON MODULE: OPERATIONAL BOOKINGS =====================

export function useOperationalBookings(): OperationalBooking[] {
  return useSyncExternalStore(
    subscribeStorage,
    () => {
      if (!isInitialized) refreshAllCaches();
      return Array.isArray(bookingsCache) ? bookingsCache : INITIAL_OPERATIONAL_BOOKINGS;
    },
    () => INITIAL_OPERATIONAL_BOOKINGS
  );
}

export function getOperationalBookings(): OperationalBooking[] {
  if (bookingsCache && bookingsCache.length > 0) return bookingsCache;
  refreshAllCaches();
  if (bookingsCache && bookingsCache.length > 0) return bookingsCache;
  return getStorageItem<OperationalBooking[]>(STORAGE_KEYS.BOOKINGS, INITIAL_OPERATIONAL_BOOKINGS);
}

export function getOperationalBookingByVoucherNo(voucherNo: string): OperationalBooking | undefined {
  return getOperationalBookings().find(b => b.voucherNo === voucherNo);
}

export function saveOperationalBooking(booking: OperationalBooking): void {
  const current = getOperationalBookings();
  const index = current.findIndex(b => b.id === booking.id);
  const now = new Date().toISOString();
  const updatedRecord: OperationalBooking = { ...booking, updatedAt: now };
  let updated: OperationalBooking[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = updatedRecord;
  } else {
    updatedRecord.createdAt = updatedRecord.createdAt || now;
    updated = [updatedRecord, ...current];
  }
  setStorageItem(STORAGE_KEYS.BOOKINGS, updated);

  if (typeof window !== 'undefined') {
    fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedRecord)
    }).catch(e => console.warn('[Storage] Sync save to /api/bookings failed:', e));
  }
}

export function deleteOperationalBooking(id: string): void {
  const current = getOperationalBookings();
  setStorageItem(STORAGE_KEYS.BOOKINGS, current.filter(b => b.id !== id));

  if (typeof window !== 'undefined') {
    fetch(`/api/bookings?id=${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }).catch(e => console.warn('[Storage] Sync delete to /api/bookings failed:', e));
  }
}

export async function saveOperationalBookingAsync(booking: OperationalBooking): Promise<{ success: boolean; booking?: OperationalBooking; error?: string }> {
  const now = new Date().toISOString();
  const updatedRecord: OperationalBooking = { ...booking, updatedAt: now };
  if (!updatedRecord.createdAt) updatedRecord.createdAt = now;

  try {
    notifySyncStatus('syncing');
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
      body: JSON.stringify(updatedRecord)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to save booking' };
    }
    const saved = (data.booking || updatedRecord) as OperationalBooking;
    const current = getOperationalBookings();
    const index = current.findIndex(b => b.id === saved.id);
    let updated: OperationalBooking[];
    if (index >= 0) {
      updated = [...current];
      updated[index] = saved;
    } else {
      updated = [saved, ...current];
    }
    bookingsCache = updated;
    setStorageItem(STORAGE_KEYS.BOOKINGS, updated);
    notifySyncStatus('synced');
    return { success: true, booking: saved };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

export async function deleteOperationalBookingAsync(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    notifySyncStatus('syncing');
    const res = await fetch(`/api/bookings?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'Cache-Control': 'no-cache' }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      notifySyncStatus('error');
      return { success: false, error: data.error || 'Failed to delete booking' };
    }
    const current = getOperationalBookings();
    const updated = current.filter(b => b.id !== id);
    bookingsCache = updated;
    setStorageItem(STORAGE_KEYS.BOOKINGS, updated);
    notifySyncStatus('synced');
    return { success: true };
  } catch (err: any) {
    notifySyncStatus('offline');
    return { success: false, error: err?.message || 'Database connection error' };
  }
}

// ===================== HELPERS =====================

export function computeBookingStatus(booking: OperationalBooking): OperationalBookingStatus {
  if (booking.status === 'cancelled') return 'cancelled';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(booking.startDate);
  const end = new Date(booking.endDate);
  if (today < start) return 'scheduled';
  if (today > end) return 'completed';
  return 'active';
}
