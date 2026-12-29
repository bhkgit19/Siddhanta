import type {
  CalculationConfig,
  ChartProfilePlaintext,
  TajikaVarshaphalaResult,
} from '../shared/types';

const annualCache = new Map<string, TajikaVarshaphalaResult>();

function makeAnnualCacheKey(
  chart: ChartProfilePlaintext,
  config: CalculationConfig,
  varshaYear: number,
): string {
  return [
    chart.id,
    chart.birthDate,
    chart.birthTime,
    chart.latitude,
    chart.longitude,
    chart.manualIanaZone ?? '',
    config.ayanamsa,
    config.houseSystem,
    config.nodeMode,
    varshaYear,
  ].join('|');
}

export function getCachedAnnualReturn(
  chart: ChartProfilePlaintext,
  config: CalculationConfig,
  varshaYear: number,
): TajikaVarshaphalaResult | null {
  return annualCache.get(makeAnnualCacheKey(chart, config, varshaYear)) ?? null;
}

export async function fetchAnnualReturn(
  chart: ChartProfilePlaintext,
  config: CalculationConfig,
  varshaYear: number,
  signal?: AbortSignal,
): Promise<TajikaVarshaphalaResult> {
  const key = makeAnnualCacheKey(chart, config, varshaYear);
  const cached = annualCache.get(key);
  if (cached) return cached;

  const res = await fetch('/api/ephemeris/tajika', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      birth: {
        birthDate: chart.birthDate,
        birthTime: chart.birthTime,
        latitude: chart.latitude,
        longitude: chart.longitude,
        placeName: chart.placeName,
        uncertaintyMinutes: chart.uncertaintyMinutes,
        manualIanaZone: chart.manualIanaZone,
      },
      config,
      varshaYear,
    }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error || 'Unable to compute annual return.');
  }
  const typed = json as TajikaVarshaphalaResult;
  if (annualCache.size >= 32) {
    const oldest = annualCache.keys().next().value;
    if (oldest) annualCache.delete(oldest);
  }
  annualCache.set(key, typed);
  return typed;
}
