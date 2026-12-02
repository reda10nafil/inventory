// FurInventory Pro - Locations Context with AsyncStorage persistence
import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { useShared } from '../src/services/sync/useShared';

const STORAGE_KEY = 'furinventory_locations';

export interface Location {
    id: string;
    label: string;
    color: string;
    capacity?: number;
    barcode?: string;
    nfcTag?: string;
}

// Default locations (used as fallback)
const DEFAULT_LOCATIONS: Location[] = [
    { id: 'magazzino', label: 'Magazzino', color: '#3B82F6' },
    { id: 'vetrina', label: 'Vetrina', color: '#D4AF37' },
    { id: 'stand_a', label: 'Stand A', color: '#10B981' },
    { id: 'stand_b', label: 'Stand B', color: '#10B981' },
    { id: 'stand_c', label: 'Stand C', color: '#10B981' },
    { id: 'sartoria', label: 'Sartoria', color: '#8B5CF6' },
];

interface LocationsContextType {
    locations: Location[];
    loading: boolean;
    addLocation: (location: Location) => Promise<void>;
    updateLocation: (id: string, updates: Partial<Location>) => Promise<void>;
    deleteLocation: (id: string) => Promise<void>;
    resetToDefaults: () => Promise<void>;
    getLocation: (id: string) => Location | undefined;
    getNextLocation: (id: string) => Location | undefined;
    reloadLocations: () => Promise<void>;
}

const LocationsContext = createContext<LocationsContextType | undefined>(undefined);

export function LocationsProvider({ children }: { children: ReactNode }) {
    const { organizationId } = useAuth();
    const [locations, setLocations] = useState<Location[]>(DEFAULT_LOCATIONS);
    const [loading, setLoading] = useState(true);
    // N1: due modifiche di fila (il tag che passa da una posizione all'altra) partono dall'elenco più recente
    const latest = useRef(locations);
    latest.current = locations;

    // Load locations from AsyncStorage on mount
    useEffect(() => {
        if (organizationId) loadLocations();
        else { setLocations(DEFAULT_LOCATIONS); setLoading(false); }
    }, [organizationId]);

    const loadLocations = async () => {
        try {
            setLoading(true);
            if (!organizationId) return;
            const stored = await AsyncStorage.getItem(`${STORAGE_KEY}:${organizationId}`);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setLocations(parsed);
                }
            }
        } catch (error) {
            console.error('Error loading locations:', error);
        } finally {
            setLoading(false);
        }
    };

    // Save locations to AsyncStorage
    const saveLocations = async (newLocations: Location[]) => {
        try {
            if (organizationId) await AsyncStorage.setItem(`${STORAGE_KEY}:${organizationId}`, JSON.stringify(newLocations));
        } catch (error) {
            console.error('Error saving locations:', error);
        }
    };

    // Rete del team (NET1): le posizioni sono condivise con i colleghi
    useShared('locations', locations, setLocations, !!organizationId && !loading, (v) => { void saveLocations(v); });

    // Add a new location
    const addLocation = useCallback(async (location: Location) => {
        const newLocations = [...locations, location];
        setLocations(newLocations);
        await saveLocations(newLocations);
    }, [locations]);

    // Update an existing location
    const updateLocation = useCallback(async (id: string, updates: Partial<Location>) => {
        const newLocations = latest.current.map((loc) =>
            loc.id === id ? { ...loc, ...updates } : loc
        );
        latest.current = newLocations;
        setLocations(newLocations);
        await saveLocations(newLocations);
    }, [locations]);

    // Delete a location
    const deleteLocation = useCallback(async (id: string) => {
        const newLocations = locations.filter((loc) => loc.id !== id);
        setLocations(newLocations);
        await saveLocations(newLocations);
    }, [locations]);

    // Reset to defaults
    const resetToDefaults = useCallback(async () => {
        setLocations(DEFAULT_LOCATIONS);
        await saveLocations(DEFAULT_LOCATIONS);
    }, []);

    // Get location by ID
    const getLocation = useCallback((id: string) => {
        return locations.find((loc) => loc.id === id);
    }, [locations]);

    // Get next location in list logic (Proximity)
    const getNextLocation = useCallback((id: string) => {
        const currentIndex = locations.findIndex((loc) => loc.id === id);
        if (currentIndex === -1 || currentIndex === locations.length - 1) return undefined;
        return locations[currentIndex + 1];
    }, [locations]);

    return (
        <LocationsContext.Provider
            value={{
                locations,
                loading,
                addLocation,
                updateLocation,
                deleteLocation,
                resetToDefaults,
                getLocation,
                getNextLocation,
                reloadLocations: loadLocations,
            }}
        >
            {children}
        </LocationsContext.Provider>
    );
}

export function useLocations() {
    const context = useContext(LocationsContext);
    if (context === undefined) {
        throw new Error('useLocations must be used within a LocationsProvider');
    }
    return context;
}
