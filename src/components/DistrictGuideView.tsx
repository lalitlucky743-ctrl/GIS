import React from 'react';
import { ArrowUpRight, Mountain } from 'lucide-react';
import type { DistrictInfo, GeoPoint } from '../types/gis';
import { TOURISM_LAYERS } from '../constants/layers';

interface DistrictGuideViewProps {
  districts: DistrictInfo[];
  onExploreDistrict: (district: string) => void;
}

const DistrictSilhouette: React.FC<{ polygon: GeoPoint[][] }> = ({ polygon }) => {
  const allPts = polygon.flat();
  if (allPts.length < 3) {
    return <div className="w-16 h-16 rounded-lg bg-slate-100 shrink-0" />;
  }

  const lats = allPts.map((p) => p.lat);
  const lngs = allPts.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(0.01, maxLat - minLat);
  const spanLng = Math.max(0.01, maxLng - minLng);

  return (
    <svg
      viewBox="0 0 64 64"
      className="w-16 h-16 rounded-lg bg-emerald-50/50 border border-emerald-200/70 shrink-0"
      aria-hidden="true"
    >
      {polygon.map((ring, idx) => {
        const pts = ring
          .map((p) => {
            const x = 6 + ((p.lng - minLng) / spanLng) * 52;
            const y = 58 - ((p.lat - minLat) / spanLat) * 52;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={idx}
            points={pts}
            fill="rgba(5, 150, 105, 0.16)"
            stroke="#059669"
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
};

export const DistrictGuideView: React.FC<DistrictGuideViewProps> = ({
  districts,
  onExploreDistrict,
}) => {
  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="pb-4 border-b border-slate-200">
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            13 Districts of Uttarakhand
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Explore Garhwal and Kumaon districts with real spatial boundaries and indexed tourism categories
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {districts.map((d) => (
            <div
              key={d.name}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {d.name}
                    </h2>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {d.totalPlaces} tourism locations
                    </div>
                    {d.highestElevation && (
                      <div className="text-xs text-slate-600 font-mono tabular-nums mt-1 inline-flex items-center gap-1">
                        <Mountain className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                        <span>Peak {d.highestElevation.toLocaleString()} m</span>
                      </div>
                    )}
                  </div>
                  <DistrictSilhouette polygon={d.polygon} />
                </div>

                {/* Clean 2-col category summary */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs pt-2 border-t border-slate-100">
                  {TOURISM_LAYERS.map((layer) => (
                    <div
                      key={layer.id}
                      className="flex items-center justify-between text-slate-600"
                    >
                      <span className="truncate">{layer.shortLabel}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {d.categoryCounts[layer.id] || 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-mono text-slate-400 tabular-nums">
                  {d.center.lat.toFixed(2)}°N, {d.center.lng.toFixed(2)}°E
                </span>
                <button
                  type="button"
                  onClick={() => onExploreDistrict(d.name)}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                >
                  <span>Explore District</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
