import type { LayerCategory } from '../types/gis';

export interface LayerMeta {
  id: LayerCategory;
  label: string;
  shortLabel: string;
  color: string;
  borderColor: string;
  bgTint: string;
  textTint: string;
  description: string;
}

export const TOURISM_LAYERS: LayerMeta[] = [
  {
    id: 'attractions',
    label: 'Tourist Attractions',
    shortLabel: 'Attractions',
    color: '#059669',
    borderColor: '#047857',
    bgTint: 'bg-emerald-50',
    textTint: 'text-emerald-700',
    description: 'Hill stations, parks, waterfalls, wildlife & scenic hubs',
  },
  {
    id: 'lakes',
    label: 'Lakes & Waterbodies',
    shortLabel: 'Lakes',
    color: '#0284C7',
    borderColor: '#0369A1',
    bgTint: 'bg-sky-50',
    textTint: 'text-sky-700',
    description: 'Glacial tals, natural lakes & mountain reservoirs',
  },
  {
    id: 'temples',
    label: 'Temples & Sacred Sites',
    shortLabel: 'Temples',
    color: '#D97706',
    borderColor: '#B45309',
    bgTint: 'bg-amber-50',
    textTint: 'text-amber-700',
    description: 'Char Dham shrines, ancient temples, ashrams & monasteries',
  },
  {
    id: 'trekking',
    label: 'Trekking Routes',
    shortLabel: 'Treks',
    color: '#DC2626',
    borderColor: '#B91C1C',
    bgTint: 'bg-red-50',
    textTint: 'text-red-700',
    description: 'Alpine trails, bugyals, high passes & hiking corridors',
  },
  {
    id: 'viewpoints',
    label: 'Viewpoints & Peaks',
    shortLabel: 'Viewpoints',
    color: '#0D9488',
    borderColor: '#0F766E',
    bgTint: 'bg-teal-50',
    textTint: 'text-teal-700',
    description: 'Himalayan summits, ridges & panoramic sunset points',
  },
  {
    id: 'historical',
    label: 'Historical Places',
    shortLabel: 'Historical',
    color: '#9333EA',
    borderColor: '#7E22CE',
    bgTint: 'bg-purple-50',
    textTint: 'text-purple-700',
    description: 'Forts, colonial heritage, museums & monuments',
  },
  {
    id: 'hotels',
    label: 'Hotels & Stays',
    shortLabel: 'Hotels',
    color: '#4F46E5',
    borderColor: '#4338CA',
    bgTint: 'bg-indigo-50',
    textTint: 'text-indigo-700',
    description: 'Resorts, mountain lodges & heritage guest houses',
  },
];

export const LAYER_META_MAP: Record<LayerCategory, LayerMeta> = {
  attractions: TOURISM_LAYERS[0],
  lakes: TOURISM_LAYERS[1],
  temples: TOURISM_LAYERS[2],
  trekking: TOURISM_LAYERS[3],
  viewpoints: TOURISM_LAYERS[4],
  historical: TOURISM_LAYERS[5],
  hotels: TOURISM_LAYERS[6],
  facilities: {
    id: 'facilities',
    label: 'Essential Facilities',
    shortLabel: 'Facilities',
    color: '#475569',
    borderColor: '#334155',
    bgTint: 'bg-slate-100',
    textTint: 'text-slate-700',
    description: 'Hospitals, fuel stations, bus stands & emergency support',
  },
};
