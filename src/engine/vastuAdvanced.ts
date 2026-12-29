import type {
  VastuMarkerEvaluation,
  VastuPlotDimensions,
  VastuZone8,
} from '../shared/types.ts';

// ============================================================================
// VASTU BATCH 2: CLASSICAL MANDALA, AYADI SHADVARGA, CUT/EXTENSION,
// MARMA DIAGONALS, BHOOMI PARIKSHA & ORIENTATION / COLOR-MATERIAL GUIDE
//
// References: Brihat Samhita Ch. 53, Mayamata Ch. 7, 9, 16, Manasara Ch. 7–9,
//             Samarangana Sutradhara, Vishwakarma Prakasha.
// All guidance is strictly non-fatalistic and non-structural-first.
// ============================================================================

// ----------------------------------------------------------------------------
// 1. 45 DEVTAS — 9×9 PARAMASHAYIKA VASTU PURUSHA MANDALA (81 Cells)
// ----------------------------------------------------------------------------

export type DevtaRing = 'Center (Brahma)' | 'Inner Cardinal (4)' | 'Inner Corner (8)' | 'Outer Ring (32)';

export interface VastuDevtaInfo {
  id: string;
  name: string;
  ring: DevtaRing;
  direction: string;
  attribute: string;
  practicalFocus: string;
  color: string;
}

export const VASTU_DEVTAS_45: Record<string, VastuDevtaInfo> = {
  // CENTER (1 deity, 9 cells)
  Brahma: {
    id: 'Brahma',
    name: 'Brahma',
    ring: 'Center (Brahma)',
    direction: 'Center (Akasha)',
    attribute: 'Open space, equilibrium & vitality source',
    practicalFocus: 'Keep the center light, uncluttered, and well-lit with easy circulation.',
    color: '#D9A74A',
  },
  // INNER CARDINAL (4 deities, 6 cells each = 24 cells)
  Bhudhara: {
    id: 'Bhudhara',
    name: 'Bhudhara (Prithvidhara)',
    ring: 'Inner Cardinal (4)',
    direction: 'North (Inner)',
    attribute: 'Sustenance, grounding & manifestation',
    practicalFocus: 'Supports calm work, organization, and clutter-free family spaces.',
    color: '#4F7FA6',
  },
  Aryama: {
    id: 'Aryama',
    name: 'Aryama',
    ring: 'Inner Cardinal (4)',
    direction: 'East (Inner)',
    attribute: 'Connections, goodwill & social harmony',
    practicalFocus: 'Ideal for open reception, daylight, and warm family gathering areas.',
    color: '#5D9C79',
  },
  Vivaswan: {
    id: 'Vivaswan',
    name: 'Vivaswan',
    ring: 'Inner Cardinal (4)',
    direction: 'South (Inner)',
    attribute: 'Order, discipline & steady energy',
    practicalFocus: 'Good for restful sleeping alignment and steady routines.',
    color: '#C87855',
  },
  Mitra: {
    id: 'Mitra',
    name: 'Mitra',
    ring: 'Inner Cardinal (4)',
    direction: 'West (Inner)',
    attribute: 'Friendship, cooperation & steady reward',
    practicalFocus: 'Supports dining, constructive teamwork, and calm conversation.',
    color: '#7E72A8',
  },
  // INNER CORNER PAIRS (8 deities, 2 cells each = 16 cells)
  Apaha: { id: 'Apaha', name: 'Apaha', ring: 'Inner Corner (8)', direction: 'NE Inner', attribute: 'Healing & purity', practicalFocus: 'Keep clean, bright, and free of stagnant dampness.', color: '#3E8E88' },
  Apahavatsa: { id: 'Apahavatsa', name: 'Apahavatsa', ring: 'Inner Corner (8)', direction: 'NE Inner', attribute: 'Renewal & nourishment', practicalFocus: 'Supports drinking-water hygiene and quiet reflection.', color: '#3E8E88' },
  Savita: { id: 'Savita', name: 'Savita', ring: 'Inner Corner (8)', direction: 'SE Inner', attribute: 'Initiative & spark', practicalFocus: 'Keep kitchen/utility areas ventilated and orderly.', color: '#C66A4B' },
  Savitra: { id: 'Savitra', name: 'Savitra', ring: 'Inner Corner (8)', direction: 'SE Inner', attribute: 'Execution & momentum', practicalFocus: 'Good for active preparation without flame clutter.', color: '#C66A4B' },
  Indra: { id: 'Indra', name: 'Indra', ring: 'Inner Corner (8)', direction: 'SW Inner', attribute: 'Strength & stewardship', practicalFocus: 'Anchor heavy furniture safely along solid walls.', color: '#7D6A54' },
  Jaya: { id: 'Jaya', name: 'Jaya', ring: 'Inner Corner (8)', direction: 'SW Inner', attribute: 'Skill & perseverance', practicalFocus: 'Supports mastery, focused craft, and restful stability.', color: '#7D6A54' },
  Rudra: { id: 'Rudra', name: 'Rudra', ring: 'Inner Corner (8)', direction: 'NW Inner', attribute: 'Release & clarity', practicalFocus: 'Maintain smooth airflow and tidy storage rotation.', color: '#6E7F94' },
  Rajayakshma: { id: 'Rajayakshma', name: 'Rajayakshma', ring: 'Inner Corner (8)', direction: 'NW Inner', attribute: 'Support & recovery', practicalFocus: 'Ensure good cross-ventilation and fresh linens.', color: '#6E7F94' },
  // OUTER RING (32 deities, 1 cell each = 32 cells)
  Roga: { id: 'Roga', name: 'Roga', ring: 'Outer Ring (32)', direction: 'N1 (NW corner)', attribute: 'Boundary vigilance', practicalFocus: 'Keep surfaces dry, bright, and clean.', color: '#567890' },
  Ahir: { id: 'Ahir', name: 'Ahir (Naga)', ring: 'Outer Ring (32)', direction: 'N2', attribute: 'Alertness & boundaries', practicalFocus: 'Avoid dark storage piles; keep lighting warm.', color: '#4F7FA6' },
  Mukhya: { id: 'Mukhya', name: 'Mukhya', ring: 'Outer Ring (32)', direction: 'N3', attribute: 'Core stability & order', practicalFocus: 'Prime North entrance / study alignment.', color: '#3F8E6F' },
  Bhallata: { id: 'Bhallata', name: 'Bhallata', ring: 'Outer Ring (32)', direction: 'N4', attribute: 'Abundance & Kubera flow', practicalFocus: 'Prime North entrance; keep spotless and welcoming.', color: '#3F8E6F' },
  Soma: { id: 'Soma', name: 'Soma', ring: 'Outer Ring (32)', direction: 'N5', attribute: 'Calm prosperity & grace', practicalFocus: 'Prime North entrance; gentle evening light.', color: '#3F8E6F' },
  Bhujanga: { id: 'Bhujanga', name: 'Bhujanga', ring: 'Outer Ring (32)', direction: 'N6', attribute: 'Adaptability & vigilance', practicalFocus: 'Keep hinges oiled and entry clutter-free.', color: '#4F7FA6' },
  Aditi: { id: 'Aditi', name: 'Aditi', ring: 'Outer Ring (32)', direction: 'N7', attribute: 'Boundless openness', practicalFocus: 'Supports balanced hospitality and fresh air.', color: '#4F7FA6' },
  Diti: { id: 'Diti', name: 'Diti', ring: 'Outer Ring (32)', direction: 'N8', attribute: 'Vision & foresight', practicalFocus: 'Keep NE transition light and calm.', color: '#3E8E88' },
  Shikhi: { id: 'Shikhi', name: 'Shikhi (Agni/Ishana)', ring: 'Outer Ring (32)', direction: 'E1 (NE corner)', attribute: 'Wisdom & subtle fire', practicalFocus: 'Ideal for calm meditation, light, and clean water.', color: '#3E8E88' },
  Parjanya: { id: 'Parjanya', name: 'Parjanya', ring: 'Outer Ring (32)', direction: 'E2', attribute: 'Nourishment & renewal', practicalFocus: 'Good for morning daylight and healthy plants.', color: '#5D9C79' },
  Jayanta: { id: 'Jayanta', name: 'Jayanta', ring: 'Outer Ring (32)', direction: 'E3', attribute: 'Victory & fresh momentum', practicalFocus: 'Prime East entrance for vitality and progress.', color: '#3F8E6F' },
  Mahendra: { id: 'Mahendra', name: 'Indra (Mahendra)', ring: 'Outer Ring (32)', direction: 'E4', attribute: 'Leadership & social reach', practicalFocus: 'Prime East entrance; clear sightlines.', color: '#3F8E6F' },
  Surya: { id: 'Surya', name: 'Surya', ring: 'Outer Ring (32)', direction: 'E5', attribute: 'Radiance & visibility', practicalFocus: 'Let in gentle morning sun; shade harsh glare.', color: '#C68B3F' },
  Satya: { id: 'Satya', name: 'Satya', ring: 'Outer Ring (32)', direction: 'E6', attribute: 'Integrity & clarity', practicalFocus: 'Supports honest communication and neat study.', color: '#5D9C79' },
  Bhrisha: { id: 'Bhrisha', name: 'Bhrisha', ring: 'Outer Ring (32)', direction: 'E7', attribute: 'Churning & energy', practicalFocus: 'Keep utility appliances orderly and ventilated.', color: '#C66A4B' },
  Antariksha: { id: 'Antariksha', name: 'Antariksha', ring: 'Outer Ring (32)', direction: 'E8', attribute: 'Open space & transition', practicalFocus: 'Keep SE-East corner free of dampness or leaks.', color: '#C66A4B' },
  Anila: { id: 'Anila', name: 'Anila (Agni/Vayu)', ring: 'Outer Ring (32)', direction: 'S1 (SE corner)', attribute: 'Heat & transformation', practicalFocus: 'Best for ventilated kitchen stove or electrical board.', color: '#B85A3F' },
  Pusha: { id: 'Pusha', name: 'Pusha', ring: 'Outer Ring (32)', direction: 'S2', attribute: 'Nourishment & service', practicalFocus: 'Supports disciplined preparation and routine.', color: '#C87855' },
  Vitatha: { id: 'Vitatha', name: 'Vitatha', ring: 'Outer Ring (32)', direction: 'S3', attribute: 'Resourcefulness & growth', practicalFocus: 'Classically favorable South entrance.', color: '#3F8E6F' },
  Grihakshata: { id: 'Grihakshata', name: 'Grihakshata', ring: 'Outer Ring (32)', direction: 'S4', attribute: 'Protection & recognition', practicalFocus: 'Prime South entrance with steady lighting.', color: '#3F8E6F' },
  Yama: { id: 'Yama', name: 'Yama', ring: 'Outer Ring (32)', direction: 'S5', attribute: 'Order & rest', practicalFocus: 'Good for restful sleeping and firm schedules.', color: '#A36652' },
  Gandharva: { id: 'Gandharva', name: 'Gandharva', ring: 'Outer Ring (32)', direction: 'S6', attribute: 'Arts & expression', practicalFocus: 'Good for creative practice with warm light.', color: '#C87855' },
  Bhringaraja: { id: 'Bhringaraja', name: 'Bhringaraja', ring: 'Outer Ring (32)', direction: 'S7', attribute: 'Discernment & filtering', practicalFocus: 'Keep dry, clean, and well-ventilated.', color: '#8F6A57' },
  Mriga: { id: 'Mriga', name: 'Mriga', ring: 'Outer Ring (32)', direction: 'S8', attribute: 'Focus & endurance', practicalFocus: 'Anchor heavy furniture securely against wall.', color: '#8F6A57' },
  Pitri: { id: 'Pitri', name: 'Pitri (Nairuti)', ring: 'Outer Ring (32)', direction: 'W1 (SW corner)', attribute: 'Heritage & stability', practicalFocus: 'Ideal for grounded master bedroom or safe.', color: '#6E5A4C' },
  Dauvarika: { id: 'Dauvarika', name: 'Dauvarika', ring: 'Outer Ring (32)', direction: 'W2', attribute: 'Gatekeeping & discretion', practicalFocus: 'Supports secure storage and calm rest.', color: '#7D6A54' },
  Sugriva: { id: 'Sugriva', name: 'Sugriva', ring: 'Outer Ring (32)', direction: 'W3', attribute: 'Learning & alliances', practicalFocus: 'Auspicious West entrance; great for study.', color: '#3F8E6F' },
  Pushpadanta: { id: 'Pushpadanta', name: 'Pushpadanta', ring: 'Outer Ring (32)', direction: 'W4', attribute: 'Fulfillment & prosperity', practicalFocus: 'Prime West entrance for steady gains.', color: '#3F8E6F' },
  Varuna: { id: 'Varuna', name: 'Varuna', ring: 'Outer Ring (32)', direction: 'W5', attribute: 'Discipline & cosmic law', practicalFocus: 'Auspicious West entrance; calm evening vibe.', color: '#3F8E6F' },
  Asura: { id: 'Asura', name: 'Asura', ring: 'Outer Ring (32)', direction: 'W6', attribute: 'Detox & release', practicalFocus: 'Maintain clear exhaust airflow if utility/bath.', color: '#6E7F94' },
  Shosha: { id: 'Shosha', name: 'Shosha', ring: 'Outer Ring (32)', direction: 'W7', attribute: 'Drying & clearing', practicalFocus: 'Ensure dry surfaces and proper ventilation.', color: '#6E7F94' },
  Papayakshma: { id: 'Papayakshma', name: 'Papayakshma', ring: 'Outer Ring (32)', direction: 'W8', attribute: 'Renewal & rest', practicalFocus: 'Keep uncluttered and quietly illuminated.', color: '#6E7F94' },
};

// Exact 9×9 grid layout (row 0 = North, row 8 = South, col 0 = West, col 8 = East).
// Total cells = 81; unique deities = 45 (1 Brahma + 4 inner cardinal + 8 inner corner + 32 outer ring).
export const MANDALA_9X9_DEVTA_GRID: string[][] = [
  ['Roga', 'Ahir', 'Mukhya', 'Bhallata', 'Soma', 'Bhujanga', 'Aditi', 'Diti', 'Shikhi'],
  ['Papayakshma', 'Rudra', 'Bhudhara', 'Bhudhara', 'Bhudhara', 'Bhudhara', 'Bhudhara', 'Apaha', 'Parjanya'],
  ['Shosha', 'Rajayakshma', 'Rudra', 'Bhudhara', 'Apahavatsa', 'Apaha', 'Apahavatsa', 'Aryama', 'Jayanta'],
  ['Asura', 'Mitra', 'Mitra', 'Brahma', 'Brahma', 'Brahma', 'Aryama', 'Aryama', 'Mahendra'],
  ['Varuna', 'Mitra', 'Mitra', 'Brahma', 'Brahma', 'Brahma', 'Aryama', 'Aryama', 'Surya'],
  ['Pushpadanta', 'Mitra', 'Mitra', 'Brahma', 'Brahma', 'Brahma', 'Aryama', 'Savitra', 'Satya'],
  ['Sugriva', 'Indra', 'Jaya', 'Vivaswan', 'Vivaswan', 'Vivaswan', 'Savita', 'Savitra', 'Bhrisha'],
  ['Dauvarika', 'Indra', 'Jaya', 'Vivaswan', 'Vivaswan', 'Vivaswan', 'Vivaswan', 'Savita', 'Antariksha'],
  ['Pitri', 'Mriga', 'Bhringaraja', 'Gandharva', 'Yama', 'Grihakshata', 'Vitatha', 'Pusha', 'Anila'],
];

// ----------------------------------------------------------------------------
// 2. MARMA & MAHAMARMA DIAGONAL INTERSECTION CHECK
// ----------------------------------------------------------------------------

export interface MarmaAlert {
  markerId: string;
  label: string;
  kind: 'Mahamarma (Center Intersection)' | 'Primary Diagonal (NE–SW / NW–SE)';
  detail: string;
  nonStructuralTip: string;
}

const HEAVY_MARMA_TYPES = new Set([
  'staircase',
  'toilet_bath',
  'septic_tank',
  'kitchen',
  'water_overhead',
  'electrical_panel',
]);

/**
 * Checks whether heavy/fixed utility markers sit on the central Mahamarma
 * intersection or closely along either primary diagonal (NE–SW or NW–SE).
 */
export function evaluateMarmaDiagonals(
  evaluations: VastuMarkerEvaluation[],
  center: { x: number; y: number },
): MarmaAlert[] {
  const alerts: MarmaAlert[] = [];
  for (const ev of evaluations) {
    if (!HEAVY_MARMA_TYPES.has(ev.type)) continue;
    const dx = ev.x - center.x;
    const dy = ev.y - center.y;
    const distCenter = Math.hypot(dx, dy);

    if (distCenter < 0.08) {
      alerts.push({
        markerId: ev.id,
        label: ev.label,
        kind: 'Mahamarma (Center Intersection)',
        detail: `${ev.label} sits right near the Mahamarma diagonal crossing at the Brahmasthana center.`,
        nonStructuralTip:
          'Never alter structural columns or plumbing stacks—keep this center point bright, immaculate, and visually light.',
      });
      continue;
    }

    // Distance to lines y - cy = ±(x - cx)
    const dDiag1 = Math.abs(dy - dx) / Math.SQRT2;
    const dDiag2 = Math.abs(dy + dx) / Math.SQRT2;
    if (distCenter < 0.34 && (dDiag1 < 0.045 || dDiag2 < 0.045)) {
      const which = dDiag1 <= dDiag2 ? 'NW–SE' : 'NE–SW';
      alerts.push({
        markerId: ev.id,
        label: ev.label,
        kind: 'Primary Diagonal (NE–SW / NW–SE)',
        detail: `${ev.label} falls close to the ${which} Marma diagonal inside the inner residential field.`,
        nonStructuralTip:
          'Use calm neutral finishes, clear walkways, and strong ventilation around this point instead of structural shifts.',
      });
    }
  }
  return alerts;
}

// ----------------------------------------------------------------------------
// 3. PLOT SHAPE, CUTS & EXTENSIONS (KSHAYA / VRIDDHI)
// ----------------------------------------------------------------------------

export type PlotShapeId =
  | 'rectangle'
  | 'ne_extension'
  | 'ne_cut'
  | 'se_extension'
  | 'sw_cut'
  | 'sw_extension'
  | 'nw_extension'
  | 'gaumukhi'
  | 'shermukhi';

export interface PlotShapeAnalysis {
  id: PlotShapeId;
  label: string;
  sanskritTerm: string;
  assessment: 'Auspicious' | 'Balanced' | 'Attention Needed';
  effect: string;
  nonStructuralTip: string;
  citation: string;
}

export const PLOT_SHAPE_CATALOG: PlotShapeAnalysis[] = [
  {
    id: 'rectangle',
    label: 'Regular Square / Rectangle',
    sanskritTerm: 'Chaturasra / Ayatasra',
    assessment: 'Auspicious',
    effect: 'Balanced four-corner geometry allows harmonious distribution across all 8/16 directional sectors.',
    nonStructuralTip: 'Aim for length-to-width ratio ≤ 2:1 when designing new plots; maintain balanced lighting inside every corner.',
    citation: 'Brihat Samhita Ch. 53 · Mayamata Ch. 7',
  },
  {
    id: 'ne_extension',
    label: 'Northeast (Ishanya) Extension',
    sanskritTerm: 'Ishanya Vriddhi',
    assessment: 'Auspicious',
    effect: 'Traditionally the most favored corner extension, inviting extra morning light, openness, and calm clarity.',
    nonStructuralTip: 'Keep the extended NE pocket open, bright, clean, and light (plants, seating, or meditation corner).',
    citation: 'Vishwakarma Prakasha · Mayamata',
  },
  {
    id: 'ne_cut',
    label: 'Northeast (Ishanya) Cut',
    sanskritTerm: 'Ishanya Kshaya',
    assessment: 'Attention Needed',
    effect: 'Missing NE zone reduces morning daylight and is traditionally linked with scattered focus or slower clarity.',
    nonStructuralTip: 'Brighten the nearest NE-facing interior wall with clean warm-neutral lighting (4000K), uncluttered surfaces, and a modest framed mirror on a North/East wall if safe (no demolition).',
    citation: 'Mayamata · Modern Practical Vastu',
  },
  {
    id: 'se_extension',
    label: 'Southeast (Agneya) Extension',
    sanskritTerm: 'Agneya Vriddhi',
    assessment: 'Attention Needed',
    effect: 'Extended SE sector amplifies Fire activity—traditionally viewed as energetic but prone to hurry or friction if cluttered.',
    nonStructuralTip: 'Keep the SE pocket tidy, well-ventilated, and balanced with muted earthy/sage accents rather than harsh red lighting.',
    citation: 'Brihat Samhita Ch. 53 · Vishwakarma Prakasha',
  },
  {
    id: 'sw_cut',
    label: 'Southwest (Nairutya) Cut',
    sanskritTerm: 'Nairutya Kshaya',
    assessment: 'Attention Needed',
    effect: 'Missing SW reduces the grounding Earth corner classically associated with steadiness and long-term rest.',
    nonStructuralTip: 'Anchor heavy existing furniture (wardrobe/bookcase) safely along the remaining South/West perimeter wall using warm earthy fabrics.',
    citation: 'Mayamata · Manasara',
  },
  {
    id: 'sw_extension',
    label: 'Southwest (Nairutya) Extension',
    sanskritTerm: 'Nairutya Vriddhi',
    assessment: 'Attention Needed',
    effect: 'Extended SW holds extra thermal mass/heaviness; traditionally advised to keep organized and light in usage.',
    nonStructuralTip: 'Maintain clean flooring, adequate cross-ventilation, and avoid piling discarded items into the extended corner.',
    citation: 'Brihat Samhita Ch. 53',
  },
  {
    id: 'nw_extension',
    label: 'Northwest (Vayavya) Extension',
    sanskritTerm: 'Vayavya Vriddhi',
    assessment: 'Balanced',
    effect: 'Brings dynamic movement, guest activity, and airflow; occasionally feels restless if overly cluttered.',
    nonStructuralTip: 'Use calm neutral textiles and keep the NW corner airy and organized for guests or transit storage.',
    citation: 'Mayamata · Vishwakarma Prakasha',
  },
  {
    id: 'gaumukhi',
    label: 'Gaumukhi (Narrow Front, Wide Rear)',
    sanskritTerm: 'Gaumukha',
    assessment: 'Auspicious',
    effect: 'Classically favored for homes—narrow welcoming entry opening into a spacious, calm living interior.',
    nonStructuralTip: 'Keep the narrower entrance corridor bright and unobstructed for smooth circulation and fire egress.',
    citation: 'Mayamata Ch. 7 · Samarangana Sutradhara',
  },
  {
    id: 'shermukhi',
    label: 'Shermukhi (Wide Front, Narrow Rear)',
    sanskritTerm: 'Simhamukha',
    assessment: 'Balanced',
    effect: 'Traditionally favored for offices, shops, and public spaces; for homes, keep the rear cozy and well-lit.',
    nonStructuralTip: 'Use warm balanced lighting and tidy storage in the narrower rear rooms so the entire residence feels harmonious.',
    citation: 'Mayamata Ch. 7 · Samarangana Sutradhara',
  },
];

// ----------------------------------------------------------------------------
// 4. AYADI SHADVARGA CALCULATOR (Mayamata Ch. 16 · Manasara Ch. 9)
// ----------------------------------------------------------------------------

const NAKSHATRA_NAMES = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

const VARA_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const YONI_NAMES = [
  'Dhwaja (East · Auspicious)',
  'Dhuma (SE · Mixed)',
  'Simha (South · Auspicious)',
  'Shwana (SW · Caution)',
  'Vrishabha (West · Auspicious)',
  'Khara (NW · Caution)',
  'Gaja (North · Auspicious)',
  'Vayasa (NE · Mixed)',
];

export interface AyadiShadvargaResult {
  widthHasta: number;
  lengthHasta: number;
  areaSqHasta: number;
  aya: { value: number; note: string };
  vyaya: { value: number; note: string };
  ayaVsVyaya: 'Favorable (Aya > Vyaya)' | 'Balanced (Aya = Vyaya)' | 'Mindful (Vyaya ≥ Aya)';
  yoni: { value: number; label: string; isFavorable: boolean };
  nakshatra: { index: number; name: string };
  vara: { index: number; name: string; isBenefic: boolean };
  tithi: { value: number; paksha: string };
  ayus: number;
  cautionNote: string;
}

/**
 * Computes classical Ayadi Shadvarga proportions from plot or room dimensions.
 * 1 Hasta ≈ 1.5 feet (0.4572 m).
 */
export function computeAyadiShadvarga(dims: VastuPlotDimensions): AyadiShadvargaResult {
  const widthFt = dims.unit === 'm' ? dims.width * 3.28084 : dims.width;
  const lengthFt = dims.unit === 'm' ? dims.length * 3.28084 : dims.length;

  const widthHasta = Number((widthFt / 1.5).toFixed(2));
  const lengthHasta = Number((lengthFt / 1.5).toFixed(2));
  const area = Math.max(1, Math.round(widthHasta * lengthHasta));

  const ayaVal = ((area * 8) % 12) || 12;
  const vyayaVal = ((area * 9) % 10) || 10;
  const yoniVal = ((area * 3) % 8) || 8;
  const nakIdx = ((area * 8) % 27) || 27;
  const varaIdx = ((area * 9) % 7) || 7;
  const tithiVal = ((area * 9) % 30) || 30;
  const ayusVal = ((area * 27) % 100) || 100;

  const isOddYoni = yoniVal % 2 === 1;
  const varaName = VARA_NAMES[(varaIdx - 1) % 7];
  const isBeneficVara = varaName === 'Monday' || varaName === 'Wednesday' || varaName === 'Thursday' || varaName === 'Friday';

  return {
    widthHasta,
    lengthHasta,
    areaSqHasta: area,
    aya: { value: ayaVal, note: 'Resource inflow index (remainder mod 12)' },
    vyaya: { value: vyayaVal, note: 'Resource outflow index (remainder mod 10)' },
    ayaVsVyaya:
      ayaVal > vyayaVal
        ? 'Favorable (Aya > Vyaya)'
        : ayaVal === vyayaVal
          ? 'Balanced (Aya = Vyaya)'
          : 'Mindful (Vyaya ≥ Aya)',
    yoni: {
      value: yoniVal,
      label: YONI_NAMES[(yoniVal - 1) % 8],
      isFavorable: isOddYoni,
    },
    nakshatra: { index: nakIdx, name: NAKSHATRA_NAMES[(nakIdx - 1) % 27] },
    vara: { index: varaIdx, name: varaName, isBenefic: isBeneficVara },
    tithi: {
      value: tithiVal,
      paksha: tithiVal <= 15 ? `Shukla ${tithiVal}` : `Krishna ${tithiVal - 15}`,
    },
    ayus: ayusVal,
    cautionNote:
      'Ayadi Shadvarga is a traditional temple & new-build proportion reference (Mayamata Ch. 16 / Manasara Ch. 9). Modern authorities caution against modifying existing occupied homes solely for Ayadi remainders—prioritize comfort, ventilation, and safety.',
  };
}

// ----------------------------------------------------------------------------
// 5. BHOOMI PARIKSHA & VEETHI SHOOLA (SITE, SLOPE & SURROUNDINGS)
// ----------------------------------------------------------------------------

export interface SiteAuditInput {
  slopeDir: 'ne_n_e' | 'level' | 'se_nw' | 'sw_s_w';
  veethiShoola: 'none' | 'n_ne_e' | 'nw' | 'se' | 's_sw_w';
  waterNearby: 'ne_n_e' | 'none' | 'sw_s_w';
  tallMassNearby: 'sw_s_w' | 'none' | 'ne_n_e';
}

export interface SiteAuditFinding {
  label: string;
  status: 'Auspicious' | 'Balanced' | 'Attention Needed';
  detail: string;
  tip: string;
}

export function evaluateBhoomiPariksha(input: SiteAuditInput): SiteAuditFinding[] {
  const findings: SiteAuditFinding[] = [];

  if (input.slopeDir === 'ne_n_e') {
    findings.push({ label: 'Plot / Drainage Slope', status: 'Auspicious', detail: 'Gentle downward slope toward N / NE / E matches classical drainage guidance.', tip: 'Keep storm drains clear to prevent pooling near foundations.' });
  } else if (input.slopeDir === 'level') {
    findings.push({ label: 'Plot / Drainage Slope', status: 'Balanced', detail: 'Level plot works cleanly for modern slab drainage and residential access.', tip: 'Verify engineered rainwater slope away from exterior walls.' });
  } else if (input.slopeDir === 'se_nw') {
    findings.push({ label: 'Plot / Drainage Slope', status: 'Balanced', detail: 'Moderate slope toward SE or NW is workable with clean surface grading.', tip: 'Maintain proper guttering and waterproof exterior edges.' });
  } else {
    findings.push({ label: 'Plot / Drainage Slope', status: 'Attention Needed', detail: 'Classical texts prefer SW/S/W higher than NE/N/E for grounding and drainage balance.', tip: 'Do not re-excavate occupied foundations—keep drainage safe and use heavier grounded landscaping along SW/S perimeter where safe.' });
  }

  if (input.veethiShoola === 'none') {
    findings.push({ label: 'Road Hit (Veethi Shoola)', status: 'Auspicious', detail: 'No direct T-junction road aimed at the plot boundary.', tip: 'Standard street lighting and clear driveway visibility apply.' });
  } else if (input.veethiShoola === 'n_ne_e') {
    findings.push({ label: 'Road Hit (Veethi Shoola)', status: 'Auspicious', detail: 'Classical texts treat N, NE (East/North), and East road approaches favorably for visibility.', tip: 'Add gentle perimeter greenery or low hedge for headlight privacy and safety.' });
  } else if (input.veethiShoola === 'nw') {
    findings.push({ label: 'Road Hit (Veethi Shoola)', status: 'Balanced', detail: 'NW road hit increases activity and movement—manage noise and dust thoughtfully.', tip: 'Use acoustic window seals and greenery without blocking driveway sightlines.' });
  } else {
    findings.push({ label: 'Road Hit (Veethi Shoola)', status: 'Attention Needed', detail: `${input.veethiShoola === 'se' ? 'SE' : 'S/SW/W'} road hit brings direct headlight/traffic momentum toward the plot.`, tip: 'Prioritize road-safety barriers/visibility, dense privacy hedge, and calming window blinds rather than wall demolition.' });
  }

  if (input.waterNearby === 'ne_n_e') {
    findings.push({ label: 'Nearby Water / Open Space', status: 'Auspicious', detail: 'Open space or water body to N/NE/E supports natural daylight and cooling breezes.', tip: 'Keep facing windows clean and mosquito-screened.' });
  } else if (input.waterNearby === 'none') {
    findings.push({ label: 'Nearby Water / Open Space', status: 'Balanced', detail: 'No major nearby water body noted.', tip: 'Keep interior NE/N tidy with natural drinking water.' });
  } else {
    findings.push({ label: 'Nearby Water / Open Space', status: 'Attention Needed', detail: 'Major water body directly SW/S/W—traditionally balanced with firm privacy and humidity control.', tip: 'Use moisture-resistant exterior paint, dehumidification, and solid curtains in SW/S rooms.' });
  }

  if (input.tallMassNearby === 'sw_s_w') {
    findings.push({ label: 'Nearby Tall Building / Hill', status: 'Auspicious', detail: 'Tall massing to SW/S/W naturally shields harsh afternoon heat and supports grounding.', tip: 'Enjoy natural afternoon shading while maintaining indoor cross-ventilation.' });
  } else if (input.tallMassNearby === 'none') {
    findings.push({ label: 'Nearby Tall Building / Hill', status: 'Balanced', detail: 'Open surroundings on all sides—great for daylight and airflow.', tip: 'Use adjustable blinds on West/South glass during hot afternoons.' });
  } else {
    findings.push({ label: 'Nearby Tall Building / Hill', status: 'Attention Needed', detail: 'Tall adjacent building to N/NE/E reduces morning sunlight.', tip: 'Compensate inside with clean light-colored walls, mirror placement facing daylight (if comfortable), and 4000K morning lighting.' });
  }

  return findings;
}

// ----------------------------------------------------------------------------
// 6. ORIENTATION MATRIX & PANCHA-TATTVA COLOR / LIGHTING / MATERIAL GUIDE
// ----------------------------------------------------------------------------

export const ORIENTATION_GUIDANCE = [
  { activity: 'Sleeping (Head Direction)', best: 'South or East', secondary: 'West', avoid: 'Directly North (avoid if practical)', note: 'Supports calm rest and cooler thermal alignment; always prioritize room airflow & solid headboard wall.' },
  { activity: 'Work / Study Desk (Facing)', best: 'North or East', secondary: 'Northeast', avoid: 'Back to open doorway', note: 'Encourages clear visual depth, morning light, and steady concentration.' },
  { activity: 'Cooking (Facing)', best: 'East', secondary: 'North', avoid: 'Unventilated corners', note: 'Safe chimney exhaust and flame clearance always override facing preference.' },
  { activity: 'Dining (Facing)', best: 'East or North', secondary: 'West', avoid: 'Cluttered work desk dining', note: 'Promotes relaxed meals and family conversation.' },
  { activity: 'Safe / Cash Locker (Door Opening)', best: 'North or East', secondary: '—', avoid: 'Damp walls or exit path', note: 'Place solid safe against South or West wall clear of windows and plumbing.' },
  { activity: 'Meditation / Prayer (Facing)', best: 'East or North', secondary: 'West', avoid: 'Directly against toilet wall', note: 'Keep incense/lamp on a fireproof stone/metal plate with fresh ventilation.' },
];

export interface ZonePaletteSpec {
  zone: VastuZone8;
  label: string;
  element: string;
  colors: string[];
  kelvin: string;
  materials: string;
}

export const ZONE_COLOR_LIGHTING_GUIDE: ZonePaletteSpec[] = [
  { zone: 'N', label: 'North (Kubera)', element: 'Water', colors: ['Soft Ice Blue', 'Crisp Off-White', 'Muted Sage'], kelvin: '4000K Neutral-Cool', materials: 'Glass, light wood, clean stone' },
  { zone: 'NE', label: 'Northeast (Ishanya)', element: 'Water / Space', colors: ['Pure Cream', 'Pale Blue', 'Warm Ivory'], kelvin: '4000K Daylight', materials: 'Ceramic, brass lamp, cotton, light marble' },
  { zone: 'E', label: 'East (Indra)', element: 'Air', colors: ['Warm White', 'Soft Green', 'Pale Mint'], kelvin: '3500–4000K', materials: 'Natural rattan, bamboo, live plants, teak' },
  { zone: 'SE', label: 'Southeast (Agni)', element: 'Fire', colors: ['Soft Terracotta', 'Peach', 'Warm Ochre'], kelvin: '3000K Warm', materials: 'Copper accents, clay/ceramic tile, matte steel' },
  { zone: 'S', label: 'South (Yama)', element: 'Fire / Earth', colors: ['Warm Beige', 'Dusty Coral', 'Soft Terracotta'], kelvin: '2700–3000K Warm', materials: 'Solid timber, linen, terracotta' },
  { zone: 'SW', label: 'Southwest (Nairutya)', element: 'Earth', colors: ['Warm Taupe', 'Sand', 'Olive Earth'], kelvin: '2700K Warm Cozy', materials: 'Heavy wood, stone, thick cotton/wool rugs' },
  { zone: 'W', label: 'West (Varuna)', element: 'Earth / Space', colors: ['Off-White', 'Slate Cream', 'Muted Grey'], kelvin: '3000–3500K', materials: 'Brushed metal, slate, structured wood' },
  { zone: 'NW', label: 'Northwest (Vayavya)', element: 'Air', colors: ['Light Grey', 'Soft Pearl', 'Pale Dove'], kelvin: '3500K Neutral', materials: 'Breathable linen, light metal, open shelving' },
  { zone: 'CENTER', label: 'Center (Brahmasthana)', element: 'Space (Akasha)', colors: ['Bright Ivory', 'Warm White', 'Soft Sand'], kelvin: '3500–4000K Even', materials: 'Uncluttered open flooring, minimal low rug' },
];
