import React, { useEffect, useState } from 'react';
import {
  RefreshCw,
  ArrowUpRight,
  Mountain,
  MapPin,
  Footprints,
  Compass,
} from 'lucide-react';
import type { DashboardStats, DistrictInfo } from '../types/gis';
import { LAYER_META_MAP, TOURISM_LAYERS } from '../constants/layers';

interface GisDashboardViewProps {
  districts: DistrictInfo[];
  onExploreDistrict: (district: string) => void;
  onExplorePlaceId: (placeId: string) => void;
  onDataRefreshed: () => void;
}

export const GisDashboardView: React.FC<GisDashboardViewProps> = ({
  districts,
  onExploreDistrict,
  onExplorePlaceId,
  onDataRefreshed,
}) => {
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = (district: string) => {
    setLoading(true);
    const qs = district !== 'All' ? `?district=${encodeURIComponent(district)}` : '';
    fetch(`/api/dashboard${qs}`)
      .then((res) => res.json())
      .then((data: DashboardStats) => setStats(data))
      .catch((err) => console.error('Dashboard fetch error:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats(selectedDistrict);
  }, [selectedDistrict]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetch('/api/refresh', { method: 'POST' });
      await loadStats(selectedDistrict);
      onDataRefreshed();
    } catch (err) {
      console.error('Refresh error:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const maxDistrictTotal = stats
    ? Math.max(1, ...stats.districtBreakdown.map((d) => d.total))
    : 1;

  const totalCategorized = stats
    ? TOURISM_LAYERS.reduce((acc, l) => acc + (stats.categoryCounts[l.id] || 0), 0)
    : 1;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              Uttarakhand GIS Analytics
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Live spatial aggregation across 13 districts from OpenStreetMap, Wikipedia, and Open-Meteo
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter analytics by district"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-emerald-600"
            >
              <option value="All">All 13 Districts</option>
              {districts.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Syncing Live Data...' : 'Sync Live Feeds'}</span>
            </button>
          </div>
        </div>

        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Tourism Locations</span>
              <Compass className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-2">
              {loading || !stats ? '—' : stats.totalTourismPlaces.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {stats ? `+ ${stats.totalFacilities} support facilities` : 'Loading...'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Mapped Trekking Trails</span>
              <Footprints className="w-4 h-4 text-red-600" aria-hidden="true" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-2">
              {loading || !stats ? '—' : `${stats.totalTrekkingKm.toLocaleString()} km`}
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {stats ? `${stats.categoryCounts.trekking} routes & trails` : 'Loading...'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Highest Mapped Point</span>
              <Mountain className="w-4 h-4 text-teal-700" aria-hidden="true" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-2">
              {loading || !stats?.highestElevationPlace
                ? '—'
                : `${stats.highestElevationPlace.elevation.toLocaleString()} m`}
            </div>
            <div className="text-xs text-slate-500 mt-1 truncate">
              {stats?.highestElevationPlace
                ? `${stats.highestElevationPlace.name} · ${stats.highestElevationPlace.district}`
                : 'No elevation tagged in scope'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Districts Covered</span>
              <MapPin className="w-4 h-4 text-slate-600" aria-hidden="true" />
            </div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-2">
              {loading || !stats ? '—' : `${stats.districtsCovered} / 13`}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Garhwal & Kumaon divisions
            </div>
          </div>
        </div>

        {/* Main Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* District-wise Attractions Breakdown */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  District-Wise Tourism Distribution
                </h2>
                <p className="text-xs text-slate-500">
                  Click any district bar to inspect its locations on the interactive GIS map
                </p>
              </div>
            </div>

            {loading || !stats ? (
              <div className="space-y-3 py-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-6 bg-slate-100 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                {stats.districtBreakdown.map((row) => {
                  const pct = (row.total / maxDistrictTotal) * 100;
                  return (
                    <button
                      key={row.district}
                      type="button"
                      onClick={() => onExploreDistrict(row.district)}
                      className="w-full group flex items-center gap-3 text-left py-1 hover:bg-slate-50 rounded-lg px-2 transition-colors"
                    >
                      <span className="w-32 text-xs font-medium text-slate-800 group-hover:text-emerald-700 truncate shrink-0">
                        {row.district}
                      </span>
                      <div className="flex-1 h-4 bg-slate-100 rounded overflow-hidden flex">
                        {TOURISM_LAYERS.map((layer) => {
                          const val = row[layer.id as keyof typeof row] as number;
                          if (!val) return null;
                          const segPct = (val / maxDistrictTotal) * 100;
                          return (
                            <div
                              key={layer.id}
                              title={`${layer.label}: ${val}`}
                              style={{
                                width: `${segPct}%`,
                                backgroundColor: layer.color,
                              }}
                              className="h-full transition-all duration-300"
                            />
                          );
                        })}
                        {pct === 0 && <div className="w-0" />}
                      </div>
                      <span className="w-12 text-right font-mono text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                        {row.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Category-Wise Breakdown */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
            <h2 className="font-display text-base font-bold text-slate-900">
              Category-Wise Locations
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              {selectedDistrict === 'All'
                ? 'Statewide layer breakdown'
                : `${selectedDistrict} district breakdown`}
            </p>

            {loading || !stats ? (
              <div className="space-y-3 py-4">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="h-8 bg-slate-100 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-3.5 flex-1">
                {TOURISM_LAYERS.map((layer) => {
                  const count = stats.categoryCounts[layer.id] || 0;
                  const share =
                    totalCategorized > 0 ? Math.round((count / totalCategorized) * 100) : 0;
                  return (
                    <div key={layer.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: layer.color }}
                          />
                          <span className="font-medium text-slate-800 truncate">
                            {layer.label}
                          </span>
                        </div>
                        <div className="font-mono tabular-nums text-slate-700 shrink-0 ml-2">
                          <span className="font-semibold">{count}</span>
                          <span className="text-slate-400 ml-1.5">({share}%)</span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${share}%`,
                            backgroundColor: layer.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Top Elevated Destinations Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Highest Elevated Mapped Destinations
              </h2>
              <p className="text-xs text-slate-500">
                Real elevation values recorded from OpenStreetMap & Open-Meteo terrain models
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-5">Location</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">District</th>
                  <th className="py-2.5 px-4 text-right">Elevation</th>
                  <th className="py-2.5 px-4 text-right">Coordinates</th>
                  <th className="py-2.5 px-5 text-right">Map</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading || !stats ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="py-3 px-5">
                        <div className="h-4 bg-slate-100 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : stats.topElevatedPlaces.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No elevated points tagged in this filter.
                    </td>
                  </tr>
                ) : (
                  stats.topElevatedPlaces.map((item) => {
                    const meta = LAYER_META_MAP[item.category];
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="py-2.5 px-5 font-semibold text-slate-900">
                          {item.name}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{meta.shortLabel}</td>
                        <td className="py-2.5 px-4 text-slate-600">{item.district}</td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {item.elevation.toLocaleString()} m
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-500 tabular-nums">
                          {item.lat.toFixed(3)}°N, {item.lng.toFixed(3)}°E
                        </td>
                        <td className="py-2.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => onExplorePlaceId(item.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                          >
                            <span>Locate</span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Data Provenance Footer */}
        {stats && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 pt-2">
            <div>
              Live Data Sources: {stats.dataSources.join(' · ')}
            </div>
            <div className="font-mono tabular-nums">
              Last Synced: {new Date(stats.lastUpdated).toLocaleString()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
