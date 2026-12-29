import type {
  AscendantInfo,
  BhavaBalaRow,
  BhavaCusp,
  IshtaKashtaVerdict,
  PlanetaryAvasthaRow,
  PlanetId,
  PlanetPosition,
  SevenPlanetId,
  ShadbalaPlanetRow,
  SpecialPointInfo,
  VargaChartData,
  VargaId,
} from '../shared/types.ts';
import {
  SIGNS,
  angularDistance,
  evaluateDignity,
  formatDms,
  getNakshatraInfo,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';
import { SEVEN_PLANETS } from './vargas.ts';

/**
 * Exact deep exaltation longitudes (Paramochcha) per BPHS Ch. 3.
 */
const EXALTATION_DEG: Record<SevenPlanetId, number> = {
  Sun: 10, // Aries 10°
  Moon: 33, // Taurus 3°
  Mars: 298, // Capricorn 28°
  Mercury: 165, // Virgo 15°
  Jupiter: 95, // Cancer 5°
  Venus: 357, // Pisces 27°
  Saturn: 200, // Libra 20°
};

/**
 * Fixed Naisargika Bala (Natural Strength in Virupas) per BPHS Ch. 27.
 */
const NAISARGIKA_BALA: Record<SevenPlanetId, number> = {
  Sun: 60.0,
  Moon: 51.43,
  Venus: 42.86,
  Jupiter: 34.29,
  Mercury: 25.71,
  Mars: 17.14,
  Saturn: 8.57,
};

/**
 * Required minimum Shadbala in Rupas (1 Rupa = 60 Virupas) per BPHS Ch. 27.
 */
const REQUIRED_RUPAS: Record<SevenPlanetId, number> = {
  Sun: 6.5,
  Moon: 6.0,
  Mars: 5.0,
  Mercury: 7.0,
  Jupiter: 6.5,
  Venus: 5.5,
  Saturn: 5.0,
};

/**
 * Weekday lords (0=Sunday .. 6=Saturday).
 */
export const WEEKDAY_LORDS: SevenPlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];

/**
 * Chaldean Hora order starting from Sun: Sun, Venus, Mercury, Moon, Saturn, Jupiter, Mars.
 */
export const HORA_ORDER: SevenPlanetId[] = [
  'Sun',
  'Venus',
  'Mercury',
  'Moon',
  'Saturn',
  'Jupiter',
  'Mars',
];

/**
 * Continuous Parashari Drishti Pinda (0..60 virupas) per BPHS Ch. 26 for angular separation 0..360.
 */
function drishtiVirupas(planet: SevenPlanetId, angle: number): number {
  const d = normalizeDegrees(angle);
  let base = 0;
  if (d >= 30 && d < 60) base = (d - 30) / 2;
  else if (d >= 60 && d < 90) base = (d - 60) + 15;
  else if (d >= 90 && d < 120) base = 45 - (d - 90) / 2;
  else if (d >= 120 && d < 150) base = 30 - (d - 120);
  else if (d >= 150 && d < 180) base = (d - 150) * 2;
  else if (d >= 180 && d < 300) base = 60 - (d - 180) / 2;
  else base = 0;

  // Special full aspects (Vishesha Drishti)
  if (planet === 'Mars' && ((d >= 90 && d <= 120) || (d >= 210 && d <= 240))) {
    base = Math.min(60, base + 15);
  } else if (planet === 'Jupiter' && ((d >= 120 && d <= 150) || (d >= 240 && d <= 270))) {
    base = Math.min(60, base + 30);
  } else if (planet === 'Saturn' && ((d >= 60 && d <= 90) || (d >= 270 && d <= 300))) {
    base = Math.min(60, base + 45);
  }
  return Math.max(0, Math.min(60, base));
}

function saptavargaVirupasForDignity(
  planet: SevenPlanetId,
  signIndex: number,
  allD1SignIndices: Record<PlanetId, number>,
): number {
  const { dignity } = evaluateDignity(planet, signIndex, 10, allD1SignIndices);
  switch (dignity) {
    case 'Moolatrikona':
      return 45;
    case 'Exalted':
    case 'Own Sign':
      return 30;
    case 'Great Friend':
      return 22.5;
    case 'Friend':
      return 15;
    case 'Neutral':
      return 7.5;
    case 'Enemy':
      return 3.75;
    case 'Great Enemy':
    case 'Debilitated':
      return 1.875;
  }
}

export interface ShadbalaContext {
  planets: PlanetPosition[];
  bhavaCusps: BhavaCusp[];
  vargas: Record<VargaId, VargaChartData>;
  ayanamsaDegrees: number;
  vedicWeekday: number; // 0=Sun..6=Sat (sunrise-anchored)
  isDayBirth: boolean;
  fractionOfDayOrNight: number; // 0..1 elapsed in day or night
  localHourFromMidnight: number; // 0..24 local solar time approximation
  horaLord: SevenPlanetId;
}

export function computeShadbala(ctx: ShadbalaContext): ShadbalaPlanetRow[] {
  const planetById = new Map<PlanetId, PlanetPosition>(ctx.planets.map((p) => [p.id, p]));
  const allD1Signs = {} as Record<PlanetId, number>;
  for (const p of ctx.planets) {
    allD1Signs[p.id] = p.signIndex;
  }

  const sunLon = planetById.get('Sun')!.longitude;
  const moonLon = planetById.get('Moon')!.longitude;
  const moonSunArc = normalizeDegrees(moonLon - sunLon); // 0..360
  const isShuklaPaksha = moonSunArc < 180;
  const pakshaArc = moonSunArc <= 180 ? moonSunArc : 360 - moonSunArc; // 0..180

  const cusp1 = ctx.bhavaCusps[0]?.cuspLongitude ?? 0;
  const cusp4 = ctx.bhavaCusps[3]?.cuspLongitude ?? 90;
  const cusp7 = ctx.bhavaCusps[6]?.cuspLongitude ?? 180;
  const cusp10 = ctx.bhavaCusps[9]?.cuspLongitude ?? 270;

  // Determine natural benefics (Jupiter, Venus, waxing Moon, Mercury if unassociated with malefics)
  const isNaturalBenefic = (pid: SevenPlanetId): boolean => {
    if (pid === 'Jupiter' || pid === 'Venus') return true;
    if (pid === 'Moon') return pakshaArc >= 90; // Strong/bright Moon
    if (pid === 'Mercury') return true;
    return false;
  };

  // Approximate mean speeds (deg/day) for Cheshta Bala scaling of Mars..Saturn
  const MEAN_SPEED: Record<string, number> = {
    Mars: 0.524,
    Mercury: 1.383,
    Jupiter: 0.083,
    Venus: 1.2,
    Saturn: 0.0335,
  };

  const rows: Omit<ShadbalaPlanetRow, 'rank'>[] = SEVEN_PLANETS.map((pid) => {
    const p = planetById.get(pid)!;

    // 1. STHANA BALA
    // 1a. Uchcha Bala: distance from deep debilitation / 3 (max 60)
    const debilDeg = normalizeDegrees(EXALTATION_DEG[pid] + 180);
    const distFromDebil = angularDistance(p.longitude, debilDeg);
    const uchchaBala = distFromDebil / 3;

    // 1b. Saptavargaja Bala (D1, D2, D3, D7, D9, D12, D30)
    const saptaVargas: VargaId[] = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'];
    let saptavargajaBala = 0;
    for (const vid of saptaVargas) {
      saptavargajaBala += saptavargaVirupasForDignity(
        pid,
        ctx.vargas[vid].planets[pid].signIndex,
        allD1Signs,
      );
    }

    // 1c. Ojhayugmarasyamsha Bala (odd/even sign & navamsha)
    const isFemale = pid === 'Moon' || pid === 'Venus';
    const rashiEven = p.signIndex % 2 === 1;
    const navEven = p.navamshaSignIndex % 2 === 1;
    let ojhaYugma = 0;
    if (isFemale) {
      if (rashiEven) ojhaYugma += 15;
      if (navEven) ojhaYugma += 15;
    } else {
      if (!rashiEven) ojhaYugma += 15;
      if (!navEven) ojhaYugma += 15;
    }

    // 1d. Kendradi Bala: Kendra (1,4,7,10)=60, Panapara (2,5,8,11)=30, Apoklima (3,6,9,12)=15
    const h = p.wholeSignHouse;
    const kendradi = [1, 4, 7, 10].includes(h) ? 60 : [2, 5, 8, 11].includes(h) ? 30 : 15;

    // 1e. Drekkana Bala: Male (Sun, Mars, Jup) in 1st (0-10°), Neutral (Mer, Sat) in 2nd (10-20°), Female (Moon, Ven) in 3rd (20-30°)
    const dec = Math.floor(p.degreeInSign / 10);
    let drekkanaBala = 0;
    if ((pid === 'Sun' || pid === 'Mars' || pid === 'Jupiter') && dec === 0) drekkanaBala = 15;
    else if ((pid === 'Mercury' || pid === 'Saturn') && dec === 1) drekkanaBala = 15;
    else if ((pid === 'Moon' || pid === 'Venus') && dec === 2) drekkanaBala = 15;

    const sthanaBala = uchchaBala + saptavargajaBala + ojhaYugma + kendradi + drekkanaBala;

    // 2. DIG BALA (Directional strength 0..60)
    // Powerless points: Sun/Mars = 4th cusp, Moon/Venus = 10th cusp, Mercury/Jupiter = 7th cusp, Saturn = 1st cusp
    let powerlessCusp = cusp4;
    if (pid === 'Moon' || pid === 'Venus') powerlessCusp = cusp10;
    else if (pid === 'Mercury' || pid === 'Jupiter') powerlessCusp = cusp7;
    else if (pid === 'Saturn') powerlessCusp = cusp1;
    const digBala = angularDistance(p.longitude, powerlessCusp) / 3;

    // 3. KALA BALA
    // 3a. Nathonnata Bala (Unnata at noon for Sun/Jup/Ven; Nata at midnight for Moon/Mar/Sat; Mercury always 60)
    const hoursFromMidnight = Math.min(ctx.localHourFromMidnight, 24 - ctx.localHourFromMidnight); // 0 at midnight, 12 at noon
    const unnata = (hoursFromMidnight / 12) * 60;
    const nata = 60 - unnata;
    const nathonnata =
      pid === 'Mercury'
        ? 60
        : pid === 'Sun' || pid === 'Jupiter' || pid === 'Venus'
          ? unnata
          : nata;

    // 3b. Paksha Bala (benefics strong in Shukla/Full Moon; malefics strong in Krishna/New Moon; Moon doubled per BPHS)
    const basePaksha = isNaturalBenefic(pid) ? pakshaArc / 3 : (180 - pakshaArc) / 3;
    const pakshaBala = pid === 'Moon' ? basePaksha * 2 : basePaksha;

    // 3c. Tribhaga Bala (60 virupas to 1/3 day/night ruler + Jupiter always 60)
    let tribhaga = pid === 'Jupiter' ? 60 : 0;
    const thirdIdx = Math.min(2, Math.floor(ctx.fractionOfDayOrNight * 3));
    const dayTribhagaLords: SevenPlanetId[] = ['Mercury', 'Sun', 'Saturn'];
    const nightTribhagaLords: SevenPlanetId[] = ['Moon', 'Venus', 'Mars'];
    const activeTribhagaLord = ctx.isDayBirth
      ? dayTribhagaLords[thirdIdx]
      : nightTribhagaLords[thirdIdx];
    if (pid === activeTribhagaLord) tribhaga = 60;

    // 3d. Vara & Hora Bala (45 for weekday lord, 60 for Hora lord)
    const varaLord = WEEKDAY_LORDS[ctx.vedicWeekday % 7];
    const varaBala = pid === varaLord ? 45 : 0;
    const horaBala = pid === ctx.horaLord ? 60 : 0;

    // 3e. Ayana Bala (declination-based via tropical longitude & obliquity 23.439°)
    const tropLonRad = ((p.longitude + ctx.ayanamsaDegrees) * Math.PI) / 180;
    const declDeg = (Math.asin(Math.sin((23.439 * Math.PI) / 180) * Math.sin(tropLonRad)) * 180) / Math.PI;
    const isNorthStrong = pid === 'Sun' || pid === 'Mars' || pid === 'Jupiter' || pid === 'Venus';
    const ayanaBase =
      pid === 'Mercury'
        ? 30 + Math.abs(declDeg) * (30 / 23.439)
        : isNorthStrong
          ? ((23.439 + declDeg) / 46.878) * 60
          : ((23.439 - declDeg) / 46.878) * 60;
    const ayanaBala = pid === 'Sun' ? ayanaBase * 2 : ayanaBase;

    const kalaBala = nathonnata + pakshaBala + tribhaga + varaBala + horaBala + ayanaBala;

    // 4. CHESHTA BALA (Motional strength)
    let cheshtaBala = 0;
    if (pid === 'Sun') {
      cheshtaBala = ayanaBase; // BPHS: Sun's Cheshta Bala = Ayana Bala
    } else if (pid === 'Moon') {
      cheshtaBala = pakshaArc / 3; // BPHS: Moon's Cheshta Bala = Paksha Bala
    } else {
      // Mars..Saturn: Retrograde (Vakra) = 60; stationary = 45; slow = 30; mean = 22.5; fast = 45 (smooth continuous BPHS speed model)
      const meanSp = MEAN_SPEED[pid];
      if (p.speedLongitude < 0) {
        cheshtaBala = 60;
      } else {
        const ratio = Math.min(2, p.speedLongitude / meanSp);
        // Slow/stationary gets higher strength than average direct speed; Atichara (very fast) approaches 45
        cheshtaBala = ratio < 0.25 ? 45 : ratio <= 1 ? 37.5 - (ratio - 0.25) * 20 : 22.5 + (ratio - 1) * 22.5;
      }
    }

    // 5. NAISARGIKA BALA
    const naisargikaBala = NAISARGIKA_BALA[pid];

    // 6. DRIK BALA (Aspectual strength = 1/4 * (benefic drishti - malefic drishti))
    let drikSum = 0;
    for (const aspecter of SEVEN_PLANETS) {
      if (aspecter === pid) continue;
      const aspPos = planetById.get(aspecter)!;
      const angle = normalizeDegrees(p.longitude - aspPos.longitude);
      const dv = drishtiVirupas(aspecter, angle);
      if (isNaturalBenefic(aspecter)) {
        drikSum += dv / 4;
      } else {
        drikSum -= dv / 4;
      }
    }
    const drikBala = drikSum;

    const totalVirupas = sthanaBala + digBala + kalaBala + cheshtaBala + naisargikaBala + drikBala;
    const totalRupas = totalVirupas / 60;
    const requiredRupas = REQUIRED_RUPAS[pid];
    const ratio = totalRupas / requiredRupas;

    // 7. ISHTA PHALA & KASHTA PHALA (BPHS Ch. 27, Shlokas 31–33)
    const uClamped = Math.max(0, Math.min(60, uchchaBala));
    const cClamped = Math.max(0, Math.min(60, cheshtaBala));
    const ishtaPhala = Math.sqrt(uClamped * cClamped);
    const kashtaPhala = Math.sqrt((60 - uClamped) * (60 - cClamped));
    const netIshtaKashta = ishtaPhala - kashtaPhala;
    const ishtaVerdict: IshtaKashtaVerdict =
      netIshtaKashta >= 8
        ? 'Benefic-Yielding'
        : netIshtaKashta <= -8
          ? 'Friction-Prone'
          : 'Balanced';

    return {
      planet: pid,
      sthanaBala: Number(sthanaBala.toFixed(1)),
      digBala: Number(digBala.toFixed(1)),
      kalaBala: Number(kalaBala.toFixed(1)),
      cheshtaBala: Number(cheshtaBala.toFixed(1)),
      naisargikaBala: Number(naisargikaBala.toFixed(2)),
      drikBala: Number(drikBala.toFixed(1)),
      totalVirupas: Number(totalVirupas.toFixed(1)),
      totalRupas: Number(totalRupas.toFixed(2)),
      requiredRupas,
      ratio: Number(ratio.toFixed(2)),
      meetsMinimum: totalRupas >= requiredRupas,
      uchchaBala: Number(uClamped.toFixed(1)),
      ishtaPhala: Number(ishtaPhala.toFixed(1)),
      kashtaPhala: Number(kashtaPhala.toFixed(1)),
      netIshtaKashta: Number(netIshtaKashta.toFixed(1)),
      ishtaVerdict,
    };
  });

  // Rank planets 1..7 by ratio to required strength
  const ranked = [...rows]
    .sort((a, b) => b.ratio - a.ratio)
    .map((r, i) => ({ id: r.planet, rank: i + 1 }));
  const rankMap = new Map(ranked.map((r) => [r.id, r.rank]));

  return rows.map((r) => ({
    ...r,
    rank: rankMap.get(r.planet) ?? 1,
  }));
}

/**
 * Determine the powerless house index (1, 4, 7, or 10) for Bhava Digbala per BPHS Ch. 27.
 * - Nara (Human: Gemini, Virgo, Libra, 1st half Sag, Aquarius): strong at H1 (powerless at H7)
 * - Chatushpada (Quadruped: Aries, Taurus, Leo, 2nd half Sag, 1st half Cap): strong at H10 (powerless at H4)
 * - Jalacara (Watery: Cancer, 2nd half Cap, Pisces): strong at H4 (powerless at H10)
 * - Keeta (Insect: Scorpio): strong at H7 (powerless at H1)
 */
function getBhavaDigbalaPowerlessHouse(signIndex: number, degreeInSign: number): {
  powerlessHouse: 1 | 4 | 7 | 10;
  signClass: string;
} {
  if (
    signIndex === 2 ||
    signIndex === 5 ||
    signIndex === 6 ||
    signIndex === 10 ||
    (signIndex === 8 && degreeInSign < 15)
  ) {
    return { powerlessHouse: 7, signClass: 'Nara (Human)' };
  }
  if (
    signIndex === 0 ||
    signIndex === 1 ||
    signIndex === 4 ||
    (signIndex === 8 && degreeInSign >= 15) ||
    (signIndex === 9 && degreeInSign < 15)
  ) {
    return { powerlessHouse: 4, signClass: 'Chatushpada (Quadruped)' };
  }
  if (signIndex === 3 || signIndex === 11 || (signIndex === 9 && degreeInSign >= 15)) {
    return { powerlessHouse: 10, signClass: 'Jalacara (Watery)' };
  }
  return { powerlessHouse: 1, signClass: 'Keeta (Insect)' };
}

/**
 * Classical Bhava Bala (House Strength) per BPHS Ch. 27, Shlokas 26–30.
 * Combines:
 *  1) Bhavadhipati Bala (full Shadbala virupas of the house's rashi lord)
 *  2) Bhava Digbala (0..60 virupas based on cusp sign nature vs. angular cusps)
 *  3) Bhava Drishti Bala (net planetary aspects onto the Bhava cusp: full for Jupiter/Mercury, ±1/4 for others)
 */
export function computeBhavaBala(
  ctx: Pick<ShadbalaContext, 'planets' | 'bhavaCusps'>,
  shadbalaRows: ShadbalaPlanetRow[],
): BhavaBalaRow[] {
  const planetById = new Map(ctx.planets.map((p) => [p.id, p]));
  const shadbalaById = new Map(shadbalaRows.map((r) => [r.planet, r]));
  const sunLon = planetById.get('Sun')?.longitude ?? 0;
  const moonLon = planetById.get('Moon')?.longitude ?? 0;
  const pakshaArc = angularDistance(moonLon, sunLon);

  const isNaturalBenefic = (pid: SevenPlanetId): boolean => {
    if (pid === 'Jupiter' || pid === 'Venus' || pid === 'Mercury') return true;
    if (pid === 'Moon') return pakshaArc >= 90;
    return false;
  };

  // Resolve 12 Bhava cusps (prefer bhavaCusps from chart; fallback to equal 30° from H1)
  const cuspByHouse = new Map<number, number>();
  for (const c of ctx.bhavaCusps) {
    cuspByHouse.set(c.houseNumber, normalizeDegrees(c.cuspLongitude));
  }
  const h1Lon = cuspByHouse.get(1) ?? 0;
  for (let h = 1; h <= 12; h++) {
    if (!cuspByHouse.has(h)) {
      cuspByHouse.set(h, normalizeDegrees(h1Lon + (h - 1) * 30));
    }
  }

  const rawRows: Omit<BhavaBalaRow, 'rank'>[] = [];
  for (let h = 1; h <= 12; h++) {
    const cuspLon = cuspByHouse.get(h)!;
    const signIndex = Math.floor(cuspLon / 30) % 12;
    const degreeInSign = cuspLon % 30;
    const signInfo = SIGNS[signIndex];
    const lord = signInfo.lord as SevenPlanetId;

    // 1. Bhavadhipati Bala (virupas)
    const lordRow = shadbalaById.get(lord);
    const bhavadhipatiBala = lordRow ? lordRow.totalVirupas : 300;

    // 2. Bhava Digbala (0..60 virupas)
    const { powerlessHouse, signClass } = getBhavaDigbalaPowerlessHouse(signIndex, degreeInSign);
    const powerlessLon = cuspByHouse.get(powerlessHouse)!;
    const bhavaDigbala = Math.max(0, Math.min(60, angularDistance(cuspLon, powerlessLon) / 3));

    // 3. Bhava Drishti Bala (virupas)
    let drishtiSum = 0;
    for (const aspecter of SEVEN_PLANETS) {
      const aspPos = planetById.get(aspecter);
      if (!aspPos) continue;
      const angle = normalizeDegrees(cuspLon - aspPos.longitude);
      const dv = drishtiVirupas(aspecter, angle);
      if (aspecter === 'Jupiter' || aspecter === 'Mercury') {
        drishtiSum += dv; // Full benefic aspectual weight per BPHS Ch. 27
      } else if (isNaturalBenefic(aspecter)) {
        drishtiSum += dv / 4;
      } else {
        drishtiSum -= dv / 4;
      }
    }

    const totalVirupas = bhavadhipatiBala + bhavaDigbala + drishtiSum;
    const totalRupas = totalVirupas / 60;
    const strengthBand: BhavaBalaRow['strengthBand'] =
      totalRupas >= 7.5 ? 'Strong' : totalRupas >= 6.0 ? 'Moderate' : 'Weak';

    const lordYield = lordRow?.ishtaVerdict ? ` (${lordRow.ishtaVerdict})` : '';
    const note = `Lord ${lord}${lordYield} · ${signClass} cusp · Drishti ${drishtiSum >= 0 ? '+' : ''}${drishtiSum.toFixed(1)} virupas`;

    rawRows.push({
      house: h,
      signIndex,
      signName: signInfo.english,
      lord,
      bhavadhipatiBala: Number(bhavadhipatiBala.toFixed(1)),
      bhavaDigbala: Number(bhavaDigbala.toFixed(1)),
      bhavaDrishtiBala: Number(drishtiSum.toFixed(1)),
      totalVirupas: Number(totalVirupas.toFixed(1)),
      totalRupas: Number(totalRupas.toFixed(2)),
      strengthBand,
      note,
    });
  }

  const ranked = [...rawRows]
    .sort((a, b) => b.totalVirupas - a.totalVirupas)
    .map((r, idx) => ({ house: r.house, rank: idx + 1 }));
  const rankMap = new Map(ranked.map((r) => [r.house, r.rank]));

  return rawRows.map((r) => ({
    ...r,
    rank: rankMap.get(r.house) ?? 12,
  }));
}

const SAYANADI_STATES: Array<{
  label: string;
  tone: 'Supportive' | 'Balanced' | 'Restful / Cautious';
}> = [
  { label: 'Sayana (Resting / Quiet Preparation)', tone: 'Restful / Cautious' },
  { label: 'Upavesana (Seated / Steady Waiting)', tone: 'Restful / Cautious' },
  { label: 'Netrapani (Observant / Attentive)', tone: 'Balanced' },
  { label: 'Prakasha (Shining / Clear Expression)', tone: 'Supportive' },
  { label: 'Gamana (Moving / Active Change)', tone: 'Balanced' },
  { label: 'Agamana (Arriving / Bringing Results)', tone: 'Supportive' },
  { label: 'Sabha (In Assembly / Honored)', tone: 'Supportive' },
  { label: 'Agama (Gaining / Acquiring)', tone: 'Supportive' },
  { label: 'Bhojana (Enjoying / Nourished)', tone: 'Supportive' },
  { label: 'Nrityalipsa (Eager / Creative Energy)', tone: 'Supportive' },
  { label: 'Kautuka (Enthusiastic / Uplifted)', tone: 'Supportive' },
  { label: 'Nidra (Sleeping / Delayed Fruit)', tone: 'Restful / Cautious' },
];

const SAYANADI_PLANET_NUM: Record<PlanetId, number> = {
  Sun: 1,
  Moon: 2,
  Mars: 3,
  Mercury: 4,
  Jupiter: 5,
  Venus: 6,
  Saturn: 7,
  Rahu: 8,
  Ketu: 9,
};

/**
 * Planetary Avasthas (Baladi, Jagradadi, Deeptadi, Lajjitadi & Sayanadi) per BPHS Ch. 45.
 */
export function computePlanetaryAvasthas(
  planets: PlanetPosition[],
  context?: {
    ascendantSignIndex?: number;
    moonNakshatraIndex?: number;
    ghatisSinceSunrise?: number;
  },
): PlanetaryAvasthaRow[] {
  const BALADI_ORDER: Array<{
    state: PlanetaryAvasthaRow['baladi'];
    yieldStr: string;
  }> = [
    { state: 'Bala (Infant)', yieldStr: '25% results' },
    { state: 'Kumara (Adolescent)', yieldStr: '50% results' },
    { state: 'Yuva (Youthful)', yieldStr: '100% full results' },
    { state: 'Vriddha (Aged)', yieldStr: 'Minimal results' },
    { state: 'Mrita (Dormant)', yieldStr: 'Very faint / latent' },
  ];

  const naturalMalefics = new Set<PlanetId>(['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu']);
  const naturalBenefics = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
  const moonPos = planets.find((pl) => pl.id === 'Moon');
  const moonStar1 = ((context?.moonNakshatraIndex ?? moonPos?.nakshatraIndex ?? 0) % 27) + 1;
  const lagnaSign1 = ((context?.ascendantSignIndex ?? 0) % 12) + 1;
  const ghatiInt = Math.max(1, Math.ceil(context?.ghatisSinceSunrise ?? 1));

  return planets.map((p) => {
    const isOddSign = p.signIndex % 2 === 0;
    const bucket = Math.min(4, Math.floor(p.degreeInSign / 6));
    const baladiIdx = isOddSign ? bucket : 4 - bucket;
    const baladiObj = BALADI_ORDER[baladiIdx];

    let jagradadi: PlanetaryAvasthaRow['jagradadi'] = 'Swapna (Dreaming)';
    if (p.dignity === 'Exalted' || p.dignity === 'Moolatrikona' || p.dignity === 'Own Sign') {
      jagradadi = 'Jagrat (Awake)';
    } else if (p.dignity === 'Enemy' || p.dignity === 'Great Enemy' || p.dignity === 'Debilitated') {
      jagradadi = 'Sushupti (Sleeping)';
    }

    // Deeptadi Avastha (9 states) per BPHS Ch. 45
    let deeptadi = 'Shanta (Peaceful)';
    if (p.isCombust) {
      deeptadi = 'Kopita (Combust / Afflicted by Sun)';
    } else if (p.dignity === 'Exalted') {
      deeptadi = 'Deepta (Radiant)';
    } else if (p.dignity === 'Own Sign' || p.dignity === 'Moolatrikona') {
      deeptadi = 'Swastha (Self-contained)';
    } else if (p.dignity === 'Great Friend') {
      deeptadi = 'Pramudita (Delighted)';
    } else if (p.dignity === 'Friend') {
      deeptadi = 'Shanta (Peaceful)';
    } else if (p.dignity === 'Neutral') {
      deeptadi = 'Deena (Humble / Neutral)';
    } else if (p.dignity === 'Enemy' || p.dignity === 'Great Enemy') {
      deeptadi = 'Dukha (Distressed)';
    } else if (p.dignity === 'Debilitated') {
      deeptadi = 'Khala (Debilitated / Tested)';
    }

    // Lajjitadi Avastha (6 states) per BPHS Ch. 45
    const sameSignOthers = planets.filter((other) => other.id !== p.id && other.signIndex === p.signIndex);
    const withMalefic = sameSignOthers.some((o) => naturalMalefics.has(o.id));
    const withSun = sameSignOthers.some((o) => o.id === 'Sun');
    const withBenefic = sameSignOthers.some((o) => naturalBenefics.has(o.id));
    let lajjitadi = 'Sama (Steady / Balanced)';
    if (p.dignity === 'Exalted' || p.dignity === 'Moolatrikona') {
      lajjitadi = 'Garvita (Proud / High Stature)';
    } else if (p.wholeSignHouse === 5 && withMalefic) {
      lajjitadi = 'Lajjita (Cautious / Reflective in 5th)';
    } else if (withSun && (p.isCombust || withMalefic)) {
      lajjitadi = 'Kshobhita (Agitated / Pressured)';
    } else if (
      p.dignity === 'Great Friend' ||
      p.dignity === 'Friend' ||
      p.dignity === 'Own Sign' ||
      withBenefic
    ) {
      lajjitadi = 'Mudita (Delighted / Supportive)';
    } else if (p.dignity === 'Enemy' || p.dignity === 'Great Enemy' || p.dignity === 'Debilitated') {
      lajjitadi = withMalefic
        ? 'Trasta (Tested / Guarded)'
        : 'Kshudita (Seeking Strength)';
    }

    // Sayanadi Avastha (12 states) per BPHS Ch. 45:
    // (C * P * A + M + G + L) mod 12 (1..12)
    const pStar1 = ((p.nakshatraIndex ?? 0) % 27) + 1;
    const pNum = SAYANADI_PLANET_NUM[p.id];
    const navIdx1 = Math.min(9, Math.floor((p.degreeInSign % 30) / (30 / 9)) + 1);
    const sayanaRem = (pStar1 * pNum * navIdx1 + moonStar1 + ghatiInt + lagnaSign1) % 12;
    const sayanaIdx = sayanaRem === 0 ? 11 : sayanaRem - 1;
    const sayanaObj = SAYANADI_STATES[sayanaIdx];

    return {
      planet: p.id,
      baladi: baladiObj.state,
      baladiYield: baladiObj.yieldStr,
      jagradadi,
      deeptadi,
      lajjitadi,
      sayanadi: sayanaObj.label,
      sayanadiTone: sayanaObj.tone,
      citation: 'BPHS Ch. 45 (Baladi, Jagradadi, Deeptadi, Lajjitadi & Sayanadi Avasthas)',
    };
  });
}

/**
 * Special Lagnas (Bhava, Hora, Ghatika, Indu, Varnada) per BPHS Ch. 5 & Uttara Kalamrita.
 */
export function computeSpecialLagnas(
  ascendant: AscendantInfo,
  moonPosition: PlanetPosition,
  sunriseSunLon: number,
  minutesSinceSunrise: number,
): SpecialPointInfo[] {
  const ghatis = minutesSinceSunrise / 24; // 1 Ghati = 24 minutes

  // 1. Bhava Lagna: advances 1 sign (30°) every 5 Ghatis (2 hours) = 6° per Ghati
  const bhavaLon = normalizeDegrees(sunriseSunLon + ghatis * 6);
  // 2. Hora Lagna: advances 1 sign (30°) every 2.5 Ghatis (1 hour) = 12° per Ghati
  const horaLon = normalizeDegrees(sunriseSunLon + ghatis * 12);
  // 3. Ghatika Lagna: advances 1 sign (30°) every 1 Ghati (24 min) = 30° per Ghati
  const ghatikaLon = normalizeDegrees(sunriseSunLon + ghatis * 30);

  // 4. Indu Lagna (Uttara Kalamrita): Kalas of 9th lord from Lagna + 9th lord from Moon
  const INDU_KALAS: Record<SevenPlanetId, number> = {
    Sun: 30,
    Moon: 16,
    Mars: 6,
    Mercury: 8,
    Jupiter: 10,
    Venus: 12,
    Saturn: 1,
  };
  const ninthFromLagnaSign = (ascendant.signIndex + 8) % 12;
  const ninthFromMoonSign = (moonPosition.signIndex + 8) % 12;
  const lord9Lagna = SIGNS[ninthFromLagnaSign].lord as SevenPlanetId;
  const lord9Moon = SIGNS[ninthFromMoonSign].lord as SevenPlanetId;
  const kalaSum = INDU_KALAS[lord9Lagna] + INDU_KALAS[lord9Moon];
  const rem = kalaSum % 12 === 0 ? 12 : kalaSum % 12;
  const induSignIdx = (moonPosition.signIndex + rem - 1) % 12;
  const induLon = induSignIdx * 30 + (moonPosition.degreeInSign % 30);

  // 5. Varnada Lagna (BPHS Ch. 5): combines Janma Lagna & Hora Lagna odd/even counts
  const lagnaOdd = ascendant.signIndex % 2 === 0;
  const horaSignIdx = Math.floor(horaLon / 30) % 12;
  const horaOdd = horaSignIdx % 2 === 0;
  const countLagna = lagnaOdd ? ascendant.signIndex + 1 : 12 - ascendant.signIndex;
  const countHora = horaOdd ? horaSignIdx + 1 : 12 - horaSignIdx;
  const varnadaCount =
    lagnaOdd === horaOdd
      ? ((countLagna + countHora - 1) % 12) + 1
      : Math.abs(countLagna - countHora) || 12;
  const varnadaSignIdx = lagnaOdd
    ? (varnadaCount - 1) % 12
    : (12 - varnadaCount) % 12;
  const varnadaLon = varnadaSignIdx * 30 + (ascendant.degreeInSign % 30);

  const makePoint = (
    id: string,
    name: string,
    lon: number,
    note: string,
    citation: string,
  ): SpecialPointInfo => {
    const signIndex = Math.floor(lon / 30) % 12;
    const nak = getNakshatraInfo(lon);
    return {
      id,
      name,
      category: 'Special Lagna',
      longitude: Number(lon.toFixed(6)),
      signIndex,
      signName: SIGNS[signIndex].english,
      degreeFormatted: formatDms(lon % 30).formatted,
      nakshatraIndex: nak.nakshatraIndex,
      nakshatraName: nak.nakshatraName,
      nakshatraLord: nak.nakshatraLord,
      pada: nak.pada,
      wholeSignHouse: getWholeSignHouse(signIndex, ascendant.signIndex),
      note,
      citation,
    };
  };

  return [
    makePoint(
      'bhava_lagna',
      'Bhava Lagna (BL)',
      bhavaLon,
      `Ishta Kala ${ghatis.toFixed(2)} Ghatis since sunrise`,
      'BPHS Ch. 5',
    ),
    makePoint(
      'hora_lagna',
      'Hora Lagna (HL)',
      horaLon,
      'Wealth & material resource reference lagna',
      'BPHS Ch. 5',
    ),
    makePoint(
      'ghatika_lagna',
      'Ghatika Lagna (GL)',
      ghatikaLon,
      'Power, authority & recognition reference lagna',
      'BPHS Ch. 5',
    ),
    makePoint(
      'indu_lagna',
      'Indu Lagna',
      induLon,
      `9th lords ${lord9Lagna} (${INDU_KALAS[lord9Lagna]}) + ${lord9Moon} (${INDU_KALAS[lord9Moon]}) → ${rem}th from Moon`,
      'Uttara Kalamrita Ch. 4',
    ),
    makePoint(
      'varnada_lagna',
      'Varnada Lagna',
      varnadaLon,
      'Career & social status alignment point',
      'BPHS Ch. 5',
    ),
  ];
}

/**
 * Aprakasha (Mathematical) Upagrahas per BPHS Ch. 3.
 */
export function computeAprakashaUpagrahas(
  sunLon: number,
  ascendantSignIndex: number,
): SpecialPointInfo[] {
  const dhuma = normalizeDegrees(sunLon + 133 + 20 / 60);
  const vyatipata = normalizeDegrees(360 - dhuma);
  const parivesha = normalizeDegrees(vyatipata + 180);
  const indrachapa = normalizeDegrees(360 - parivesha);
  const upaketu = normalizeDegrees(indrachapa + 16 + 40 / 60);

  const items: Array<[string, string, number, string]> = [
    ['dhuma', 'Dhuma', dhuma, 'Sun + 133°20′'],
    ['vyatipata', 'Vyatipata', vyatipata, '360° − Dhuma'],
    ['parivesha', 'Parivesha', parivesha, 'Vyatipata + 180°'],
    ['indrachapa', 'Indrachapa (Kodanda)', indrachapa, '360° − Parivesha'],
    ['upaketu', 'Upaketu', upaketu, 'Indrachapa + 16°40′'],
  ];

  return items.map(([id, name, lon, note]) => {
    const signIndex = Math.floor(lon / 30) % 12;
    const nak = getNakshatraInfo(lon);
    return {
      id,
      name,
      category: 'Aprakasha Upagraha',
      longitude: Number(lon.toFixed(6)),
      signIndex,
      signName: SIGNS[signIndex].english,
      degreeFormatted: formatDms(lon % 30).formatted,
      nakshatraIndex: nak.nakshatraIndex,
      nakshatraName: nak.nakshatraName,
      nakshatraLord: nak.nakshatraLord,
      pada: nak.pada,
      wholeSignHouse: getWholeSignHouse(signIndex, ascendantSignIndex),
      note,
      citation: 'BPHS Ch. 3 (Aprakasha Grahas)',
    };
  });
}

/**
 * Saturn portion index (0..7 out of 8 day/night segments) for Gulika & Mandi per BPHS Ch. 3 / Phaladeepika.
 * Day (Sun..Sat): 6, 5, 4, 3, 2, 1, 0 (i.e. 7th..1st portion)
 * Night (Sun..Sat): 2, 1, 0, 6, 5, 4, 3 (i.e. 3rd..4th portion)
 */
export function getSaturnPortionIndex(vedicWeekday: number, isDayBirth: boolean): number {
  const dayPortions = [6, 5, 4, 3, 2, 1, 0];
  const nightPortions = [2, 1, 0, 6, 5, 4, 3];
  return isDayBirth ? dayPortions[vedicWeekday % 7] : nightPortions[vedicWeekday % 7];
}
