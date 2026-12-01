import React, { useMemo, useState } from 'react';
import { Footprints, MapPin, Search, ArrowUpRight, Mountain } from 'lucide-react';
import type { GeoPoint, PlaceItem } from '../types/gis';

interface TrekkingRoutesViewProps {
  places: PlaceItem[];
  onSelectTrekOnMap: (place: PlaceItem) => void;
}

const TrailMiniPreview: React.FC<{ path?: GeoPoint[] }> = ({ path }) => {
  if (!path || path.length < 2) {
    return (
      <div className="w-24 h-14 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-300 shrink-0">
        <Footprints className="w-5 h-5" aria-hidden="true" />
      </div>
    );
  }

  const lats = path.map((p) => p.lat);
  const lngs = path.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(0.0005, maxLat - minLat);
  const spanLng = Math.max(0.0005, maxLng - minLng);

  const svgPts = path
    .map((p) => {
      const x = 8 + ((p.lng - minLng) / spanLng) * 80;
      const y = 48 - ((p.lat - minLat) / spanLat) * 40;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 96 56"
      className="w-24 h-14 rounded-lg bg-red-50/50 border border-red-200/70 shrink-0"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke="#DC2626"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={svgPts}
      />
    </svg>
  );
};

export const TrekkingRoutesView: React.FC<TrekkingRoutesViewProps> = ({
  places,
  onSelectTrekOnMap,
}) => {
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('All');

  const treks = useMemo(() => {
    return places
      .filter((p) => p.category === 'trekking')
      .sort((a, b) => (b.trailLengthKm ?? 0) - (a.trailLengthKm ?? 0));
  }, [places]);

  const districts = useMemo(
    () => Array.from(new Set(treks.map((t) => t.district))).sort(),
    [treks]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return treks.filter((t) => {
      if (districtFilter !== 'All' && t.district !== districtFilter) return false;
      if (
        q &&
        !t.name.toLowerCase().includes(q) &&
        !t.district.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [treks, search, districtFilter]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              Uttarakhand Trekking Routes & Trails
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Real hiking routes, alpine bugyals, and mountain trails extracted from OpenStreetMap & Wikipedia
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search trekking trails..."
                className="pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <select
              aria-label="Filter treks by district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-emerald-600"
            >
              <option value="All">All Districts ({treks.length})</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Footprints className="w-8 h-8 text-slate-300 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-800">No trekking routes matched</p>
            <p className="text-xs text-slate-500 mt-1">
              Clear your search filter or switch back to All Districts.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((trek) => (
              <div
                key={trek.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-red-700">
                        {trek.district} District
                        {trek.difficulty ? ` · ${trek.difficulty}` : ''}
                      </div>
                      <h2 className="font-display text-base font-bold text-slate-900 leading-snug mt-0.5 line-clamp-2">
                        {trek.name}
                      </h2>
                    </div>
                    <TrailMiniPreview path={trek.trailPath} />
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {trek.description}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 font-mono tabular-nums text-slate-600">
                    {trek.trailLengthKm ? (
                      <span>{trek.trailLengthKm} km</span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" aria-hidden="true" />
                        {trek.lat.toFixed(2)}°N
                      </span>
                    )}
                    {trek.elevation && (
                      <span className="inline-flex items-center gap-1">
                        <Mountain className="w-3 h-3 text-teal-700" aria-hidden="true" />
                        {trek.elevation.toLocaleString()} m
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTrekOnMap(trek)}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                  >
                    <span>Show on Map</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
