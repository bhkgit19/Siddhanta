import type {
  PlanetId,
  SevenPlanetId,
  VargaChartData,
  VargaId,
  VargaVariant,
  VimshopakaPlanetRow,
} from '../shared/types.ts';
import {
  SIGNS,
  evaluateDignity,
  getNavamshaSignIndex,
  getWholeSignHouse,
  normalizeDegrees,
} from './parashari.ts';

export const SEVEN_PLANETS: SevenPlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];

export const ALL_PLANETS: PlanetId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
];

export interface VargaMeta {
  id: VargaId;
  divisionNumber: number;
  name: string;
  sanskritName: string;
  domain: string;
  formulaCitation: string;
}

export const VARGA_LIST: VargaMeta[] = [
  { id: 'D1', divisionNumber: 1, name: 'Rashi (D-1)', sanskritName: 'Rashi', domain: 'Physical body, general destiny & Lagna', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D2', divisionNumber: 2, name: 'Hora (D-2)', sanskritName: 'Hora', domain: 'Wealth & material resources', formulaCitation: 'BPHS Ch. 6 (Sun/Moon Hora)' },
  { id: 'D3', divisionNumber: 3, name: 'Drekkana (D-3)', sanskritName: 'Drekkana', domain: 'Siblings, courage & initiative', formulaCitation: 'BPHS Ch. 6 (1-5-9 Trikona)' },
  { id: 'D4', divisionNumber: 4, name: 'Chaturthamsha (D-4)', sanskritName: 'Chaturthamsha', domain: 'Fixed assets, home & fortune', formulaCitation: 'BPHS Ch. 6 (1-4-7-10 Kendra)' },
  { id: 'D7', divisionNumber: 7, name: 'Saptamsha (D-7)', sanskritName: 'Saptamsha', domain: 'Children, progeny & creative legacy', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D9', divisionNumber: 9, name: 'Navamsha (D-9)', sanskritName: 'Navamsha', domain: 'Marriage, dharma & inner planetary strength', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D10', divisionNumber: 10, name: 'Dashamsha (D-10)', sanskritName: 'Dashamsha', domain: 'Profession, authority & public karma', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D12', divisionNumber: 12, name: 'Dwadashamsha (D-12)', sanskritName: 'Dwadashamsha', domain: 'Parents & ancestral lineage', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D16', divisionNumber: 16, name: 'Shodashamsha (D-16)', sanskritName: 'Shodashamsha', domain: 'Vehicles, comforts & inner happiness', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D20', divisionNumber: 20, name: 'Vimshamsha (D-20)', sanskritName: 'Vimshamsha', domain: 'Spiritual practice & upasana', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D24', divisionNumber: 24, name: 'Chaturvimshamsha (D-24)', sanskritName: 'Siddhamsha', domain: 'Education, scholarship & learning', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D27', divisionNumber: 27, name: 'Saptavimshamsha (D-27)', sanskritName: 'Bhamsha', domain: 'Physical stamina & vitality', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D30', divisionNumber: 30, name: 'Trimshamsha (D-30)', sanskritName: 'Trimshamsha', domain: 'Adversities, faults & resilience', formulaCitation: 'BPHS Ch. 6 (Unequal 5/5/8/7/5°)' },
  { id: 'D40', divisionNumber: 40, name: 'Khavedamsha (D-40)', sanskritName: 'Khavedamsha', domain: 'Auspicious & inauspicious maternal karma', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D45', divisionNumber: 45, name: 'Akshavedamsha (D-45)', sanskritName: 'Akshavedamsha', domain: 'Character & paternal karma', formulaCitation: 'BPHS Ch. 6' },
  { id: 'D60', divisionNumber: 60, name: 'Shashtiamsha (D-60)', sanskritName: 'Shashtiamsha', domain: 'Past-life karma & fine differentiation', formulaCitation: 'BPHS Ch. 6 (60 Deities)' },
  { id: 'D150', divisionNumber: 150, name: 'Nadiamsha (D-150)', sanskritName: 'Nadiamsha', domain: 'Sub-minute Nadi differentiation (0°12′ span)', formulaCitation: 'Chandra Kala Nadi / Deva Keralam (Equal 150-part)' },
];

/**
 * 60 Shashtiamsha (D-60) deity names per BPHS Ch. 6 (for odd signs 1..60; reversed for even signs).
 */
const SHASHTIAMSHA_DEITIES: Array<{ name: string; nature: 'Benefic' | 'Malefic' }> = [
  { name: 'Ghora', nature: 'Malefic' },
  { name: 'Rakshasa', nature: 'Malefic' },
  { name: 'Deva', nature: 'Benefic' },
  { name: 'Kubera', nature: 'Benefic' },
  { name: 'Yaksha', nature: 'Benefic' },
  { name: 'Kinnara', nature: 'Benefic' },
  { name: 'Bhrashta', nature: 'Malefic' },
  { name: 'Kulaghna', nature: 'Malefic' },
  { name: 'Garala', nature: 'Malefic' },
  { name: 'Vahni', nature: 'Malefic' },
  { name: 'Maya', nature: 'Malefic' },
  { name: 'Purishaka', nature: 'Malefic' },
  { name: 'Apampati', nature: 'Benefic' },
  { name: 'Marutwan', nature: 'Benefic' },
  { name: 'Kaala', nature: 'Malefic' },
  { name: 'Sarpa', nature: 'Malefic' },
  { name: 'Amrita', nature: 'Benefic' },
  { name: 'Indu', nature: 'Benefic' },
  { name: 'Mridu', nature: 'Benefic' },
  { name: 'Komala', nature: 'Benefic' },
  { name: 'Heramba', nature: 'Benefic' },
  { name: 'Brahma', nature: 'Benefic' },
  { name: 'Vishnu', nature: 'Benefic' },
  { name: 'Maheshwara', nature: 'Benefic' },
  { name: 'Deva (25)', nature: 'Benefic' },
  { name: 'Ardra', nature: 'Benefic' },
  { name: 'Kalinasha', nature: 'Benefic' },
  { name: 'Kshiteesha', nature: 'Benefic' },
  { name: 'Kamalakara', nature: 'Benefic' },
  { name: 'Gulika', nature: 'Malefic' },
  { name: 'Mrityu', nature: 'Malefic' },
  { name: 'Kaala (32)', nature: 'Malefic' },
  { name: 'Davagni', nature: 'Malefic' },
  { name: 'Ghora (34)', nature: 'Malefic' },
  { name: 'Yama', nature: 'Malefic' },
  { name: 'Kantaka', nature: 'Malefic' },
  { name: 'Sudha', nature: 'Benefic' },
  { name: 'Amrita (38)', nature: 'Benefic' },
  { name: 'Purnachandra', nature: 'Benefic' },
  { name: 'Vishadagdha', nature: 'Malefic' },
  { name: 'Kulanasha', nature: 'Malefic' },
  { name: 'Vamshakshaya', nature: 'Malefic' },
  { name: 'Utpata', nature: 'Malefic' },
  { name: 'Kaala (44)', nature: 'Malefic' },
  { name: 'Saumya', nature: 'Benefic' },
  { name: 'Komala (46)', nature: 'Benefic' },
  { name: 'Sheetala', nature: 'Benefic' },
  { name: 'Karaladamshtra', nature: 'Malefic' },
  { name: 'Chandramukhi', nature: 'Benefic' },
  { name: 'Praveena', nature: 'Benefic' },
  { name: 'Kalapavaka', nature: 'Malefic' },
  { name: 'Dandayudha', nature: 'Malefic' },
  { name: 'Nirmala', nature: 'Benefic' },
  { name: 'Saumya (54)', nature: 'Benefic' },
  { name: 'Krura', nature: 'Malefic' },
  { name: 'Atisheetala', nature: 'Benefic' },
  { name: 'Amrita (57)', nature: 'Benefic' },
  { name: 'Payodhi', nature: 'Benefic' },
  { name: 'Bhramana', nature: 'Malefic' },
  { name: 'Indurekha', nature: 'Benefic' },
];

export function computeVargaPlacement(
  longitude: number,
  vargaId: VargaId,
  variant: VargaVariant = 'bphs_standard',
): { signIndex: number; detail?: string } {
  const norm = normalizeDegrees(longitude);
  const sign = Math.floor(norm / 30) % 12;
  const deg = norm % 30;
  const isOddSign = sign % 2 === 0; // Aries(0), Gemini(2), Leo(4), Libra(6), Sag(8), Aq(10)
  const modality = SIGNS[sign].modality; // movable | fixed | dual
  const element = SIGNS[sign].element; // fire | earth | air | water

  switch (vargaId) {
    case 'D1':
      return { signIndex: sign };

    case 'D2': {
      if (variant === 'parivritti_jagannatha') {
        return { signIndex: Math.floor(norm / 15) % 12, detail: 'Parivritti Hora' };
      }
      const firstHalf = deg < 15;
      const signIndex = isOddSign ? (firstHalf ? 4 : 3) : firstHalf ? 3 : 4;
      return { signIndex, detail: signIndex === 4 ? 'Surya Hora' : 'Chandra Hora' };
    }

    case 'D3': {
      if (variant === 'parivritti_jagannatha') {
        return { signIndex: Math.floor(norm / 10) % 12, detail: 'Parivritti Drekkana' };
      }
      const part = Math.min(2, Math.floor(deg / 10));
      return { signIndex: (sign + part * 4) % 12 };
    }

    case 'D4': {
      const part = Math.min(3, Math.floor(deg / 7.5));
      return { signIndex: (sign + part * 3) % 12 };
    }

    case 'D7': {
      const part = Math.min(6, Math.floor((deg * 7) / 30));
      const start = isOddSign ? sign : (sign + 6) % 12;
      return { signIndex: (start + part) % 12 };
    }

    case 'D9':
      return { signIndex: getNavamshaSignIndex(norm) };

    case 'D10': {
      const part = Math.min(9, Math.floor(deg / 3));
      const start = isOddSign ? sign : (sign + 8) % 12;
      return { signIndex: (start + part) % 12 };
    }

    case 'D12': {
      const part = Math.min(11, Math.floor(deg / 2.5));
      return { signIndex: (sign + part) % 12 };
    }

    case 'D16': {
      const part = Math.min(15, Math.floor((deg * 16) / 30));
      const start = modality === 'movable' ? 0 : modality === 'fixed' ? 4 : 8;
      return { signIndex: (start + part) % 12 };
    }

    case 'D20': {
      const part = Math.min(19, Math.floor((deg * 20) / 30));
      const start = modality === 'movable' ? 0 : modality === 'fixed' ? 8 : 4;
      return { signIndex: (start + part) % 12 };
    }

    case 'D24': {
      const part = Math.min(23, Math.floor((deg * 24) / 30));
      const start = isOddSign ? 4 : 3;
      return { signIndex: (start + part) % 12 };
    }

    case 'D27': {
      const part = Math.min(26, Math.floor((deg * 27) / 30));
      const start =
        element === 'fire' ? 0 : element === 'earth' ? 3 : element === 'air' ? 6 : 9;
      return { signIndex: (start + part) % 12 };
    }

    case 'D30': {
      // Exact BPHS Ch. 6 unequal Trimshamsha spans
      if (isOddSign) {
        if (deg < 5) return { signIndex: 0, detail: 'Mars (0–5°)' };
        if (deg < 10) return { signIndex: 10, detail: 'Saturn (5–10°)' };
        if (deg < 18) return { signIndex: 8, detail: 'Jupiter (10–18°)' };
        if (deg < 25) return { signIndex: 2, detail: 'Mercury (18–25°)' };
        return { signIndex: 6, detail: 'Venus (25–30°)' };
      } else {
        if (deg < 5) return { signIndex: 1, detail: 'Venus (0–5°)' };
        if (deg < 12) return { signIndex: 5, detail: 'Mercury (5–12°)' };
        if (deg < 20) return { signIndex: 11, detail: 'Jupiter (12–20°)' };
        if (deg < 25) return { signIndex: 9, detail: 'Saturn (20–25°)' };
        return { signIndex: 7, detail: 'Mars (25–30°)' };
      }
    }

    case 'D40': {
      const part = Math.min(39, Math.floor((deg * 40) / 30));
      const start = isOddSign ? 0 : 6;
      return { signIndex: (start + part) % 12 };
    }

    case 'D45': {
      const part = Math.min(44, Math.floor((deg * 45) / 30));
      const start = modality === 'movable' ? 0 : modality === 'fixed' ? 4 : 8;
      return { signIndex: (start + part) % 12 };
    }

    case 'D60': {
      const part = Math.min(59, Math.floor(deg * 2));
      const deityIdx = isOddSign ? part : 59 - part;
      const deity = SHASHTIAMSHA_DEITIES[deityIdx];
      return {
        signIndex: (sign + part) % 12,
        detail: `#${deityIdx + 1} ${deity.name} (${deity.nature})`,
      };
    }

    case 'D150': {
      // Chandra Kala Nadi equal 150-part Nadiamsha (0°12' per part)
      // Movable: 1..150 forward from Aries; Fixed: 150..1 reverse from Pisces; Dual: 76..150, 1..75 from Cancer
      const part = Math.min(149, Math.floor(deg * 5));
      let nadiNum: number;
      let signIndex: number;
      if (modality === 'movable') {
        nadiNum = part + 1;
        signIndex = part % 12;
      } else if (modality === 'fixed') {
        nadiNum = 150 - part;
        signIndex = (11 - (part % 12) + 12) % 12;
      } else {
        nadiNum = ((75 + part) % 150) + 1;
        signIndex = (3 + part) % 12;
      }
      return {
        signIndex,
        detail: `Nadiamsha #${nadiNum}/150`,
      };
    }
  }
}

export function computeAllVargas(
  ascendantLon: number,
  planetLongitudes: Record<PlanetId, number>,
  variant: VargaVariant = 'bphs_standard',
): Record<VargaId, VargaChartData> {
  const result = {} as Record<VargaId, VargaChartData>;

  for (const meta of VARGA_LIST) {
    const lagnaRes = computeVargaPlacement(ascendantLon, meta.id, variant);
    const planetsMap = {} as VargaChartData['planets'];

    for (const pid of ALL_PLANETS) {
      const pRes = computeVargaPlacement(planetLongitudes[pid], meta.id, variant);
      planetsMap[pid] = {
        signIndex: pRes.signIndex,
        signName: SIGNS[pRes.signIndex].english,
        house: getWholeSignHouse(pRes.signIndex, lagnaRes.signIndex),
        detail: pRes.detail,
      };
    }

    const citation =
      (meta.id === 'D2' || meta.id === 'D3') && variant === 'parivritti_jagannatha'
        ? 'Parivritti / Jagannatha cyclical varga variant'
        : meta.formulaCitation;

    result[meta.id] = {
      id: meta.id,
      divisionNumber: meta.divisionNumber,
      name: meta.name,
      sanskritName: meta.sanskritName,
      domain: meta.domain,
      formulaCitation: citation,
      lagnaSignIndex: lagnaRes.signIndex,
      lagnaSignName: SIGNS[lagnaRes.signIndex].english,
      lagnaDetail: lagnaRes.detail,
      planets: planetsMap,
    };
  }

  return result;
}

/**
 * BPHS Ch. 6 Vimshopaka Bala dignity score out of 20 for a single varga placement.
 */
function dignityScoreOutOf20(
  planet: SevenPlanetId,
  vargaSignIndex: number,
  allD1SignIndices: Record<PlanetId, number>,
): number {
  const { dignity } = evaluateDignity(planet, vargaSignIndex, 10, allD1SignIndices);
  switch (dignity) {
    case 'Exalted':
    case 'Moolatrikona':
    case 'Own Sign':
      return 20;
    case 'Great Friend':
      return 18;
    case 'Friend':
      return 15;
    case 'Neutral':
      return 10;
    case 'Enemy':
      return 7;
    case 'Great Enemy':
    case 'Debilitated':
      return 5;
  }
}

const VIMSHOPAKA_WEIGHTS: Record<
  'shadvarga' | 'saptavarga' | 'dashavarga' | 'shodashavarga',
  Array<[VargaId, number]>
> = {
  // BPHS Ch. 6 exact weights (each scheme sums to 20.0)
  shadvarga: [
    ['D1', 6],
    ['D2', 2],
    ['D3', 4],
    ['D9', 5],
    ['D12', 2],
    ['D30', 1],
  ],
  saptavarga: [
    ['D1', 5],
    ['D2', 2],
    ['D3', 3],
    ['D7', 2.5],
    ['D9', 4.5],
    ['D12', 2],
    ['D30', 1],
  ],
  dashavarga: [
    ['D1', 3],
    ['D2', 1.5],
    ['D3', 1.5],
    ['D7', 1.5],
    ['D9', 1.5],
    ['D10', 1.5],
    ['D12', 1.5],
    ['D16', 1.5],
    ['D30', 1.5],
    ['D60', 5],
  ],
  shodashavarga: [
    ['D1', 3.5],
    ['D2', 1],
    ['D3', 1],
    ['D4', 0.5],
    ['D7', 0.5],
    ['D9', 3],
    ['D10', 0.5],
    ['D12', 0.5],
    ['D16', 2],
    ['D20', 0.5],
    ['D24', 0.5],
    ['D27', 0.5],
    ['D30', 1],
    ['D40', 0.5],
    ['D45', 0.5],
    ['D60', 4],
  ],
};

export function computeVimshopakaBala(
  vargas: Record<VargaId, VargaChartData>,
  allD1SignIndices: Record<PlanetId, number>,
): VimshopakaPlanetRow[] {
  return SEVEN_PLANETS.map((planet) => {
    const scoreScheme = (scheme: keyof typeof VIMSHOPAKA_WEIGHTS): number => {
      let sum = 0;
      for (const [vargaId, weight] of VIMSHOPAKA_WEIGHTS[scheme]) {
        const signIdx = vargas[vargaId].planets[planet].signIndex;
        const unit = dignityScoreOutOf20(planet, signIdx, allD1SignIndices) / 20;
        sum += weight * unit;
      }
      return Number(sum.toFixed(2));
    };

    const shadvarga = scoreScheme('shadvarga');
    const saptavarga = scoreScheme('saptavarga');
    const dashavarga = scoreScheme('dashavarga');
    const shodashavarga = scoreScheme('shodashavarga');

    let assessment: VimshopakaPlanetRow['assessment'] = 'Madhya (Moderate)';
    if (shodashavarga >= 15) assessment = 'Ati-Purna (Very Strong)';
    else if (shodashavarga >= 12) assessment = 'Purna (Strong)';
    else if (shodashavarga < 8.5) assessment = 'Alpa (Weak)';

    return {
      planet,
      shadvarga,
      saptavarga,
      dashavarga,
      shodashavarga,
      assessment,
    };
  });
}
