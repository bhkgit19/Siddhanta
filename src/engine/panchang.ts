import { DateTime } from 'luxon';
import type { DailyTimingResult, SevenPlanetId } from '../shared/types.ts';
import { SIGNS, getNakshatraInfo, getWholeSignHouse, normalizeDegrees } from './parashari.ts';
import { HORA_ORDER, WEEKDAY_LORDS } from './shadbala.ts';

const VARA_NAMES = [
  'Ravivara (Sunday)',
  'Somavara (Monday)',
  'Mangalavara (Tuesday)',
  'Budhavara (Wednesday)',
  'Guruvara (Thursday)',
  'Shukravara (Friday)',
  'Shanivara (Saturday)',
];

const TITHI_NAMES = [
  'Pratipada',
  'Dwitiya',
  'Tritiya',
  'Chaturthi',
  'Panchami',
  'Shashthi',
  'Saptami',
  'Ashtami',
  'Navami',
  'Dashami',
  'Ekadashi',
  'Dwadashi',
  'Trayodashi',
  'Chaturdashi',
  'Purnima',
];

const NITYA_YOGAS: Array<{ name: string; nature: 'Auspicious' | 'Neutral' | 'Inauspicious' }> = [
  { name: 'Vishkambha', nature: 'Inauspicious' },
  { name: 'Priti', nature: 'Auspicious' },
  { name: 'Ayushman', nature: 'Auspicious' },
  { name: 'Saubhagya', nature: 'Auspicious' },
  { name: 'Shobhana', nature: 'Auspicious' },
  { name: 'Atiganda', nature: 'Inauspicious' },
  { name: 'Sukarma', nature: 'Auspicious' },
  { name: 'Dhriti', nature: 'Auspicious' },
  { name: 'Shula', nature: 'Inauspicious' },
  { name: 'Ganda', nature: 'Inauspicious' },
  { name: 'Vriddhi', nature: 'Auspicious' },
  { name: 'Dhruva', nature: 'Auspicious' },
  { name: 'Vyaghata', nature: 'Inauspicious' },
  { name: 'Harshana', nature: 'Auspicious' },
  { name: 'Vajra', nature: 'Inauspicious' },
  { name: 'Siddhi', nature: 'Auspicious' },
  { name: 'Vyatipata', nature: 'Inauspicious' },
  { name: 'Variyan', nature: 'Auspicious' },
  { name: 'Parigha', nature: 'Inauspicious' },
  { name: 'Shiva', nature: 'Auspicious' },
  { name: 'Siddha', nature: 'Auspicious' },
  { name: 'Sadhya', nature: 'Auspicious' },
  { name: 'Shubha', nature: 'Auspicious' },
  { name: 'Shukla', nature: 'Auspicious' },
  { name: 'Brahma', nature: 'Auspicious' },
  { name: 'Indra', nature: 'Auspicious' },
  { name: 'Vaidhriti', nature: 'Inauspicious' },
];

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)'];

const TARA_NAMES: Array<{ name: string; quality: 'Favorable' | 'Mixed' | 'Unfavorable'; note: string }> = [
  { name: 'Janma', quality: 'Mixed', note: 'Birth star — heightened personal sensitivity; favor routine or inner work.' },
  { name: 'Sampat', quality: 'Favorable', note: 'Wealth & prosperity — favorable for financial and constructive initiatives.' },
  { name: 'Vipat', quality: 'Unfavorable', note: 'Obstacles & friction — avoid high-stakes starts if optional.' },
  { name: 'Kshema', quality: 'Favorable', note: 'Well-being & stability — supports calm execution and health.' },
  { name: 'Pratyak', quality: 'Unfavorable', note: 'Resistance & delays — double-check details and commitments.' },
  { name: 'Sadhana', quality: 'Favorable', note: 'Achievement — strong for effort, discipline, and completing tasks.' },
  { name: 'Naidhana', quality: 'Unfavorable', note: 'Exhaustion / friction — classically avoided for auspicious beginnings.' },
  { name: 'Mitra', quality: 'Favorable', note: 'Friendly support — helpful for collaboration and diplomacy.' },
  { name: 'Parama Mitra', quality: 'Favorable', note: 'Best ally — broadly supportive for new ventures and meetings.' },
];

// Chaughadia cycle in Chaldean order: Udveg(Sun), Char(Ven), Labh(Mer), Amrit(Moon), Kaal(Sat), Shubh(Jup), Rog(Mar)
const CHAUGHADIA_CYCLE: Array<{ name: string; lord: SevenPlanetId; quality: 'Good' | 'Neutral' | 'Avoid' }> = [
  { name: 'Udveg', lord: 'Sun', quality: 'Avoid' },
  { name: 'Char', lord: 'Venus', quality: 'Neutral' },
  { name: 'Labh', lord: 'Mercury', quality: 'Good' },
  { name: 'Amrit', lord: 'Moon', quality: 'Good' },
  { name: 'Kaal', lord: 'Saturn', quality: 'Avoid' },
  { name: 'Shubh', lord: 'Jupiter', quality: 'Good' },
  { name: 'Rog', lord: 'Mars', quality: 'Avoid' },
];

// Standard 1/8th daytime portion indices (0..7) for Sun(0)..Sat(6)
const RAHU_KALAM_PART = [7, 1, 6, 4, 5, 3, 2];
const YAMAGANDA_PART = [4, 3, 2, 1, 0, 6, 5];
const GULIKA_KALAM_PART = [6, 5, 4, 3, 2, 1, 0];

function fmtTime(dt: DateTime): string {
  return dt.toFormat('HH:mm');
}

function fmtRange(start: DateTime, end: DateTime): string {
  return `${fmtTime(start)} – ${fmtTime(end)}`;
}

export interface PanchangInputs {
  date: string;
  time: string;
  placeName: string;
  ianaZone: string;
  offsetLabel: string;
  targetMs: number;
  sunriseMs: number;
  sunsetMs: number;
  nextSunriseMs: number;
  vedicWeekday: number; // 0=Sun..6=Sat
  transitSunLon: number;
  transitMoonLon: number;
  natalMoonLon: number;
}

export function computeDailyTiming(inp: PanchangInputs): DailyTimingResult {
  const zone = inp.ianaZone;
  const sunriseDt = DateTime.fromMillis(inp.sunriseMs, { zone });
  const sunsetDt = DateTime.fromMillis(inp.sunsetMs, { zone });
  const nextSunriseDt = DateTime.fromMillis(inp.nextSunriseMs, { zone });

  const wd = ((inp.vedicWeekday % 7) + 7) % 7;
  const varaLord = WEEKDAY_LORDS[wd];

  // Tithi (1..30)
  const diff = normalizeDegrees(inp.transitMoonLon - inp.transitSunLon);
  const tithiIndex0 = Math.floor(diff / 12); // 0..29
  const paksha: 'Shukla' | 'Krishna' = tithiIndex0 < 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = tithiIndex0 % 15;
  const tithiName =
    tithiIndex0 === 29 ? 'Amavasya' : TITHI_NAMES[tithiInPaksha];
  const tithiPercent = Number((((diff % 12) / 12) * 100).toFixed(1));

  // Nakshatra
  const nak = getNakshatraInfo(inp.transitMoonLon);

  // Nitya Yoga
  const yogaSum = normalizeDegrees(inp.transitSunLon + inp.transitMoonLon);
  const yogaSpan = 360 / 27;
  const yogaIdx = Math.min(26, Math.floor(yogaSum / yogaSpan));
  const yogaDef = NITYA_YOGAS[yogaIdx];

  // Karana (60 half-tithis of 6°)
  const karanaNum = Math.floor(diff / 6) + 1; // 1..60
  let karanaName = '';
  let karanaType: 'Movable' | 'Fixed' = 'Movable';
  if (karanaNum === 1) {
    karanaName = 'Kimstughna';
    karanaType = 'Fixed';
  } else if (karanaNum === 58) {
    karanaName = 'Shakuni';
    karanaType = 'Fixed';
  } else if (karanaNum === 59) {
    karanaName = 'Chatushpada';
    karanaType = 'Fixed';
  } else if (karanaNum === 60) {
    karanaName = 'Naga';
    karanaType = 'Fixed';
  } else {
    karanaName = MOVABLE_KARANAS[(karanaNum - 2) % 7];
  }

  // Daytime segments (8 equal parts from sunrise to sunset)
  const daySpanMs = Math.max(3600_000, inp.sunsetMs - inp.sunriseMs);
  const nightSpanMs = Math.max(3600_000, inp.nextSunriseMs - inp.sunsetMs);
  const partMs = daySpanMs / 8;

  const getDayPartRange = (idx: number) =>
    fmtRange(
      DateTime.fromMillis(inp.sunriseMs + idx * partMs, { zone }),
      DateTime.fromMillis(inp.sunriseMs + (idx + 1) * partMs, { zone }),
    );

  const rahuKalam = getDayPartRange(RAHU_KALAM_PART[wd]);
  const yamaganda = getDayPartRange(YAMAGANDA_PART[wd]);
  const gulikaKalam = getDayPartRange(GULIKA_KALAM_PART[wd]);

  // Abhijit Muhurta = 8th of 15 daytime Muhurtas (centered on solar noon)
  const muhurtaMs = daySpanMs / 15;
  const abhijitMuhurta = fmtRange(
    DateTime.fromMillis(inp.sunriseMs + 7 * muhurtaMs, { zone }),
    DateTime.fromMillis(inp.sunriseMs + 8 * muhurtaMs, { zone }),
  );

  // 24 Planetary Horas (12 Day + 12 Night)
  const startHoraIdx = HORA_ORDER.indexOf(varaLord);
  const dayHoraMs = daySpanMs / 12;
  const nightHoraMs = nightSpanMs / 12;
  const horas: DailyTimingResult['horas'] = [];

  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const sMs = isDay ? inp.sunriseMs + i * dayHoraMs : inp.sunsetMs + (i - 12) * nightHoraMs;
    const eMs = isDay ? sMs + dayHoraMs : sMs + nightHoraMs;
    const lord = HORA_ORDER[(startHoraIdx + i) % 7];
    horas.push({
      index: i + 1,
      period: isDay ? 'Day' : 'Night',
      lord,
      startLocal: fmtTime(DateTime.fromMillis(sMs, { zone })),
      endLocal: fmtTime(DateTime.fromMillis(eMs, { zone })),
      isCurrent: inp.targetMs >= sMs && inp.targetMs < eMs,
    });
  }

  // 16 Chaughadias (8 Day + 8 Night)
  const dayChStartIdx = CHAUGHADIA_CYCLE.findIndex((c) => c.lord === varaLord);
  // Classical night Chaughadia starts from the 5th planet in the 7-day sequence (skipping 4 from day start in Chaldean order -> +2 mod 7)
  const nightStartLords: SevenPlanetId[] = ['Jupiter', 'Venus', 'Saturn', 'Sun', 'Moon', 'Mars', 'Mercury'];
  const nightChStartIdx = CHAUGHADIA_CYCLE.findIndex((c) => c.lord === nightStartLords[wd]);

  const chaughadia: DailyTimingResult['chaughadia'] = [];
  const nightPartMs = nightSpanMs / 8;

  for (let i = 0; i < 8; i++) {
    const sMs = inp.sunriseMs + i * partMs;
    const eMs = sMs + partMs;
    const item = CHAUGHADIA_CYCLE[(dayChStartIdx + i) % 7];
    chaughadia.push({
      period: 'Day',
      name: item.name,
      lord: item.lord,
      quality: item.quality,
      startLocal: fmtTime(DateTime.fromMillis(sMs, { zone })),
      endLocal: fmtTime(DateTime.fromMillis(eMs, { zone })),
      isCurrent: inp.targetMs >= sMs && inp.targetMs < eMs,
    });
  }
  for (let i = 0; i < 8; i++) {
    const sMs = inp.sunsetMs + i * nightPartMs;
    const eMs = sMs + nightPartMs;
    const item = CHAUGHADIA_CYCLE[(nightChStartIdx + i) % 7];
    chaughadia.push({
      period: 'Night',
      name: item.name,
      lord: item.lord,
      quality: item.quality,
      startLocal: fmtTime(DateTime.fromMillis(sMs, { zone })),
      endLocal: fmtTime(DateTime.fromMillis(eMs, { zone })),
      isCurrent: inp.targetMs >= sMs && inp.targetMs < eMs,
    });
  }

  // Tara Bala (relative to active chart's natal Moon Nakshatra)
  const natalNak = getNakshatraInfo(inp.natalMoonLon);
  const nakCount = ((nak.nakshatraIndex - natalNak.nakshatraIndex + 27) % 27) + 1;
  const taraNumber = ((nakCount - 1) % 9) + 1;
  const taraDef = TARA_NAMES[taraNumber - 1];

  // Chandra Bala (transit Moon sign relative to natal Moon sign)
  const natalMoonSign = Math.floor(normalizeDegrees(inp.natalMoonLon) / 30) % 12;
  const transitMoonSign = Math.floor(normalizeDegrees(inp.transitMoonLon) / 30) % 12;
  const houseFromNatalMoon = getWholeSignHouse(transitMoonSign, natalMoonSign);
  const chandraFavorable = [1, 3, 6, 7, 10, 11].includes(houseFromNatalMoon);

  return {
    date: inp.date,
    time: inp.time,
    placeName: inp.placeName,
    timezoneLabel: `${inp.ianaZone} (${inp.offsetLabel})`,
    sunriseLocal: fmtTime(sunriseDt),
    sunsetLocal: fmtTime(sunsetDt),
    vara: { name: VARA_NAMES[wd], lord: varaLord },
    tithi: {
      number: tithiIndex0 + 1,
      name: tithiName,
      paksha,
      percentElapsed: tithiPercent,
    },
    nakshatra: {
      name: nak.nakshatraName,
      lord: nak.nakshatraLord,
      pada: nak.pada,
      percentElapsed: Number((nak.fractionElapsedInNakshatra * 100).toFixed(1)),
    },
    yoga: {
      number: yogaIdx + 1,
      name: yogaDef.name,
      nature: yogaDef.nature,
    },
    karana: {
      name: karanaName,
      type: karanaType,
    },
    rahuKalam,
    yamaganda,
    gulikaKalam,
    abhijitMuhurta,
    horas,
    chaughadia,
    taraBala: {
      natalMoonNakshatra: `${natalNak.nakshatraName} P${natalNak.pada}`,
      transitMoonNakshatra: `${nak.nakshatraName} P${nak.pada}`,
      taraNumber,
      taraName: taraDef.name,
      quality: taraDef.quality,
      note: taraDef.note,
    },
    chandraBala: {
      natalMoonSign: SIGNS[natalMoonSign].english,
      transitMoonSign: SIGNS[transitMoonSign].english,
      houseFromNatalMoon,
      quality: chandraFavorable ? 'Favorable' : 'Unfavorable',
      note:
        houseFromNatalMoon === 8
          ? 'Chandrashtama (8th from natal Moon) — classically avoided for major new initiatives.'
          : chandraFavorable
            ? `Transit Moon in H${houseFromNatalMoon} from natal Moon — supportive emotional and timing flow.`
            : `Transit Moon in H${houseFromNatalMoon} from natal Moon — moderate/cautious lunar strength.`,
    },
    citation: 'Surya Siddhanta & Muhurta Chintamani (Panchang, Hora, Chaughadia, Tara/Chandra Bala)',
  };
}
