import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ViteDevServer } from 'vite';
import {
  apiErrorHandler,
  createRateLimitMiddleware,
  createTtlCache,
  securityHeadersMiddleware,
} from './src/server/hardening.ts';
import type {
  ArudhaExceptionMode,
  AyanamsaId,
  BacktestCohortCase,
  BirthInput,
  BtrEventCategory,
  BtrLifeEvent,
  BtrLockedWeights,
  CalculationConfig,
  DashaPeriodLevel,
  DashaSystemId,
  DashaYearMode,
  GulikaMode,
  HouseSystemId,
  JaiminiKarakaScheme,
  MuhurtaActivityId,
  NodeMode,
  ResearchRuleDefinition,
  SynthesisDomainId,
  VargaVariant,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_AYANAMSAS = new Set<AyanamsaId>([
  'lahiri',
  'true_chitrapaksha',
  'raman',
  'kp',
  'fagan_bradley',
]);
const VALID_HOUSES = new Set<HouseSystemId>(['whole_sign', 'equal', 'sripati', 'placidus']);
const VALID_NODES = new Set<NodeMode>(['true', 'mean']);
const VALID_DASHA_MODES = new Set<DashaYearMode>(['solar_365_2425', 'savana_360']);
const VALID_GULIKA_MODES = new Set<GulikaMode>(['separate_start_middle', 'identical_start']);
const VALID_VARGA_VARIANTS = new Set<VargaVariant>(['bphs_standard', 'parivritti_jagannatha']);
const VALID_JAIMINI_SCHEMES = new Set<JaiminiKarakaScheme>(['seven', 'eight']);
const VALID_ARUDHA_MODES = new Set<ArudhaExceptionMode>(['bphs_standard', 'strict_no_exception']);
const VALID_MUHURTA_ACTIVITIES = new Set<MuhurtaActivityId>([
  'business',
  'travel',
  'marriage',
  'education',
  'property',
  'medical',
]);
const VALID_DASHA_SYSTEMS = new Set<DashaSystemId>([
  'vimshottari',
  'yogini',
  'ashtottari',
  'kalachakra',
  'chara',
  'narayana',
  'shodashottari',
  'dwadashottari',
  'panchottari',
  'shatabdika',
  'chaturashiti_sama',
  'dwisaptati_sama',
  'shashtihayani',
  'shoola',
]);
const VALID_DASHA_LEVELS = new Set<DashaPeriodLevel>(['maha', 'antar', 'pratyantar', 'sukshma']);
const VALID_SYNTHESIS_DOMAINS = new Set<SynthesisDomainId>([
  'career_promotion',
  'job_change',
  'business_ventures',
  'wealth_finance',
  'marriage_partnership',
  'education_exams',
  'property_home',
  'foreign_travel',
  'children_progeny',
  'health_wellbeing',
]);
type EngineModules = {
  ephemeris: typeof import('./src/engine/ephemeris.ts');
  timezone: typeof import('./src/engine/timezone.ts');
  validBtrCategories: Set<BtrEventCategory>;
};

let engineModulesPromise: Promise<EngineModules> | null = null;

function getEngineModules(): Promise<EngineModules> {
  if (!engineModulesPromise) {
    engineModulesPromise = Promise.all([
      import('./src/engine/ephemeris.ts'),
      import('./src/engine/timezone.ts'),
      import('./src/engine/btr.ts'),
    ])
      .then(([ephemeris, timezone, btr]) => ({
        ephemeris,
        timezone,
        validBtrCategories: new Set<BtrEventCategory>(
          Object.keys(btr.BTR_EVENT_SPECS) as BtrEventCategory[],
        ),
      }))
      .catch((err) => {
        engineModulesPromise = null;
        throw err;
      });
  }
  return engineModulesPromise;
}

function parseBirthInput(body: unknown): BirthInput {
  if (!body || typeof body !== 'object') {
    throw new Error('Request payload must be a JSON object.');
  }
  const b = body as Record<string, unknown>;
  const birthDate = typeof b.birthDate === 'string' ? b.birthDate.trim() : '';
  const birthTime = typeof b.birthTime === 'string' ? b.birthTime.trim() : '';
  const latitude = Number(b.latitude);
  const longitude = Number(b.longitude);
  const placeName =
    typeof b.placeName === 'string' ? b.placeName.trim().slice(0, 120) : 'Custom Coordinates';
  const uncertaintyMinutes = Number.isFinite(Number(b.uncertaintyMinutes))
    ? Math.max(1, Math.min(60, Math.round(Number(b.uncertaintyMinutes))))
    : 5;
  const manualIanaZone =
    typeof b.manualIanaZone === 'string' && b.manualIanaZone.trim().length > 0
      ? b.manualIanaZone.trim().slice(0, 64)
      : undefined;
  const rawManualOffset = b.manualUtcOffsetMinutes;
  const manualUtcOffsetMinutes =
    rawManualOffset !== undefined &&
    rawManualOffset !== null &&
    rawManualOffset !== '' &&
    Number.isFinite(Number(rawManualOffset))
      ? Math.max(-720, Math.min(840, Math.round(Number(rawManualOffset))))
      : undefined;
  const isBirthTimeUnknown = Boolean(b.isBirthTimeUnknown);
  const unknownTimeReference =
    b.unknownTimeReference === 'sunrise' ? ('sunrise' as const) : ('noon' as const);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    throw new Error('birthDate must be formatted as YYYY-MM-DD.');
  }
  const safeBirthTime = isBirthTimeUnknown && !birthTime ? '12:00:00' : birthTime;
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(safeBirthTime)) {
    throw new Error('birthTime must be formatted as HH:mm or HH:mm:ss.');
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error('latitude must be a valid number between -90 and 90.');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('longitude must be a valid number between -180 and 180.');
  }

  return {
    birthDate,
    birthTime: safeBirthTime,
    latitude,
    longitude,
    placeName,
    uncertaintyMinutes,
    manualIanaZone,
    manualUtcOffsetMinutes,
    isBirthTimeUnknown,
    unknownTimeReference: isBirthTimeUnknown ? unknownTimeReference : undefined,
  };
}

function parseConfig(raw: unknown): CalculationConfig {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ayanamsa = VALID_AYANAMSAS.has(c.ayanamsa as AyanamsaId)
    ? (c.ayanamsa as AyanamsaId)
    : 'lahiri';
  const houseSystem = VALID_HOUSES.has(c.houseSystem as HouseSystemId)
    ? (c.houseSystem as HouseSystemId)
    : 'whole_sign';
  const nodeMode = VALID_NODES.has(c.nodeMode as NodeMode)
    ? (c.nodeMode as NodeMode)
    : 'true';
  const dashaYearMode = VALID_DASHA_MODES.has(c.dashaYearMode as DashaYearMode)
    ? (c.dashaYearMode as DashaYearMode)
    : 'solar_365_2425';
  const gulikaMode = VALID_GULIKA_MODES.has(c.gulikaMode as GulikaMode)
    ? (c.gulikaMode as GulikaMode)
    : 'separate_start_middle';
  const vargaVariant = VALID_VARGA_VARIANTS.has(c.vargaVariant as VargaVariant)
    ? (c.vargaVariant as VargaVariant)
    : 'bphs_standard';
  const jaiminiKarakaScheme = VALID_JAIMINI_SCHEMES.has(
    c.jaiminiKarakaScheme as JaiminiKarakaScheme,
  )
    ? (c.jaiminiKarakaScheme as JaiminiKarakaScheme)
    : 'seven';
  const arudhaExceptionMode = VALID_ARUDHA_MODES.has(
    c.arudhaExceptionMode as ArudhaExceptionMode,
  )
    ? (c.arudhaExceptionMode as ArudhaExceptionMode)
    : 'bphs_standard';
  return {
    ayanamsa,
    houseSystem,
    nodeMode,
    dashaYearMode,
    gulikaMode,
    vargaVariant,
    jaiminiKarakaScheme,
    arudhaExceptionMode,
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '128kb' }));

  const geocodeCache = createTtlCache<{ results: unknown[]; source: string }>({
    ttlMs: 60 * 60 * 1000, // 1 hour
    maxEntries: 500,
  });
  const eventScannerCache = createTtlCache<unknown>({
    ttlMs: 15 * 60 * 1000, // 15 minutes
    maxEntries: 64,
  });
  const ashtakavargaTriggerCache = createTtlCache<unknown>({
    ttlMs: 15 * 60 * 1000, // 15 minutes
    maxEntries: 96,
  });
  const synthesisCache = createTtlCache<unknown>({
    ttlMs: 10 * 60 * 1000, // 10 minutes
    maxEntries: 64,
  });
  const dashaPredictionCache = createTtlCache<unknown>({
    ttlMs: 10 * 60 * 1000, // 10 minutes
    maxEntries: 96,
  });
  let lastNominatimCallAt = 0;

  const geocodeRateLimit = createRateLimitMiddleware(
    { windowMs: 60_000, max: 20 },
    'Too many city search requests. Please wait a moment and try again.',
  );
  const ephemerisRateLimit = createRateLimitMiddleware(
    { windowMs: 60_000, max: 120 },
    'Too many calculation requests. Please wait a moment and try again.',
  );
  const heavyComputeRateLimit = createRateLimitMiddleware(
    { windowMs: 60_000, max: 15 },
    'Too many intensive scans requested. Please wait a minute and try again.',
  );

  app.use('/api/ephemeris', ephemerisRateLimit);
  app.use(
    ['/api/ephemeris/event-scanner', '/api/ephemeris/ashtakavarga-trigger-scan', '/api/ephemeris/btr', '/api/ephemeris/backtest', '/api/ephemeris/backtest-batch'],
    heavyComputeRateLimit,
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'siddhanta-ephemeris', phase: 7 });
  });

  // Stateless timezone & historical DST resolver (no birth PII logged or persisted)
  app.post('/api/ephemeris/timezone', async (req, res) => {
    try {
      const birth = parseBirthInput(req.body);
      const { timezone } = await getEngineModules();
      const resolved = timezone.resolveHistoricalTimezone(
        birth.latitude,
        birth.longitude,
        birth.birthDate,
        birth.birthTime,
        birth.manualIanaZone,
        birth.manualUtcOffsetMinutes,
      );
      res.json(resolved);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to resolve timezone.';
      res.status(400).json({ error: message });
    }
  });

  // Safe server-side city geocoding proxy (OpenStreetMap Nominatim with TTL cache, spacing & rate limit)
  app.get('/api/geocode', geocodeRateLimit, async (req, res) => {
    try {
      const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (rawQ.length < 2 || rawQ.length > 100) {
        res.status(400).json({ error: 'Query must be between 2 and 100 characters.' });
        return;
      }
      const cacheKey = rawQ.toLowerCase();
      const cached = geocodeCache.get(cacheKey);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }
      // Respect Nominatim's 1 req/sec policy with clean fallback
      const now = Date.now();
      if (now - lastNominatimCallAt < 1100) {
        res.json({ results: [], source: 'fallback' });
        return;
      }
      lastNominatimCallAt = now;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=8&addressdetails=1&q=${encodeURIComponent(rawQ)}`;
        const upstream = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'SiddhantaAstrologyWorkbench/1.0 (geocoding)',
            'Accept-Language': 'en',
          },
        });
        if (!upstream.ok) {
          res.json({ results: [], source: 'fallback' });
          return;
        }
        const rows = (await upstream.json()) as Array<{
          display_name?: string;
          lat?: string;
          lon?: string;
          address?: { city?: string; town?: string; village?: string; state?: string; country?: string };
        }>;
        const { timezone } = await getEngineModules();
        const results = rows
          .map((r) => {
            const lat = Number(r.lat);
            const lon = Number(r.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            let ianaZone = 'UTC';
            try {
              const tz = timezone.resolveHistoricalTimezone(lat, lon, '2000-01-01', '12:00:00');
              ianaZone = tz.ianaZone;
            } catch {
              ianaZone = 'UTC';
            }
            const name =
              r.address?.city ||
              r.address?.town ||
              r.address?.village ||
              (r.display_name ? r.display_name.split(',')[0].trim() : rawQ);
            const country = r.address?.country || '';
            const state = r.address?.state || '';
            const label = [name, state && state !== name ? state : '', country]
              .filter(Boolean)
              .join(', ');
            return {
              label: label || r.display_name || name,
              country: country || 'Location',
              latitude: Number(lat.toFixed(4)),
              longitude: Number(lon.toFixed(4)),
              ianaZone,
            };
          })
          .filter(Boolean);
        const payload = { results, source: 'nominatim' };
        geocodeCache.set(cacheKey, payload);
        res.json(payload);
      } finally {
        clearTimeout(timer);
      }
    } catch {
      res.json({ results: [], source: 'fallback' });
    }
  });

  // Stateless Swiss Ephemeris + Full Parashari + Multi-Dasha + Sensitivity endpoint
  app.post('/api/ephemeris/calculate', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth ?? payload);
      const config = parseConfig(payload?.config);
      const kpAyanamsaVariant =
        payload?.kpAyanamsaVariant === 'kp_new'
          ? 'kp_new'
          : payload?.kpAyanamsaVariant === 'kp_old'
            ? 'kp_old'
            : undefined;
      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateChart(birth, config, Date.now(), kpAyanamsaVariant);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ephemeris calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Swiss Ephemeris Transit Overlay onto Natal Ashtakavarga & Gochara/Vedha
  app.post('/api/ephemeris/transits', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);
      const transitDate =
        typeof payload?.transitDate === 'string' ? payload.transitDate.trim() : '';
      const transitTime =
        typeof payload?.transitTime === 'string' ? payload.transitTime.trim() : '12:00:00';
      const observerTimezone =
        typeof payload?.observerTimezone === 'string' && payload.observerTimezone.trim().length > 0
          ? payload.observerTimezone.trim().slice(0, 64)
          : undefined;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(transitDate)) {
        throw new Error('transitDate must be formatted as YYYY-MM-DD.');
      }
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(transitTime)) {
        throw new Error('transitTime must be formatted as HH:mm or HH:mm:ss.');
      }
      const kpAyanamsaVariant =
        payload?.kpAyanamsaVariant === 'kp_new'
          ? 'kp_new'
          : payload?.kpAyanamsaVariant === 'kp_old'
            ? 'kp_old'
            : undefined;
      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateTransitOverlay(
        birth,
        config,
        transitDate,
        transitTime,
        observerTimezone,
        kpAyanamsaVariant,
      );
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transit overlay calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Forward Ashtakavarga Trigger Scanner (Vimshottari dasha × high-bindu transits)
  app.post('/api/ephemeris/ashtakavarga-trigger-scan', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);
      const startDateIso =
        typeof payload?.startDateIso === 'string' ? payload.startDateIso.trim() : '';
      if (startDateIso && !/^\d{4}-\d{2}-\d{2}$/.test(startDateIso)) {
        throw new Error('startDateIso must be formatted as YYYY-MM-DD.');
      }
      const rawMonths = Number(payload?.horizonMonths);
      const horizonMonths: 6 | 12 | 24 = rawMonths === 12 || rawMonths === 24 ? rawMonths : 6;
      const rawCadence = Number(payload?.cadenceDays);
      const cadenceDays = rawCadence === 3 || rawCadence === 7 ? rawCadence : 5;

      const cacheKey = JSON.stringify({ birth, config, startDateIso: startDateIso ?? '', horizonMonths, cadenceDays });
      const cachedScan = ashtakavargaTriggerCache.get(cacheKey);
      if (cachedScan) {
        res.setHeader('X-Cache', 'HIT');
        res.json(cachedScan);
        return;
      }

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateAshtakavargaTriggerScan({
        birth,
        config,
        startDateIso: startDateIso || undefined,
        horizonMonths,
        cadenceDays,
      });
      ashtakavargaTriggerCache.set(cacheKey, result);
      res.setHeader('X-Cache', 'MISS');
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ashtakavarga trigger scan failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Daily Timing (Panchang, Hora, Chaughadia, Rahu Kalam, Tara/Chandra Bala)
  app.post('/api/ephemeris/daily-timing', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const date = typeof payload?.date === 'string' ? payload.date.trim() : '';
      const time = typeof payload?.time === 'string' ? payload.time.trim() : '09:00:00';
      const latitude = Number(payload?.latitude);
      const longitude = Number(payload?.longitude);
      const placeName =
        typeof payload?.placeName === 'string'
          ? payload.placeName.trim().slice(0, 120)
          : 'Selected Location';
      const ayanamsa = VALID_AYANAMSAS.has(payload?.ayanamsa as AyanamsaId)
        ? (payload.ayanamsa as AyanamsaId)
        : 'lahiri';
      const natalMoonLon = Number(payload?.natalMoonLon);

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error('date must be formatted as YYYY-MM-DD.');
      }
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(time)) {
        throw new Error('time must be formatted as HH:mm or HH:mm:ss.');
      }
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        throw new Error('latitude must be between -90 and 90.');
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        throw new Error('longitude must be between -180 and 180.');
      }
      if (!Number.isFinite(natalMoonLon)) {
        throw new Error('natalMoonLon must be a valid longitude in degrees.');
      }

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateDailyTiming(
        date,
        time,
        latitude,
        longitude,
        placeName,
        ayanamsa,
        natalMoonLon,
      );
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Daily timing calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless KP Ruling Planets for any query date, time, location & ayanamsa
  app.post('/api/ephemeris/kp-ruling-planets', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const queryDate = typeof payload?.queryDate === 'string' ? payload.queryDate.trim() : '';
      const queryTime =
        typeof payload?.queryTime === 'string' ? payload.queryTime.trim() : '12:00:00';
      const latitude = Number(payload?.latitude);
      const longitude = Number(payload?.longitude);
      const placeName =
        typeof payload?.placeName === 'string'
          ? payload.placeName.trim().slice(0, 120)
          : 'Query Location';
      const ayanamsa = VALID_AYANAMSAS.has(payload?.ayanamsa as AyanamsaId)
        ? (payload.ayanamsa as AyanamsaId)
        : 'kp';
      const nodeMode = VALID_NODES.has(payload?.nodeMode as NodeMode)
        ? (payload.nodeMode as NodeMode)
        : 'true';

      if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
        throw new Error('queryDate must be formatted as YYYY-MM-DD.');
      }
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(queryTime)) {
        throw new Error('queryTime must be formatted as HH:mm or HH:mm:ss.');
      }
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        throw new Error('latitude must be between -90 and 90.');
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        throw new Error('longitude must be between -180 and 180.');
      }

      const kpAyanamsaVariant =
        payload?.kpAyanamsaVariant === 'kp_new'
          ? 'kp_new'
          : payload?.kpAyanamsaVariant === 'kp_old'
            ? 'kp_old'
            : undefined;
      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateKpRulingPlanets(
        queryDate,
        queryTime,
        latitude,
        longitude,
        placeName,
        ayanamsa,
        nodeMode,
        kpAyanamsaVariant,
      );
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'KP Ruling Planets calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Tajika Varshaphala (Exact Solar Return Chart, Muntha, Sahams, Yogas & Mudda Dasha)
  app.post('/api/ephemeris/tajika', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);
      const varshaYear = Number(payload?.varshaYear);
      const birthYear = Number(birth.birthDate.slice(0, 4));
      if (!Number.isFinite(varshaYear) || varshaYear < birthYear || varshaYear > birthYear + 150) {
        throw new Error(`varshaYear must be between ${birthYear} and ${birthYear + 150}.`);
      }
      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateTajikaVarshaphala(birth, config, Math.round(varshaYear));
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Tajika Varshaphala calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Phase 4 Classical Chakras (9x9 Sarvatobhadra + 5 Chakras with live transits)
  app.post('/api/ephemeris/chakras', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);
      const transitDate =
        typeof payload?.transitDate === 'string' ? payload.transitDate.trim() : '';
      const transitTime =
        typeof payload?.transitTime === 'string' ? payload.transitTime.trim() : '12:00:00';
      const nameSound =
        typeof payload?.nameSound === 'string' ? payload.nameSound.trim().slice(0, 12) : 'A';
      const sbcRayMode =
        payload?.sbcRayMode === '3-ray'
          ? '3-ray'
          : payload?.sbcRayMode === 'hybrid-3-ray'
            ? 'hybrid-3-ray'
            : '2-ray';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(transitDate)) {
        throw new Error('transitDate must be formatted as YYYY-MM-DD.');
      }
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(transitTime)) {
        throw new Error('transitTime must be formatted as HH:mm or HH:mm:ss.');
      }
      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateChakrasBundle(
        birth,
        config,
        transitDate,
        transitTime,
        nameSound,
        sbcRayMode,
      );
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Chakras calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // 180-day slow-mover SBC shift timeline (Jupiter, Saturn, Rahu, Ketu)
  app.post('/api/ephemeris/sbc-timeline', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);
      const anchorDate =
        typeof payload?.anchorDate === 'string' ? payload.anchorDate.trim() : '';
      const nameSound =
        typeof payload?.nameSound === 'string' ? payload.nameSound.trim().slice(0, 12) : 'A';
      const sbcRayMode =
        payload?.sbcRayMode === '3-ray'
          ? '3-ray'
          : payload?.sbcRayMode === 'hybrid-3-ray'
            ? 'hybrid-3-ray'
            : '2-ray';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(anchorDate)) {
        throw new Error('anchorDate must be formatted as YYYY-MM-DD.');
      }
      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateSbcSlowMoverTimeline({
        birth,
        config,
        anchorDate,
        nameSound,
        sbcRayMode,
        lookbackDays: 90,
        forwardDays: 180,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SBC timeline calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless KP Horary Prashna (KP Reader VI: 1-249, 1-108, 1-2193, 1-27, 1-12 & live moment)
  app.post('/api/ephemeris/kp-horary', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const config = parseConfig(payload?.config);
      const question = typeof payload?.question === 'string' ? payload.question.slice(0, 400) : '';
      const validRanges = new Set(['1-249', '1-108', '1-2193', '1-27', '1-12', 'live']);
      const rangeId = (
        typeof payload?.rangeId === 'string' && validRanges.has(payload.rangeId)
          ? payload.rangeId
          : '1-249'
      ) as '1-249' | '1-108' | '1-2193' | '1-27' | '1-12' | 'live';
      const overrideDomain =
        typeof payload?.overrideDomain === 'string' ? payload.overrideDomain : 'auto';
      const seedNumber = Number.isFinite(Number(payload?.seedNumber))
        ? Math.round(Number(payload.seedNumber))
        : 1;
      const queryDate =
        typeof payload?.queryDate === 'string' ? payload.queryDate.trim() : '';
      const queryTime =
        typeof payload?.queryTime === 'string' ? payload.queryTime.trim() : '12:00:00';
      const latitude = Number(payload?.latitude);
      const longitude = Number(payload?.longitude);
      const placeName =
        typeof payload?.placeName === 'string' ? payload.placeName.trim() : 'Query Location';
      const manualIanaZone =
        typeof payload?.manualIanaZone === 'string' && payload.manualIanaZone.trim()
          ? payload.manualIanaZone.trim()
          : undefined;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
        throw new Error('queryDate must be formatted as YYYY-MM-DD.');
      }
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(queryTime)) {
        throw new Error('queryTime must be formatted as HH:mm or HH:mm:ss.');
      }
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        throw new Error('latitude must be between -90 and 90.');
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        throw new Error('longitude must be between -180 and 180.');
      }

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateKpHoraryChart({
        question,
        overrideDomain: overrideDomain as never,
        rangeId,
        seedNumber,
        queryDate,
        queryTime,
        latitude,
        longitude,
        placeName,
        manualIanaZone,
        config,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'KP Horary calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Phase 4 Prashna, Ashtamangala, Muhurta, Pancha Pakshi & Swara Shastra
  app.post('/api/ephemeris/prashna-muhurta', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);
      const queryDate =
        typeof payload?.queryDate === 'string' ? payload.queryDate.trim() : '';
      const queryTime =
        typeof payload?.queryTime === 'string' ? payload.queryTime.trim() : '12:00:00';
      const activity = VALID_MUHURTA_ACTIVITIES.has(payload?.activity as MuhurtaActivityId)
        ? (payload.activity as MuhurtaActivityId)
        : 'business';
      const arudhaSeedNumber = Number.isFinite(Number(payload?.arudhaSeedNumber))
        ? Math.max(1, Math.min(108, Math.round(Number(payload.arudhaSeedNumber))))
        : 12;
      const rawAshta = Array.isArray(payload?.ashtamangalaNumbers)
        ? payload.ashtamangalaNumbers
        : [3, 5, 7];
      const ashtamangalaNumbers: [number, number, number] = [
        Math.max(1, Math.min(8, Math.round(Number(rawAshta[0]) || 3))),
        Math.max(1, Math.min(8, Math.round(Number(rawAshta[1]) || 5))),
        Math.max(1, Math.min(8, Math.round(Number(rawAshta[2]) || 7))),
      ];

      if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
        throw new Error('queryDate must be formatted as YYYY-MM-DD.');
      }
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(queryTime)) {
        throw new Error('queryTime must be formatted as HH:mm or HH:mm:ss.');
      }

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculatePrashnaMuhurtaBundle({
        birth,
        config,
        queryDate,
        queryTime,
        activity,
        arudhaSeedNumber,
        ashtamangalaNumbers,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Prashna/Muhurta calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Multi-Book Dasha + Live Transit Prediction (KP Reader III, KP House Groupings, Naadi Transit Secrets, Jaimini Chara)
  app.post('/api/ephemeris/dasha-prediction', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);

      const dashaSystemId = VALID_DASHA_SYSTEMS.has(payload?.dashaSystemId as DashaSystemId)
        ? (payload.dashaSystemId as DashaSystemId)
        : 'vimshottari';
      const level = VALID_DASHA_LEVELS.has(payload?.level as DashaPeriodLevel)
        ? (payload.level as DashaPeriodLevel)
        : 'antar';

      const mdLord = typeof payload?.mdLord === 'string' ? payload.mdLord.trim().slice(0, 60) : '';
      if (!mdLord) {
        throw new Error('mdLord is required.');
      }
      const mdSubLabel =
        typeof payload?.mdSubLabel === 'string' ? payload.mdSubLabel.trim().slice(0, 60) : undefined;
      const adLord =
        typeof payload?.adLord === 'string' && payload.adLord.trim()
          ? payload.adLord.trim().slice(0, 60)
          : undefined;
      const adSubLabel =
        typeof payload?.adSubLabel === 'string' ? payload.adSubLabel.trim().slice(0, 60) : undefined;
      const pdLord =
        typeof payload?.pdLord === 'string' && payload.pdLord.trim()
          ? payload.pdLord.trim().slice(0, 60)
          : undefined;
      const pdSubLabel =
        typeof payload?.pdSubLabel === 'string' ? payload.pdSubLabel.trim().slice(0, 60) : undefined;
      const sdLord =
        typeof payload?.sdLord === 'string' && payload.sdLord.trim()
          ? payload.sdLord.trim().slice(0, 60)
          : undefined;
      const sdSubLabel =
        typeof payload?.sdSubLabel === 'string' ? payload.sdSubLabel.trim().slice(0, 60) : undefined;

      const startDateIso =
        typeof payload?.startDateIso === 'string' ? payload.startDateIso.trim() : '';
      const endDateIso =
        typeof payload?.endDateIso === 'string' ? payload.endDateIso.trim() : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDateIso) || !/^\d{4}-\d{2}-\d{2}$/.test(endDateIso)) {
        throw new Error('startDateIso and endDateIso must be formatted as YYYY-MM-DD.');
      }

      const transitDate =
        typeof payload?.transitDate === 'string' && payload.transitDate.trim()
          ? payload.transitDate.trim()
          : undefined;
      if (transitDate && !/^\d{4}-\d{2}-\d{2}$/.test(transitDate)) {
        throw new Error('transitDate must be formatted as YYYY-MM-DD.');
      }
      const transitTime =
        typeof payload?.transitTime === 'string' && payload.transitTime.trim()
          ? payload.transitTime.trim()
          : '12:00:00';
      if (!/^\d{2}:\d{2}(:\d{2})?$/.test(transitTime)) {
        throw new Error('transitTime must be formatted as HH:mm or HH:mm:ss.');
      }

      const kpAyanamsaVariant =
        payload?.kpAyanamsaVariant === 'kp_new'
          ? 'kp_new'
          : payload?.kpAyanamsaVariant === 'kp_old'
            ? 'kp_old'
            : undefined;

      const cacheKey = JSON.stringify({
        birth,
        config,
        dashaSystemId,
        level,
        mdLord,
        mdSubLabel: mdSubLabel ?? '',
        adLord: adLord ?? '',
        adSubLabel: adSubLabel ?? '',
        pdLord: pdLord ?? '',
        pdSubLabel: pdSubLabel ?? '',
        sdLord: sdLord ?? '',
        sdSubLabel: sdSubLabel ?? '',
        startDateIso,
        endDateIso,
        transitDate: transitDate ?? '',
        transitTimeMinute: transitTime.slice(0, 5),
        kpAyanamsaVariant: kpAyanamsaVariant ?? '',
      });
      const cachedDasha = dashaPredictionCache.get(cacheKey);
      if (cachedDasha) {
        res.setHeader('X-Cache', 'HIT');
        res.json(cachedDasha);
        return;
      }

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateDashaPeriodPrediction({
        birth,
        config,
        dashaSystemId,
        level,
        mdLord,
        mdSubLabel,
        adLord,
        adSubLabel,
        pdLord,
        pdSubLabel,
        sdLord,
        sdSubLabel,
        startDateIso,
        endDateIso,
        transitDate,
        transitTime,
        kpAyanamsaVariant,
      });
      dashaPredictionCache.set(cacheKey, result);
      res.setHeader('X-Cache', 'MISS');
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Dasha prediction calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Phase 5 Deterministic Multi-Book Synthesis & Ethical Remedies Workbench
  app.post('/api/ephemeris/synthesis', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);

      const questionText =
        typeof payload?.questionText === 'string'
          ? payload.questionText.trim().slice(0, 320)
          : undefined;
      const domainId = VALID_SYNTHESIS_DOMAINS.has(payload?.domainId as SynthesisDomainId)
        ? (payload.domainId as SynthesisDomainId)
        : undefined;
      const startDateIso =
        typeof payload?.startDateIso === 'string' && payload.startDateIso.trim()
          ? payload.startDateIso.trim()
          : undefined;
      if (startDateIso && !/^\d{4}-\d{2}-\d{2}$/.test(startDateIso)) {
        throw new Error('startDateIso must be formatted as YYYY-MM-DD.');
      }
      const startTimeStr =
        typeof payload?.startTimeStr === 'string' && payload.startTimeStr.trim()
          ? payload.startTimeStr.trim()
          : undefined;
      if (startTimeStr && !/^\d{2}:\d{2}(:\d{2})?$/.test(startTimeStr)) {
        throw new Error('startTimeStr must be formatted as HH:mm or HH:mm:ss.');
      }
      const observerTimezone =
        typeof payload?.observerTimezone === 'string' && payload.observerTimezone.trim().length > 0
          ? payload.observerTimezone.trim().slice(0, 64)
          : undefined;
      const rawHorizon = Number(payload?.horizonMonths);
      const horizonMonths: 6 | 12 | 24 =
        rawHorizon === 6 || rawHorizon === 24 ? rawHorizon : 12;
      const includeRulingPlanets = Boolean(payload?.includeRulingPlanets);

      const cacheKey = JSON.stringify({
        birth,
        config,
        questionText: questionText ?? '',
        domainId: domainId ?? '',
        startDateIso: startDateIso ?? '',
        startTimeMinute: startTimeStr ? startTimeStr.slice(0, 5) : '',
        observerTimezone: observerTimezone ?? '',
        horizonMonths,
        includeRulingPlanets,
      });
      const cachedSynthesis = synthesisCache.get(cacheKey);
      if (cachedSynthesis) {
        res.setHeader('X-Cache', 'HIT');
        res.json(cachedSynthesis);
        return;
      }

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculatePhase5Synthesis({
        birth,
        config,
        questionText,
        domainId,
        startDateIso,
        startTimeStr,
        observerTimezone,
        horizonMonths,
        includeRulingPlanets,
      });
      synthesisCache.set(cacheKey, result);
      res.setHeader('X-Cache', 'MISS');
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Synthesis calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless 4-System Future Event Timing Scanner (1y / 3y / 5y Swiss Ephemeris convergence)
  app.post('/api/ephemeris/event-scanner', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);

      const startDateIso =
        typeof payload?.startDateIso === 'string' && payload.startDateIso.trim()
          ? payload.startDateIso.trim()
          : undefined;
      if (startDateIso && !/^\d{4}-\d{2}-\d{2}$/.test(startDateIso)) {
        throw new Error('startDateIso must be formatted as YYYY-MM-DD.');
      }
      const rawYears = Number(payload?.horizonYears);
      const horizonYears: 1 | 3 | 5 =
        rawYears === 1 || rawYears === 5 ? rawYears : 3;

      const learnedDomainWeights = Array.isArray(payload?.learnedDomainWeights)
        ? payload.learnedDomainWeights
        : undefined;

      const cacheKey = JSON.stringify({
        birth,
        config,
        startDateIso: startDateIso ?? '',
        horizonYears,
        learnedDomainWeights: learnedDomainWeights ?? null,
      });
      const cachedScan = eventScannerCache.get(cacheKey);
      if (cachedScan) {
        res.setHeader('X-Cache', 'HIT');
        res.json(cachedScan);
        return;
      }

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.calculateFutureEventScan({
        birth,
        config,
        startDateIso,
        horizonYears,
        learnedDomainWeights,
      });
      eventScannerCache.set(cacheKey, result);
      res.setHeader('X-Cache', 'MISS');
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Event timing scan failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Phase 7 Coarse-to-Fine Birth Time Rectification (BTR) with locked weights & LOO check
  app.post('/api/ephemeris/btr', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const birth = parseBirthInput(payload?.birth);
      const config = parseConfig(payload?.config);
      const { ephemeris, validBtrCategories } = await getEngineModules();

      const rawEvents = Array.isArray(payload?.events) ? payload.events : [];
      const events: BtrLifeEvent[] = [];
      for (let i = 0; i < Math.min(40, rawEvents.length); i += 1) {
        const item = rawEvents[i] as Record<string, unknown>;
        const dateIso = typeof item?.dateIso === 'string' ? item.dateIso.trim() : '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) continue;
        const category = validBtrCategories.has(item?.category as BtrEventCategory)
          ? (item.category as BtrEventCategory)
          : 'career_promotion';
        const split = item?.split === 'holdout' ? 'holdout' : 'training';
        const label =
          typeof item?.label === 'string' && item.label.trim()
            ? item.label.trim().slice(0, 80)
            : `Event ${i + 1}`;
        const id =
          typeof item?.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 48)
            : `ev_${i + 1}`;
        events.push({ id, dateIso, category, label, split });
      }
      if (events.length < 2) {
        throw new Error('Provide at least 2 valid dated life events for BTR.');
      }

      const rawWeights = (payload?.weights ?? {}) as Partial<BtrLockedWeights>;
      const radiusMinutes = Number.isFinite(Number(payload?.radiusMinutes))
        ? Math.max(5, Math.min(120, Math.round(Number(payload.radiusMinutes))))
        : 40;

      const learnedDomainWeights = Array.isArray(payload?.learnedDomainWeights)
        ? payload.learnedDomainWeights
        : null;
      const kpAyanamsaVariant =
        payload?.kpAyanamsaVariant === 'kp_new'
          ? 'kp_new'
          : payload?.kpAyanamsaVariant === 'kp_old'
            ? 'kp_old'
            : undefined;

      const result = await ephemeris.calculateBirthTimeRectification({
        birth,
        config,
        events,
        weights: rawWeights,
        radiusMinutes,
        learnedDomainWeights,
        kpAyanamsaVariant,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'BTR calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Stateless Phase 7 Multi-Chart Backtesting Lab (Positive + Negative Control Cohorts)
  app.post('/api/ephemeris/backtest', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const config = parseConfig(payload?.config);
      const rawRule = payload?.rule as ResearchRuleDefinition | undefined;
      if (
        !rawRule ||
        typeof rawRule !== 'object' ||
        typeof rawRule.title !== 'string' ||
        !Array.isArray(rawRule.predicates) ||
        rawRule.predicates.length === 0
      ) {
        throw new Error('A valid research rule with at least one deterministic predicate is required.');
      }

      const rawCases = Array.isArray(payload?.cohortCases) ? payload.cohortCases : [];
      const cohortCases: BacktestCohortCase[] = [];
      for (let i = 0; i < Math.min(60, rawCases.length); i += 1) {
        const c = rawCases[i] as Record<string, unknown>;
        const birthDate = typeof c?.birthDate === 'string' ? c.birthDate.trim() : '';
        const birthTime = typeof c?.birthTime === 'string' ? c.birthTime.trim() : '';
        const latitude = Number(c?.latitude);
        const longitude = Number(c?.longitude);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) continue;
        if (!/^\d{2}:\d{2}(:\d{2})?$/.test(birthTime)) continue;
        if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) continue;
        if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) continue;
        cohortCases.push({
          id: typeof c?.id === 'string' && c.id.trim() ? c.id.trim().slice(0, 64) : `case_${i + 1}`,
          label:
            typeof c?.label === 'string' && c.label.trim()
              ? c.label.trim().slice(0, 80)
              : `Chart ${i + 1}`,
          birthDate,
          birthTime,
          placeName:
            typeof c?.placeName === 'string' && c.placeName.trim()
              ? c.placeName.trim().slice(0, 100)
              : 'Custom Coordinates',
          latitude,
          longitude,
          cohort: c?.cohort === 'negative_control' ? 'negative_control' : 'positive',
          split: c?.split === 'holdout' ? 'holdout' : 'discovery',
          domain: rawRule.domain ?? 'career_promotion',
          notes: typeof c?.notes === 'string' ? c.notes.slice(0, 160) : '',
        });
      }
      if (cohortCases.length < 2) {
        throw new Error('Select at least 2 valid cohort charts to run a backtest.');
      }
      const totalRulesTested = Number.isFinite(Number(payload?.totalRulesTested))
        ? Math.max(1, Math.min(50, Math.round(Number(payload?.totalRulesTested))))
        : 1;
      const rawCutoff = Number(payload?.temporalCutoffYear);
      const temporalCutoffYear =
        payload?.temporalCutoffYear !== undefined &&
        payload?.temporalCutoffYear !== null &&
        payload?.temporalCutoffYear !== '' &&
        Number.isFinite(rawCutoff) &&
        rawCutoff >= 1800 &&
        rawCutoff <= 2200
          ? Math.round(rawCutoff)
          : undefined;

      const { ephemeris } = await getEngineModules();
      const result = await ephemeris.runMultiChartBacktest({
        rule: rawRule,
        cohortCases,
        config,
        totalRulesTested,
        temporalCutoffYear,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Backtest calculation failed.';
      res.status(400).json({ error: message });
    }
  });

  // Batch Multi-Rule Backtest with Benjamini–Hochberg FDR correction across all tested rules
  app.post('/api/ephemeris/backtest-batch', async (req, res) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const config = parseConfig(payload?.config);
      const rawRules = Array.isArray(payload?.rules) ? payload.rules : [];
      const rules = (rawRules as ResearchRuleDefinition[])
        .filter(
          (r) =>
            r &&
            typeof r === 'object' &&
            typeof r.title === 'string' &&
            Array.isArray(r.predicates) &&
            r.predicates.length > 0,
        )
        .slice(0, 25);
      if (rules.length === 0) {
        throw new Error('Provide at least one valid research rule for batch FDR testing.');
      }

      const rawCases = Array.isArray(payload?.cohortCases) ? payload.cohortCases : [];
      const cohortCases: BacktestCohortCase[] = [];
      for (let i = 0; i < Math.min(60, rawCases.length); i += 1) {
        const c = rawCases[i] as Record<string, unknown>;
        const birthDate = typeof c?.birthDate === 'string' ? c.birthDate.trim() : '';
        const birthTime = typeof c?.birthTime === 'string' ? c.birthTime.trim() : '';
        const latitude = Number(c?.latitude);
        const longitude = Number(c?.longitude);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) continue;
        if (!/^\d{2}:\d{2}(:\d{2})?$/.test(birthTime)) continue;
        if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) continue;
        if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) continue;
        cohortCases.push({
          id: typeof c?.id === 'string' && c.id.trim() ? c.id.trim().slice(0, 64) : `case_${i + 1}`,
          label:
            typeof c?.label === 'string' && c.label.trim()
              ? c.label.trim().slice(0, 80)
              : `Chart ${i + 1}`,
          birthDate,
          birthTime,
          placeName:
            typeof c?.placeName === 'string' && c.placeName.trim()
              ? c.placeName.trim().slice(0, 100)
              : 'Custom Coordinates',
          latitude,
          longitude,
          cohort: c?.cohort === 'negative_control' ? 'negative_control' : 'positive',
          split: c?.split === 'holdout' ? 'holdout' : 'discovery',
          domain: rules[0].domain ?? 'career_promotion',
          notes: typeof c?.notes === 'string' ? c.notes.slice(0, 160) : '',
        });
      }
      if (cohortCases.length < 2) {
        throw new Error('Select at least 2 valid cohort charts to run a batch backtest.');
      }

      const rawCutoff = Number(payload?.temporalCutoffYear);
      const temporalCutoffYear =
        payload?.temporalCutoffYear !== undefined &&
        payload?.temporalCutoffYear !== null &&
        payload?.temporalCutoffYear !== '' &&
        Number.isFinite(rawCutoff) &&
        rawCutoff >= 1800 &&
        rawCutoff <= 2200
          ? Math.round(rawCutoff)
          : undefined;

      const { ephemeris } = await getEngineModules();
      const results = await ephemeris.runBatchMultiChartBacktest({
        rules,
        cohortCases,
        config,
        temporalCutoffYear,
      });
      res.json({ results, rulesTestedCount: rules.length });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Batch backtest failed.';
      res.status(400).json({ error: message });
    }
  });

  app.use(apiErrorHandler);

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise: Promise<ViteDevServer> = import('vite').then(({ createServer }) =>
      createServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: false,
          watch: null,
          ws: { server: httpServer },
        },
        appType: 'spa',
      }),
    );

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite middleware:', err);
    });

    app.use((req, res, next) => {
      vitePromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Siddhanta server running on http://0.0.0.0:${PORT}`);
    // Pre-warm Swiss Ephemeris modules in background so first calculation is instant
    void getEngineModules().catch((err) => {
      console.error('Background ephemeris warmup failed:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
