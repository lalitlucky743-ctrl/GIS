import { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Loader2 } from 'lucide-react';
import type { DistrictInfo, GeoPoint, LayerCategory, PlaceItem } from './types/gis';
import { TOURISM_LAYERS } from './constants/layers';
import { TopBar, type ActiveTab } from './components/TopBar';
import { ExploreSidebar } from './components/ExploreSidebar';
import { UttarakhandMap } from './components/UttarakhandMap';
import { LocationDetailsDrawer } from './components/LocationDetailsDrawer';
import {
  RoutePlannerDrawer,
  type ComputedRouteSummary,
  type TravelModeOption,
} from './components/RoutePlannerDrawer';
import { GisDashboardView } from './components/GisDashboardView';
import { TrekkingRoutesView } from './components/TrekkingRoutesView';
import { DistrictGuideView } from './components/DistrictGuideView';

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

const DEFAULT_LAYERS = new Set<LayerCategory>(TOURISM_LAYERS.map((l) => l.id));

const EMPTY_COUNTS: Record<LayerCategory, number> = {
  attractions: 0,
  lakes: 0,
  temples: 0,
  trekking: 0,
  hotels: 0,
  viewpoints: 0,
  historical: 0,
  facilities: 0,
};

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Data state from live Express GIS backend
  const [districts, setDistricts] = useState<DistrictInfo[]>([]);
  const [statePolygon, setStatePolygon] = useState<GeoPoint[][]>([]);
  const [allPlaces, setAllPlaces] = useState<PlaceItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Map explorer controls
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [activeLayers, setActiveLayers] = useState<Set<LayerCategory>>(
    () => new Set(DEFAULT_LAYERS)
  );
  const [selectedPlace, setSelectedPlace] = useState<PlaceItem | null>(null);

  // Route visualization state
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const [routeOrigin, setRouteOrigin] = useState<PlaceItem | null>(null);
  const [routeDestination, setRouteDestination] = useState<PlaceItem | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<ComputedRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const fetchAllGisData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [distRes, placesRes] = await Promise.all([
        fetch('/api/districts'),
        fetch('/api/places'),
      ]);
      if (!distRes.ok || !placesRes.ok) {
        throw new Error('Failed to load live geospatial data from server.');
      }
      const distJson = (await distRes.json()) as {
        statePolygon: GeoPoint[][];
        districts: DistrictInfo[];
      };
      const placesJson = (await placesRes.json()) as {
        places: PlaceItem[];
      };
      setStatePolygon(distJson.statePolygon || []);
      setDistricts(distJson.districts || []);
      setAllPlaces(placesJson.places || []);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Unable to connect to GIS backend.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllGisData();
  }, [fetchAllGisData]);

  // Filter places for district & search (used to compute real per-layer counts)
  const districtAndSearchScoped = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPlaces.filter((p) => {
      if (selectedDistrict !== 'All' && p.district !== selectedDistrict) {
        return false;
      }
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.district.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allPlaces, selectedDistrict, searchQuery]);

  const layerCounts = useMemo(() => {
    const counts: Record<LayerCategory, number> = { ...EMPTY_COUNTS };
    for (const p of districtAndSearchScoped) {
      counts[p.category] += 1;
    }
    return counts;
  }, [districtAndSearchScoped]);

  const visiblePlaces = useMemo(() => {
    return districtAndSearchScoped.filter((p) => activeLayers.has(p.category));
  }, [districtAndSearchScoped, activeLayers]);

  const handleToggleLayer = useCallback((layer: LayerCategory) => {
    setActiveLayers((prev) => {
      const next = new Set(prev);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });
  }, []);

  const handleToggleAllLayers = useCallback((enable: boolean) => {
    setActiveLayers(enable ? new Set(DEFAULT_LAYERS) : new Set());
  }, []);

  const handleSelectPlace = useCallback((place: PlaceItem | null) => {
    setSelectedPlace(place);
    if (place) {
      setRoutePanelOpen(false);
    }
  }, []);

  const handleSetRouteOrigin = useCallback((place: PlaceItem | null) => {
    setRouteOrigin(place);
    setSelectedPlace(null);
    setRoutePanelOpen(true);
    setActiveTab('map');
  }, []);

  const handleSetRouteDestination = useCallback((place: PlaceItem | null) => {
    setRouteDestination(place);
    setSelectedPlace(null);
    setRoutePanelOpen(true);
    setActiveTab('map');
  }, []);

  const handleToggleRoutePanel = useCallback(() => {
    setRoutePanelOpen((prev) => {
      const next = !prev;
      if (next) {
        setSelectedPlace(null);
        setActiveTab('map');
      }
      return next;
    });
  }, []);

  const handleExploreDistrict = useCallback((district: string) => {
    setSelectedDistrict(district);
    setSelectedPlace(null);
    setActiveTab('map');
    setSidebarOpen(true);
  }, []);

  const handleExplorePlaceId = useCallback(
    (placeId: string) => {
      const found = allPlaces.find((p) => p.id === placeId);
      if (found) {
        setActiveLayers((prev) => new Set(prev).add(found.category));
        setSelectedDistrict('All');
        setSelectedPlace(found);
        setRoutePanelOpen(false);
        setActiveTab('map');
      }
    },
    [allPlaces]
  );

  const handleSelectTrekOnMap = useCallback((trek: PlaceItem) => {
    setActiveLayers((prev) => new Set(prev).add('trekking'));
    setSelectedDistrict('All');
    setSelectedPlace(trek);
    setRoutePanelOpen(false);
    setActiveTab('map');
  }, []);

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      libraries={['marker', 'routes', 'places']}
      language="en"
      region="IN"
    >
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 text-slate-900">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <TopBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          routePanelOpen={routePanelOpen}
          onToggleRoutePanel={handleToggleRoutePanel}
          mobileMenuOpen={mobileMenuOpen}
          onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        />

        {dataError && (
          <div className="bg-red-50 border-b border-red-200 text-red-800 px-4 py-2 text-xs flex items-center justify-between">
            <span>{dataError}</span>
            <button
              type="button"
              onClick={() => void fetchAllGisData()}
              className="font-semibold underline hover:text-red-950"
            >
              Retry
            </button>
          </div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 flex relative overflow-hidden">
          {activeTab === 'map' && (
            <>
              <ExploreSidebar
                open={sidebarOpen}
                onToggleOpen={() => setSidebarOpen((v) => !v)}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedDistrict={selectedDistrict}
                onDistrictChange={(d) => {
                  setSelectedDistrict(d);
                  setSelectedPlace(null);
                }}
                districts={districts}
                activeLayers={activeLayers}
                onToggleLayer={handleToggleLayer}
                onToggleAllLayers={handleToggleAllLayers}
                layerCounts={layerCounts}
                places={visiblePlaces}
                selectedPlaceId={selectedPlace?.id ?? null}
                onSelectPlace={handleSelectPlace}
                loading={loadingData}
              />

              <div className="flex-1 relative h-full flex">
                <UttarakhandMap
                  places={visiblePlaces}
                  districts={districts}
                  statePolygon={statePolygon}
                  selectedDistrict={selectedDistrict}
                  selectedPlace={selectedPlace}
                  onSelectPlace={handleSelectPlace}
                  routeOrigin={routeOrigin}
                  routeDestination={routeDestination}
                  travelMode={travelMode}
                  onRouteComputed={setRouteSummary}
                  onRouteLoadingChange={setRouteLoading}
                  onRouteError={setRouteError}
                  showTreksLayer={activeLayers.has('trekking')}
                />

                {loadingData && (
                  <div className="absolute top-4 right-4 z-20 inline-flex items-center gap-2 px-3.5 py-2 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-sm text-xs font-medium text-slate-700">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" aria-hidden="true" />
                    <span>Loading live Uttarakhand GIS data...</span>
                  </div>
                )}
              </div>

              <LocationDetailsDrawer
                place={selectedPlace}
                onClose={() => setSelectedPlace(null)}
                onSelectPlace={handleSelectPlace}
                onSetRouteOrigin={handleSetRouteOrigin}
                onSetRouteDestination={handleSetRouteDestination}
              />

              <RoutePlannerDrawer
                open={routePanelOpen}
                onClose={() => setRoutePanelOpen(false)}
                places={allPlaces}
                origin={routeOrigin}
                destination={routeDestination}
                onSelectOrigin={setRouteOrigin}
                onSelectDestination={setRouteDestination}
                travelMode={travelMode}
                onChangeTravelMode={setTravelMode}
                routeSummary={routeSummary}
                routeLoading={routeLoading}
                routeError={routeError}
              />
            </>
          )}

          {activeTab === 'treks' && (
            <TrekkingRoutesView
              places={allPlaces}
              onSelectTrekOnMap={handleSelectTrekOnMap}
            />
          )}

          {activeTab === 'districts' && (
            <DistrictGuideView
              districts={districts}
              onExploreDistrict={handleExploreDistrict}
            />
          )}

          {activeTab === 'dashboard' && (
            <GisDashboardView
              districts={districts}
              onExploreDistrict={handleExploreDistrict}
              onExplorePlaceId={handleExplorePlaceId}
              onDataRefreshed={() => void fetchAllGisData()}
            />
          )}
        </main>
      </div>
    </APIProvider>
  );
}
