import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeDashboardStats,
  fetchLiveWeather,
  getDataset,
  getPlaceDetails,
} from './server/services/uttarakhandData.ts';
import type { LayerCategory } from './src/types/gis.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', async (_req, res) => {
    try {
      const ds = await getDataset();
      res.json({
        status: 'ok',
        totalPlaces: ds.places.length,
        districts: ds.districts.length,
        sources: ds.sources,
        fetchedAt: new Date(ds.fetchedAt).toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Health check failed',
      });
    }
  });

  app.get('/api/districts', async (_req, res) => {
    try {
      const ds = await getDataset();
      res.json({
        statePolygon: ds.statePolygon,
        districts: ds.districts,
      });
    } catch (err) {
      console.error('/api/districts error:', err);
      res.status(500).json({ error: 'Failed to load district geospatial boundaries.' });
    }
  });

  app.get('/api/places', async (req, res) => {
    try {
      const ds = await getDataset();
      const district = typeof req.query.district === 'string' ? req.query.district.trim() : 'All';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const categoriesParam =
        typeof req.query.categories === 'string' ? req.query.categories.trim() : '';
      const includeFacilities = req.query.includeFacilities === 'true';

      const activeCategories = categoriesParam
        ? new Set(categoriesParam.split(',').map((c) => c.trim()) as LayerCategory[])
        : null;

      let filtered = ds.places;

      if (!includeFacilities && (!activeCategories || !activeCategories.has('facilities'))) {
        filtered = filtered.filter((p) => p.category !== 'facilities');
      }

      if (district && district !== 'All') {
        filtered = filtered.filter((p) => p.district.toLowerCase() === district.toLowerCase());
      }

      if (activeCategories && activeCategories.size > 0) {
        filtered = filtered.filter((p) => activeCategories.has(p.category));
      }

      if (search) {
        filtered = filtered.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.district.toLowerCase().includes(search) ||
            p.category.toLowerCase().includes(search) ||
            p.description.toLowerCase().includes(search)
        );
      }

      // Compute real layer counts for current district/search scope (before layer toggle filter)
      const layerCounts: Record<LayerCategory, number> = {
        attractions: 0,
        lakes: 0,
        temples: 0,
        trekking: 0,
        hotels: 0,
        viewpoints: 0,
        historical: 0,
        facilities: 0,
      };
      for (const p of ds.places) {
        if (district && district !== 'All' && p.district.toLowerCase() !== district.toLowerCase()) {
          continue;
        }
        if (
          search &&
          !p.name.toLowerCase().includes(search) &&
          !p.district.toLowerCase().includes(search)
        ) {
          continue;
        }
        layerCounts[p.category] += 1;
      }

      res.json({
        places: filtered,
        layerCounts,
        total: filtered.length,
      });
    } catch (err) {
      console.error('/api/places error:', err);
      res.status(500).json({ error: 'Failed to load Uttarakhand tourism locations.' });
    }
  });

  app.get('/api/places/:id/details', async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      if (!id || id.length > 120) {
        res.status(400).json({ error: 'Invalid location identifier.' });
        return;
      }
      const radiusRaw = Number(req.query.radiusKm || 20);
      const radiusKm = Number.isFinite(radiusRaw)
        ? Math.min(Math.max(radiusRaw, 1), 80)
        : 20;

      const details = await getPlaceDetails(id, radiusKm);
      if (!details) {
        res.status(404).json({ error: 'Location not found.' });
        return;
      }
      res.json(details);
    } catch (err) {
      console.error('/api/places/:id/details error:', err);
      res.status(500).json({ error: 'Failed to load location details.' });
    }
  });

  app.get('/api/dashboard', async (req, res) => {
    try {
      const district = typeof req.query.district === 'string' ? req.query.district.trim() : undefined;
      const stats = await computeDashboardStats(district);
      res.json(stats);
    } catch (err) {
      console.error('/api/dashboard error:', err);
      res.status(500).json({ error: 'Failed to compute GIS dashboard statistics.' });
    }
  });

  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 28 ||
      lat > 32 ||
      lng < 77 ||
      lng > 82
    ) {
      res.status(400).json({ error: 'Coordinates outside Uttarakhand bounds.' });
      return;
    }
    const weather = await fetchLiveWeather(lat, lng);
    res.json({ weather });
  });

  app.post('/api/refresh', async (_req, res) => {
    try {
      const ds = await getDataset(true);
      res.json({
        status: 'refreshed',
        totalPlaces: ds.places.length,
        districts: ds.districts.length,
        fetchedAt: new Date(ds.fetchedAt).toISOString(),
      });
    } catch (err) {
      console.error('/api/refresh error:', err);
      res.status(500).json({ error: 'Failed to refresh live geospatial dataset.' });
    }
  });

  // Public OSRM fallback routing proxy if Google Routes cannot route an unmapped Himalayan track
  app.get('/api/route/osrm', async (req, res) => {
    const oLat = Number(req.query.oLat);
    const oLng = Number(req.query.oLng);
    const dLat = Number(req.query.dLat);
    const dLng = Number(req.query.dLng);
    const mode = req.query.mode === 'WALKING' ? 'foot' : 'driving';
    if (
      ![oLat, oLng, dLat, dLng].every((v) => Number.isFinite(v)) ||
      oLat < 28 ||
      oLat > 32 ||
      dLat < 28 ||
      dLat > 32
    ) {
      res.status(400).json({ error: 'Invalid route coordinates.' });
      return;
    }
    try {
      const url = `https://router.project-osrm.org/route/v1/${mode}/${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson&steps=true`;
      const upstream = await fetch(url, {
        headers: { 'User-Agent': 'GeoExploreUttarakhand/1.0' },
      });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Routing service unavailable.' });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch {
      res.status(502).json({ error: 'Failed to fetch fallback route.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[GeoExplore Uttarakhand] Server running on http://0.0.0.0:${PORT}`);
    // Pre-warm real OSM + Wikipedia + Nominatim dataset asynchronously
    void getDataset().catch((err) => console.error('Initial dataset warm-up error:', err));
  });
}

startServer();
