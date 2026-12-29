import type {
  AscendantInfo,
  PlanetPosition,
  VastuElement,
  VastuElementBalanceRow,
  VastuEntrancePada32,
  VastuEvaluationResult,
  VastuFeatureType,
  VastuFloorPlanPreset,
  VastuMarkerEvaluation,
  VastuMarkerInput,
  VastuPlotDimensions,
  VastuProximityAlert,
  VastuRemedyItem,
  VastuSafetyAuditFlags,
  VastuZone16,
  VastuZone16BalanceRow,
  VastuZone8,
} from '../shared/types.ts';

// ============================================================================
// PHASE 6: VASTU FLOOR-PLAN & SAFETY-FIRST WORKBENCH ENGINE
//
// Strictly deterministic compass geometry + classical Vastu Shastra evaluation
// (Brihat Samhita Ch. 53, Mayamata, Manasara, Vishwakarma Prakasha).
//
// Core Guarantees:
//   1. Hard Safety Override: Fire egress, ventilation, daylight airflow,
//      electrical-water separation, septic-water setback, and structural
//      load-bearing integrity UNCONDITIONALLY override every Vastu rule.
//   2. Separated Scoring: Directional Alignment (8-zone + 16-zone) is scored
//      independently from Life-Safety status so safety flags escalate action
//      priority without distorting directional math.
//   3. Effort & Cost Ranked Remedies: Strictly Non-Structural First
//      (Tier 0 Safety -> Tier 1 Free Habit/Layout -> Tier 2 Low-Cost Balance
//       -> Tier 3 Minor Furniture Shift -> Tier 4 Structural New-Build Ref).
//   4. Zero fear-based language or structural-demolition pressure.
// ============================================================================

export const VASTU_SAFETY_POLICY_STATEMENT =
  'Hard Safety Override Policy: Ventilation, natural daylight, unobstructed fire egress, electrical-water separation, septic-borewell setbacks, and load-bearing structural safety unconditionally override every Vastu Shastra rule. Never demolish columns, beams, shear walls, or block exits/windows for directional alignment.';

export const BRAHMASTHANA_HALF_EXTENT = 0.13;

export interface VastuFeatureSpec {
  type: VastuFeatureType;
  label: string;
  shortAbbr: string;
  color: string;
  auspiciousZones: VastuZone8[];
  acceptableZones: VastuZone8[];
  auspiciousZones16: VastuZone16[];
  acceptableZones16: VastuZone16[];
  elementAffinity: VastuElement;
  citation: string;
  freeRemedy: string;
  lowCostRemedy: string;
  furnitureRemedy: string;
  structuralRef: string;
}

export const VASTU_FEATURES: Record<VastuFeatureType, VastuFeatureSpec> = {
  main_entrance: {
    type: 'main_entrance',
    label: 'Main Entrance (Dwara)',
    shortAbbr: 'ENT',
    color: '#1E3264',
    auspiciousZones: ['N', 'NE', 'E'],
    acceptableZones: ['NW', 'W', 'SE'],
    auspiciousZones16: ['N', 'NNE', 'ENE', 'E'],
    acceptableZones16: ['NNW', 'NE', 'W', 'WSW', 'ESE', 'S'],
    elementAffinity: 'Space (Akasha)',
    citation: 'Brihat Samhita Ch. 53 · Mayamata Ch. 24 (Dwara-Vinyasa)',
    freeRemedy:
      'Keep the entry threshold spotless, warmly illuminated, squeak-free, and completely free of shoe clutter or obstructions.',
    lowCostRemedy:
      'Add a warm entrance light (3000K), a clean natural coir doormat, and a modest brass/wooden nameplate without blocking swing clearance.',
    furnitureRemedy:
      'Shift shoe racks or bulky coat stands to a side alcove so the entry opens smoothly to a full 90° arc.',
    structuralRef:
      'For future new construction only: orient main entry padas toward N3–N5, E3–E4, S3–S4, or W3–W5 while preserving fire-code door width.',
  },
  kitchen: {
    type: 'kitchen',
    label: 'Kitchen / Stove (Agni)',
    shortAbbr: 'KIT',
    color: '#B83A28',
    auspiciousZones: ['SE'],
    acceptableZones: ['NW', 'E', 'S'],
    auspiciousZones16: ['SE', 'SSE'],
    acceptableZones16: ['ESE', 'S', 'NW', 'WNW', 'E'],
    elementAffinity: 'Fire (Agni)',
    citation: 'Brihat Samhita Ch. 53 · Vishwakarma Prakasha (Agneya Pachaka-Shala)',
    freeRemedy:
      'Keep the cooking hob and water sink separated on the counter (never directly touching), maintain spotless exhaust filters, and face East while cooking if layout allows.',
    lowCostRemedy:
      'Place a subtle terracotta/warm-ochre heatproof mat or copper utensil accent near the cooking zone to anchor the Fire element.',
    furnitureRemedy:
      'Relocate portable appliances (kettle, microwave, induction cooktop) toward the Southeast side of the kitchen counter without touching gas lines.',
    structuralRef:
      'For new builds only: position the kitchen in the Southeast (Agneya/SSE) or secondary Northwest with dedicated cross-ventilation and ducted chimney.',
  },
  master_bedroom: {
    type: 'master_bedroom',
    label: 'Master Bedroom',
    shortAbbr: 'MBR',
    color: '#4A3F78',
    auspiciousZones: ['SW'],
    acceptableZones: ['S', 'W', 'NW'],
    auspiciousZones16: ['SW', 'S'],
    acceptableZones16: ['WSW', 'W', 'NW', 'SSE'],
    elementAffinity: 'Earth (Prithvi)',
    citation: 'Mayamata Ch. 22 · Manasara (Nairutya Shayanagriha)',
    freeRemedy:
      'Sleep with your head pointing South or East (never directly North if avoidable), keep clutter out from under the bed, and avoid a mirror directly facing the bed.',
    lowCostRemedy:
      'Use grounding earthy tones (warm taupe, sand, terracotta, or muted olive) in bedding and curtains to support restful Earth stability.',
    furnitureRemedy:
      'Reposition the bed headboard against a solid South or West wall while keeping clear walking space and unblocked bedroom window airflow.',
    structuralRef:
      'For future planning only: assign the Southwest (Nairutya) or South sector to the primary bedroom for natural thermal grounding and stability.',
  },
  guest_bedroom: {
    type: 'guest_bedroom',
    label: 'Guest / Children Bedroom',
    shortAbbr: 'GBR',
    color: '#5B6C8F',
    auspiciousZones: ['NW', 'W', 'E'],
    acceptableZones: ['N', 'S', 'SE'],
    auspiciousZones16: ['NW', 'NNW', 'WSW', 'W', 'E'],
    acceptableZones16: ['N', 'ENE', 'S', 'SSE', 'WNW'],
    elementAffinity: 'Air (Vayu)',
    citation: 'Mayamata · Vishwakarma Prakasha (Vayavya / Paschima Rooms)',
    freeRemedy:
      'Orient the study desk so the occupant faces East or North while studying, and keep sleep orientation South or East.',
    lowCostRemedy:
      'Use light breathable cotton curtains and soft cool-neutral lighting to preserve calm mental focus and ventilation.',
    furnitureRemedy:
      'Move tall bookshelves or desks away from windows so morning daylight and cross-breezes reach the study area unobstructed.',
    structuralRef:
      'For new construction only: locate guest or youth bedrooms in Northwest (Vayavya), West-Southwest (study), or East zones.',
  },
  work_desk: {
    type: 'work_desk',
    label: 'Home Office / Work Desk',
    shortAbbr: 'DSK',
    color: '#345995',
    auspiciousZones: ['N', 'E', 'W'],
    acceptableZones: ['NE', 'NW', 'SW'],
    auspiciousZones16: ['N', 'ENE', 'E', 'WSW', 'W'],
    acceptableZones16: ['NE', 'NNE', 'NW', 'SW', 'SE'],
    elementAffinity: 'Air (Vayu)',
    citation: 'Mayamata · Modern Classical Career & Study Orientation',
    freeRemedy:
      'Sit with a solid wall behind your back and face North or East for clear focus, keeping cables tidy and the desk surface uncluttered.',
    lowCostRemedy:
      'Use balanced 4000K task lighting that prevents screen glare and keep a small green plant or matte wood organizer nearby.',
    furnitureRemedy:
      'Angle the desk so you do not sit with your back directly to an open doorway or block window airflow.',
    structuralRef:
      'For new layouts only: locate dedicated work/study rooms in North (opportunities), West/WSW (knowledge & gains), or East (networking).',
  },
  cash_locker: {
    type: 'cash_locker',
    label: 'Safe / Cash Locker',
    shortAbbr: 'SAF',
    color: '#8C6218',
    auspiciousZones: ['SW', 'N', 'W'],
    acceptableZones: ['S', 'SE'],
    auspiciousZones16: ['W', 'SW', 'N'],
    acceptableZones16: ['WSW', 'S', 'SSE', 'NW'],
    elementAffinity: 'Earth (Prithvi)',
    citation: 'Vishwakarma Prakasha · Brihat Samhita (Kubera / Gains Placement)',
    freeRemedy:
      'Keep the safe clean, locked, well-organized, and free of overdue bills or clutter; if placed against the South/West wall, have the door open facing North or East.',
    lowCostRemedy:
      'Line interior shelves with clean cream or subtle yellow cloth and ensure the corner stays dry and well ventilated.',
    furnitureRemedy:
      'Position a heavy safe against a sturdy South or West wall clear of windows, exit routes, and wet plumbing lines.',
    structuralRef:
      'For new builds only: incorporate a concealed recessed vault inside the South-West or West gains wall (opening North), away from bathrooms.',
  },
  dining_room: {
    type: 'dining_room',
    label: 'Dining Area',
    shortAbbr: 'DIN',
    color: '#7A543E',
    auspiciousZones: ['W', 'E', 'NW'],
    acceptableZones: ['N', 'SE', 'S'],
    auspiciousZones16: ['W', 'ESE', 'E', 'ENE'],
    acceptableZones16: ['NW', 'N', 'SE', 'S', 'WSW'],
    elementAffinity: 'Air (Vayu)',
    citation: 'Mayamata · Vishwakarma Prakasha (Bhojana-Shala)',
    freeRemedy:
      'Keep the dining table clean, clear of paperwork, and face East or North while eating when practical.',
    lowCostRemedy:
      'Use warm neutral pendant lighting (2700–3000K) and natural tableware to create a calm, unhurried dining space.',
    furnitureRemedy:
      'Ensure at least 75–90 cm clearance around chairs so circulation toward the kitchen and living room stays effortless.',
    structuralRef:
      'For new plans only: place the dining hall in the West (nourishment & family cohesion) or East/adjacent to the SE kitchen.',
  },
  water_underground: {
    type: 'water_underground',
    label: 'Underground Water / Sump / Bore',
    shortAbbr: 'H2O↓',
    color: '#1D6A4A',
    auspiciousZones: ['NE', 'N', 'E'],
    acceptableZones: ['NW'],
    auspiciousZones16: ['NE', 'NNE', 'N', 'ENE'],
    acceptableZones16: ['E', 'NNW'],
    elementAffinity: 'Water (Jala)',
    citation: 'Brihat Samhita Ch. 53–54 · Mayamata (Ishanya Jala-Sthana)',
    freeRemedy:
      'Keep water storage covers tightly sealed, sanitary, leak-free, and free of stagnant overflow or moss.',
    lowCostRemedy:
      'Place a clean drinking-water earthen pot (matka) or copper dispenser in the Northeast corner of the living/kitchen area to symbolically balance the Water element.',
    furnitureRemedy:
      'Keep portable water dispensers, indoor fountains, or aquariums in the North or Northeast rather than the Southwest or Southeast.',
    structuralRef:
      'For new site planning only: site borewells, rainwater harvesting pits, and underground sumps in the Northeast/NNE/North, safely clear of septic lines.',
  },
  water_overhead: {
    type: 'water_overhead',
    label: 'Overhead Water Tank',
    shortAbbr: 'H2O↑',
    color: '#2A6F8E',
    auspiciousZones: ['SW', 'W'],
    acceptableZones: ['S', 'NW'],
    auspiciousZones16: ['W', 'SW'],
    acceptableZones16: ['WSW', 'S', 'WNW', 'NW'],
    elementAffinity: 'Earth (Prithvi)',
    citation: 'Vishwakarma Prakasha · Modern Practical Vastu Load Rule',
    freeRemedy:
      'Inspect tank supports and waterproofing regularly; never add extra weight to a roof slab without verifying structural load capacity.',
    lowCostRemedy:
      'Paint exterior overhead tank surfaces in light reflective/earthy heat-resistant coating to reduce water overheating and thermal stress.',
    furnitureRemedy:
      'Keep heavy indoor storage cabinets aligned along South/West walls to balance perceived weight distribution without touching roof plumbing.',
    structuralRef:
      'For new builds/engineer-approved upgrades only: position heavy overhead tanks over structural columns in the Southwest or West—never over unsupported slabs.',
  },
  toilet_bath: {
    type: 'toilet_bath',
    label: 'Toilet / Bathroom / Drain',
    shortAbbr: 'WC',
    color: '#7A5C3E',
    auspiciousZones: ['NW', 'W'],
    acceptableZones: ['S', 'SE', 'E'],
    auspiciousZones16: ['SSW', 'WNW', 'ESE'],
    acceptableZones16: ['NW', 'NNW', 'WSW'],
    elementAffinity: 'Air (Vayu)',
    citation: 'Vishwakarma Prakasha · 16-Zone Disposal/Detox Mapping & Hygienic Vastu',
    freeRemedy:
      'Keep toilet lids closed when unused, repair dripping taps promptly, keep the exhaust fan running during use, and keep the bathroom door closed.',
    lowCostRemedy:
      'Place a small ventilated bowl of natural sea salt (refreshed weekly), warm-white moisture-safe lighting, and neutral matte earth/stone bath mats.',
    furnitureRemedy:
      'Use compact vertical shelving to keep the floor dry and uncluttered so moisture and odors clear rapidly.',
    structuralRef:
      'For new construction only: locate toilets and plumbing shafts in SSW (disposal), WNW (detox), or ESE—well away from NE, NNE, SW, and Brahmasthana.',
  },
  septic_tank: {
    type: 'septic_tank',
    label: 'Septic Tank / Sewerage',
    shortAbbr: 'SEP',
    color: '#6E4C3E',
    auspiciousZones: ['NW', 'W'],
    acceptableZones: ['S'],
    auspiciousZones16: ['WNW', 'NNW', 'SSW'],
    acceptableZones16: ['NW'],
    elementAffinity: 'Air (Vayu)',
    citation: 'Modern Sanitary Engineering Code & 16-Zone Vastu Waste Rule',
    freeRemedy:
      'Inspect seals and vent pipes regularly, prevent leakage or pooling, and schedule periodic desludging to protect groundwater and soil hygiene.',
    lowCostRemedy:
      'Maintain clean paving and unobstructed access hatches around the tank area for safe routine servicing.',
    furnitureRemedy:
      'Never store edible items, water barrels, or play areas directly over septic inspection covers.',
    structuralRef:
      'For new sites only: site septic tanks in WNW, NNW, or SSW strictly downhill and at code-mandated setback distance from every borewell or underground sump.',
  },
  electrical_panel: {
    type: 'electrical_panel',
    label: 'Electrical Panel / Meter',
    shortAbbr: 'ELC',
    color: '#C27803',
    auspiciousZones: ['SE', 'NW'],
    acceptableZones: ['S', 'E', 'W'],
    auspiciousZones16: ['SE', 'SSE'],
    acceptableZones16: ['ESE', 'S', 'WNW', 'NW'],
    elementAffinity: 'Fire (Agni)',
    citation: 'Vishwakarma Prakasha (Agni) & Electrical Life-Safety Code',
    freeRemedy:
      'Label every circuit breaker clearly, keep at least 90 cm clear working space in front of the panel, and never store flammable items or water near it.',
    lowCostRemedy:
      'Schedule a licensed electrician check for loose lugs, earthing, and functional RCD/GFCI protection in wet zones.',
    furnitureRemedy:
      'Keep cabinets, planters, and drying racks strictly away from the meter board and distribution box.',
    structuralRef:
      'For new builds only: mount electrical distribution boards in a dry, ventilated Southeast (Agni) utility recess completely clear of plumbing.',
  },
  pooja_room: {
    type: 'pooja_room',
    label: 'Pooja / Meditation / Study',
    shortAbbr: 'MED',
    color: '#A66315',
    auspiciousZones: ['NE', 'N', 'E'],
    acceptableZones: ['CENTER', 'W'],
    auspiciousZones16: ['NE', 'NNE', 'E'],
    acceptableZones16: ['ENE', 'N', 'CENTER', 'WSW'],
    elementAffinity: 'Space (Akasha)',
    citation: 'Mayamata · Manasara (Ishanya Devagriha)',
    freeRemedy:
      'Keep the prayer/meditation nook quiet, spotless, well-ventilated (especially when lighting lamps/incense), and free of unrelated storage.',
    lowCostRemedy:
      'Use a clean brass or clay lamp on a fireproof stone/metal plate with soft warm lighting and natural wood/cotton mats.',
    furnitureRemedy:
      'Place a compact portable wall shelf or wooden mandir in the Northeast, East, or North wall facing East/West while sitting comfortably.',
    structuralRef:
      'For new builds only: reserve a calm, sunlit Northeast (Ishanya) alcove for quiet contemplation, never sharing a wall directly with a toilet cistern.',
  },
  living_room: {
    type: 'living_room',
    label: 'Living / Dining Hall',
    shortAbbr: 'LIV',
    color: '#3A5A78',
    auspiciousZones: ['N', 'NE', 'E', 'NW'],
    acceptableZones: ['W', 'CENTER', 'SE'],
    auspiciousZones16: ['N', 'ENE', 'E', 'NW', 'NNW'],
    acceptableZones16: ['NE', 'NNE', 'W', 'CENTER', 'ESE'],
    elementAffinity: 'Air (Vayu)',
    citation: 'Mayamata Ch. 22 · Brihat Samhita Ch. 53',
    freeRemedy:
      'Keep the central floor open for clear sightlines and smooth movement; avoid piling boxes or heavy unused furniture in the center.',
    lowCostRemedy:
      'Maximize natural daylight during the day with sheer curtains and add balanced warm-neutral lighting for evening gatherings.',
    furnitureRemedy:
      'Anchor heavier sofas along the South or West walls of the living hall so seating faces North or East toward open space.',
    structuralRef:
      'For future layouts: place shared living and reception spaces in the North, East, ENE, or Northwest zones with cross-ventilation.',
  },
  staircase: {
    type: 'staircase',
    label: 'Staircase / Heavy Storage',
    shortAbbr: 'STR',
    color: '#5A6072',
    auspiciousZones: ['SW', 'S', 'W'],
    acceptableZones: ['NW', 'SE'],
    auspiciousZones16: ['SW', 'S', 'W'],
    acceptableZones16: ['WSW', 'SSE', 'WNW', 'NW'],
    elementAffinity: 'Earth (Prithvi)',
    citation: 'Mayamata · Vishwakarma Prakasha (Heavy Mass in SW/S/W)',
    freeRemedy:
      'Keep stairs brightly lit with sturdy handrails and completely clear of stored boxes or tripping hazards—stair safety always comes first.',
    lowCostRemedy:
      'Add anti-slip tread strips and motion-sensor step lights along risers to ensure safe footing at night.',
    furnitureRemedy:
      'Avoid placing sacred altars or workspaces tucked into cramped, dark under-stair cavities; reserve clean enclosed storage only if well ventilated.',
    structuralRef:
      'For new construction only: position internal staircases along the South, West, or Southwest perimeter rather than cutting through the Brahmasthana.',
  },
  balcony_window: {
    type: 'balcony_window',
    label: 'Primary Ventilation / Balcony',
    shortAbbr: 'AIR',
    color: '#2B7A69',
    auspiciousZones: ['N', 'NE', 'E', 'NW'],
    acceptableZones: ['W', 'SE', 'S', 'SW'],
    auspiciousZones16: ['N', 'NNE', 'NE', 'ENE', 'E', 'NW', 'NNW'],
    acceptableZones16: ['W', 'WSW', 'WNW', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW'],
    elementAffinity: 'Air (Vayu)',
    citation: 'Brihat Samhita Ch. 53 & Building Ventilation Safety Code',
    freeRemedy:
      'Open windows daily for cross-ventilation and daylight—NEVER seal, brick up, or heavily darken a primary window for any directional theory.',
    lowCostRemedy:
      'Use adjustable sheer blinds or breathable screens for afternoon glare/heat in South/West openings while preserving continuous fresh airflow.',
    furnitureRemedy:
      'Keep tall wardrobes and bed headboards clear of window frames so air circulates freely across the room.',
    structuralRef:
      'Maintain building-code minimum window-to-floor daylight and cross-ventilation ratios on all habitable rooms.',
  },
  fire_exit: {
    type: 'fire_exit',
    label: 'Fire Egress / Secondary Exit',
    shortAbbr: 'EXT',
    color: '#A82C2C',
    auspiciousZones: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
    acceptableZones: ['CENTER'],
    auspiciousZones16: [
      'N',
      'NNE',
      'NE',
      'ENE',
      'E',
      'ESE',
      'SE',
      'SSE',
      'S',
      'SSW',
      'SW',
      'WSW',
      'W',
      'WNW',
      'NW',
      'NNW',
    ],
    acceptableZones16: ['CENTER'],
    elementAffinity: 'Space (Akasha)',
    citation: 'Life-Safety Fire Code (Unconditional Override over Vastu)',
    freeRemedy:
      'Keep all exit doors, corridors, and balcony escapes 100% unobstructed, easily openable from inside without a key, and clearly lit at all times.',
    lowCostRemedy:
      'Install a battery-backed emergency light near the exit route and a working smoke/CO detector in adjacent hallways.',
    furnitureRemedy:
      'Remove any cabinet, planter, shoe bench, or partition narrowing the egress corridor below clear code width.',
    structuralRef:
      'Life-safety rule: NEVER close, narrow, or lock a fire exit regardless of compass sector.',
  },
};

export const VASTU_ZONE_META: Record<
  VastuZone8,
  { name: string; sanskrit: string; deity: string; element: VastuElement }
> = {
  N: { name: 'North', sanskrit: 'Uttara', deity: 'Kubera (Prosperity & Flow)', element: 'Water (Jala)' },
  NE: { name: 'Northeast', sanskrit: 'Ishanya', deity: 'Ishana (Clarity & Water)', element: 'Water (Jala)' },
  E: { name: 'East', sanskrit: 'Purva', deity: 'Indra / Surya (Vitality & Dawn)', element: 'Air (Vayu)' },
  SE: { name: 'Southeast', sanskrit: 'Agneya', deity: 'Agni (Fire & Digestion)', element: 'Fire (Agni)' },
  S: { name: 'South', sanskrit: 'Dakshina', deity: 'Yama (Discipline & Rest)', element: 'Fire (Agni)' },
  SW: { name: 'Southwest', sanskrit: 'Nairutya', deity: 'Nairuti (Stability & Earth)', element: 'Earth (Prithvi)' },
  W: { name: 'West', sanskrit: 'Paschima', deity: 'Varuna (Gains & Fulfillment)', element: 'Earth (Prithvi)' },
  NW: { name: 'Northwest', sanskrit: 'Vayavya', deity: 'Vayu (Movement & Support)', element: 'Air (Vayu)' },
  CENTER: {
    name: 'Center (Brahmasthana)',
    sanskrit: 'Brahmasthana',
    deity: 'Brahma (Open Space & Equilibrium)',
    element: 'Space (Akasha)',
  },
};

export const VASTU_ZONE16_META: Record<
  Exclude<VastuZone16, 'CENTER'>,
  { name: string; attribute: string; element: VastuElement; idealFor: string }
> = {
  N: { name: 'North (N)', attribute: 'Money & Opportunities', element: 'Water (Jala)', idealFor: 'Entry, living, work desk, drinking water' },
  NNE: { name: 'North-Northeast (NNE)', attribute: 'Health & Immunity', element: 'Water (Jala)', idealFor: 'Wellness corner, water, meditation, light storage' },
  NE: { name: 'Northeast (NE)', attribute: 'Clarity & Wisdom', element: 'Water (Jala)', idealFor: 'Pooja, meditation, borewell/sump, open daylight' },
  ENE: { name: 'East-Northeast (ENE)', attribute: 'Recreation & Joy', element: 'Air (Vayu)', idealFor: 'Living, family sit-out, creative desk, balcony' },
  E: { name: 'East (E)', attribute: 'Social Connections', element: 'Air (Vayu)', idealFor: 'Entry, living, dining, morning light, study' },
  ESE: { name: 'East-Southeast (ESE)', attribute: 'Churning & Analysis', element: 'Air (Vayu)', idealFor: 'Toilet/drain, utility wash, laundry, mixer corner' },
  SE: { name: 'Southeast (SE)', attribute: 'Fire & Cash Flow', element: 'Fire (Agni)', idealFor: 'Kitchen stove, electrical panel, inverter' },
  SSE: { name: 'South-Southeast (SSE)', attribute: 'Strength & Confidence', element: 'Fire (Agni)', idealFor: 'Kitchen, bedroom, active workspace' },
  S: { name: 'South (S)', attribute: 'Rest & Recognition', element: 'Fire (Agni)', idealFor: 'Master bedroom, staircase, heavy furniture' },
  SSW: { name: 'South-Southwest (SSW)', attribute: 'Disposal & Release', element: 'Earth (Prithvi)', idealFor: 'Toilet, septic tank, dustbin, utility drain' },
  SW: { name: 'Southwest (SW)', attribute: 'Stability & Skills', element: 'Earth (Prithvi)', idealFor: 'Master bedroom, heavy storage, overhead tank, safe' },
  WSW: { name: 'West-Southwest (WSW)', attribute: 'Education & Savings', element: 'Earth (Prithvi)', idealFor: 'Study desk, books, youth room, savings locker' },
  W: { name: 'West (W)', attribute: 'Gains & Profits', element: 'Earth (Prithvi)', idealFor: 'Dining, safe/locker, bedroom, overhead tank' },
  WNW: { name: 'West-Northwest (WNW)', attribute: 'Detox & Letting Go', element: 'Air (Vayu)', idealFor: 'Toilet, bathroom, septic tank, laundry' },
  NW: { name: 'Northwest (NW)', attribute: 'Support & Movement', element: 'Air (Vayu)', idealFor: 'Guest room, finished goods, secondary kitchen' },
  NNW: { name: 'North-Northwest (NNW)', attribute: 'Attraction & Renewal', element: 'Water (Jala)', idealFor: 'Guest room, living edge, septic (code-safe)' },
};

export const ZONES_16_ORDERED: Array<Exclude<VastuZone16, 'CENTER'>> = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
];

const ZONES_8_ORDERED: VastuZone8[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// ============================================================================
// 32-PADA CLASSICAL ENTRANCE (DWARA) TABLE
// Brihat Samhita Ch. 53 · Mayamata Ch. 24 · Vishwakarma Prakasha
// ============================================================================

export const VASTU_ENTRANCE_PADAS_32: Record<'N' | 'E' | 'S' | 'W', VastuEntrancePada32[]> = {
  N: [
    { code: 'N1', wall: 'N', index: 1, deity: 'Roga', quality: 'Caution', effect: 'Corner NW-North pada traditionally associated with fatigue or minor disputes.', nonStructuralTip: 'Keep the entryway brightly lit, clean, and well-ventilated; avoid dark clutter behind the door.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'N2', wall: 'N', index: 2, deity: 'Ahir (Naga)', quality: 'Mixed', effect: 'Mixed social visibility; heightened caution around gossip or boundary setting.', nonStructuralTip: 'Use a clean matte welcome mat and warm neutral light to keep the threshold calm and clear.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'N3', wall: 'N', index: 3, deity: 'Mukhya', quality: 'Auspicious', effect: 'Primary auspicious North door supporting steady prosperity and clear focus.', nonStructuralTip: 'Preserve unobstructed opening swing and clean brass/wooden nameplate.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'N4', wall: 'N', index: 4, deity: 'Bhallata', quality: 'Auspicious', effect: 'Classically celebrated Kubera-side entrance linked with abundance and opportunity.', nonStructuralTip: 'Maintain spotless flooring and gentle evening lighting at the threshold.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'N5', wall: 'N', index: 5, deity: 'Soma', quality: 'Auspicious', effect: 'Harmonious lunar North pada supporting peace, wealth accumulation, and goodwill.', nonStructuralTip: 'Keep indoor shoes neatly tucked to the side rather than blocking the central path.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'N6', wall: 'N', index: 6, deity: 'Bhujanga', quality: 'Mixed', effect: 'Tradition notes fluctuating routines or reliance on external support.', nonStructuralTip: 'Ensure hinges are oiled and the threshold stays dry, clean, and clutter-free.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'N7', wall: 'N', index: 7, deity: 'Aditi', quality: 'Mixed', effect: 'Generous, independent energy; best balanced with thoughtful domestic planning.', nonStructuralTip: 'Pair soft daylight with neat storage so energy feels welcoming yet grounded.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'N8', wall: 'N', index: 8, deity: 'Diti', quality: 'Caution', effect: 'NE-edge pada traditionally considered sensitive for financial steadiness.', nonStructuralTip: 'Avoid heavy cabinets inside the NE corner; prioritize calm lighting and clear airflow.', citation: 'Brihat Samhita Ch. 53' },
  ],
  E: [
    { code: 'E1', wall: 'E', index: 1, deity: 'Shikhi', quality: 'Caution', effect: 'Extreme NE corner East pada traditionally viewed as unstable for a main door.', nonStructuralTip: 'Keep the doorway uncluttered, bright, and free of overhanging heavy storage.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'E2', wall: 'E', index: 2, deity: 'Parjanya', quality: 'Mixed', effect: 'Generous hospitality and expenses; balance openness with calm routines.', nonStructuralTip: 'Use a clean natural coir mat and warm-white porch lighting.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'E3', wall: 'E', index: 3, deity: 'Jayanta', quality: 'Auspicious', effect: 'Victory and momentum pada—classic auspicious East entrance for growth.', nonStructuralTip: 'Keep morning daylight flowing cleanly past the entry into the foyer.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'E4', wall: 'E', index: 4, deity: 'Indra', quality: 'Auspicious', effect: 'Leadership, vitality, and constructive social connections.', nonStructuralTip: 'Maintain a crisp, level threshold and keep egress width fully unobstructed.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'E5', wall: 'E', index: 5, deity: 'Surya', quality: 'Mixed', effect: 'Strong drive and assertiveness—can feel intense if lighting/glare is harsh.', nonStructuralTip: 'Use breathable glare-softening shades if direct afternoon/morning sun overheats the foyer.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'E6', wall: 'E', index: 6, deity: 'Satya', quality: 'Mixed', effect: 'Direct honesty; tradition notes occasional friction around inflexible commitments.', nonStructuralTip: 'Soften the entry with calm wood textures and clear welcoming signage.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'E7', wall: 'E', index: 7, deity: 'Bhrisha', quality: 'Caution', effect: 'Over-active or restless SE-East transition; focus on keeping routines calm.', nonStructuralTip: 'Avoid cluttered footwear piles; maintain a tidy, cool-toned entry mat.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'E8', wall: 'E', index: 8, deity: 'Antariksha', quality: 'Caution', effect: 'Corner SE-East pada linked with unexpected expenses or rushed decisions.', nonStructuralTip: 'Keep threshold hardware secure and well-lit without modifying structural walls.', citation: 'Brihat Samhita Ch. 53' },
  ],
  S: [
    { code: 'S1', wall: 'S', index: 1, deity: 'Anila (Vayu)', quality: 'Caution', effect: 'SE-South corner pada traditionally associated with restless household pace.', nonStructuralTip: 'Ensure smooth door closing, good ventilation, and clutter-free flooring.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'S2', wall: 'S', index: 2, deity: 'Pusha', quality: 'Mixed', effect: 'Practical, service-oriented entry; may require firmer boundaries at work.', nonStructuralTip: 'Use warm earthy accents and tidy lighting to keep the entry grounded.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'S3', wall: 'S', index: 3, deity: 'Vitatha', quality: 'Auspicious', effect: 'Favorable South entry linked with resourcefulness, steady progress, and growth.', nonStructuralTip: 'Keep the doorway bright and free of heavy boxes or tripping hazards.', citation: 'Mayamata Ch. 24 · Vishwakarma Prakasha' },
    { code: 'S4', wall: 'S', index: 4, deity: 'Grihakshata', quality: 'Auspicious', effect: 'Prime auspicious South door supporting recognition, stability, and protection.', nonStructuralTip: 'Maintain warm 3000K lighting and a clean, well-aligned nameplate.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'S5', wall: 'S', index: 5, deity: 'Yama', quality: 'Caution', effect: 'Tradition associates this mid-South pada with heavy duty or slow momentum.', nonStructuralTip: 'Keep the foyer airy and brightly lit—never seal adjacent windows.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'S6', wall: 'S', index: 6, deity: 'Gandharva', quality: 'Mixed', effect: 'Expressive energy; balance social spending with consistent savings habits.', nonStructuralTip: 'Use calm matte earth/terracotta tones in mats and foyer accents.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'S7', wall: 'S', index: 7, deity: 'Bhringaraja', quality: 'Caution', effect: 'SW-edge South pada traditionally advised to be managed gently for restfulness.', nonStructuralTip: 'Keep the threshold secure, well-illuminated, and free of stagnant water/dampness.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'S8', wall: 'S', index: 8, deity: 'Mriga', quality: 'Caution', effect: 'SW corner South pada linked with high effort for modest return in classical texts.', nonStructuralTip: 'Do not break walls—anchor with neat grounding finishes, reliable locks, and clear lighting.', citation: 'Brihat Samhita Ch. 53' },
  ],
  W: [
    { code: 'W1', wall: 'W', index: 1, deity: 'Pitri', quality: 'Caution', effect: 'SW corner West pada traditionally seen as overly heavy for a main entry.', nonStructuralTip: 'Maintain dry, clean flooring, bright warm light, and full door clearance.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'W2', wall: 'W', index: 2, deity: 'Dauvarika', quality: 'Mixed', effect: 'Cautious, guarded tone; works well when paired with warm hospitality cues.', nonStructuralTip: 'Keep the entry cheerful, glare-shielded, and uncluttered.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'W3', wall: 'W', index: 3, deity: 'Sugriva', quality: 'Auspicious', effect: 'Supportive West entrance classically linked with learning, networks, and gains.', nonStructuralTip: 'Keep afternoon heat balanced with breathable shades rather than blocking air.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'W4', wall: 'W', index: 4, deity: 'Pushpadanta', quality: 'Auspicious', effect: 'Prime auspicious West door symbolizing fulfillment, prosperity, and steady growth.', nonStructuralTip: 'Preserve smooth hardware, clear nameplate visibility, and warm evening illumination.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'W5', wall: 'W', index: 5, deity: 'Varuna', quality: 'Auspicious', effect: 'Calm, disciplined West pada supporting achievement and balanced wealth.', nonStructuralTip: 'Keep entryway free of shoe piles and damp umbrellas.', citation: 'Mayamata Ch. 24 · Brihat Samhita' },
    { code: 'W6', wall: 'W', index: 6, deity: 'Asura', quality: 'Mixed', effect: 'Strong ambition; avoid over-stressing through clear domestic routines.', nonStructuralTip: 'Use light neutral paint and tidy vertical storage beside the foyer.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'W7', wall: 'W', index: 7, deity: 'Shosha', quality: 'Caution', effect: 'NW-West pada traditionally linked with energy drain if kept damp or dark.', nonStructuralTip: 'Ensure strong ventilation and dry clean surfaces near the threshold.', citation: 'Brihat Samhita Ch. 53' },
    { code: 'W8', wall: 'W', index: 8, deity: 'Papayakshma', quality: 'Caution', effect: 'NW corner West pada linked with restlessness in classical texts.', nonStructuralTip: 'Keep the doorway bright, quiet, and well-sealed against drafts and dust.', citation: 'Brihat Samhita Ch. 53' },
  ],
};

export const SAFETY_HAZARD_SPECS: Array<{
  key: keyof VastuSafetyAuditFlags;
  title: string;
  shortLabel: string;
  overrideRule: string;
  action: string;
}> = [
  {
    key: 'blockedFireEgress',
    title: 'Fire Egress / Exit Path Obstruction',
    shortLabel: 'Exit or escape corridor partially obstructed / locked',
    overrideRule:
      'Fire egress unconditionally overrides every Vastu entrance or clutter rule. Never seal, narrow, or padlock an exit door or escape balcony.',
    action:
      'Immediately clear all furniture, locks, grilles, or partitions obstructing the primary or secondary exit path so occupants can exit in seconds.',
  },
  {
    key: 'poorKitchenVentilation',
    title: 'Kitchen Exhaust & Gas Ventilation Risk',
    shortLabel: 'Kitchen stove lacks exhaust hood or cross-ventilation',
    overrideRule:
      'Safe gas ventilation and flame clearance unconditionally override Southeast stove-facing preferences. Never block a kitchen window or remove an exhaust hood.',
    action:
      'Maintain a working chimney/exhaust fan, keep flammable curtains at least 60 cm from open burners, and ensure fresh make-up air while cooking.',
  },
  {
    key: 'loadBearingWallConflict',
    title: 'Structural Load-Bearing Wall / Column Conflict',
    shortLabel: 'Considering cutting or moving a structural wall / beam',
    overrideRule:
      'Structural safety unconditionally prohibits cutting, notching, or demolishing load-bearing walls, columns, or beams for Vastu alignment.',
    action:
      'Cancel any structural demolition idea immediately; use only non-structural lighting, color, and layout adjustments (Tiers 1–3) unless a licensed structural engineer approves.',
  },
  {
    key: 'blockedDaylightAirflow',
    title: 'Blocked Natural Daylight or Cross-Ventilation',
    shortLabel: 'Considering sealing a South/West window for Vastu',
    overrideRule:
      'Indoor air quality, humidity control, and natural daylight override directional window rules. Never brick up or permanently seal a room’s ventilation.',
    action:
      'Keep existing windows functional and operable; use breathable light-filtering shades or solar films for glare/heat control instead of closing airflow.',
  },
  {
    key: 'electricalWaterHazard',
    title: 'Water Source Near Live Electrical Panel',
    shortLabel: 'Water dispenser / sink / sump adjacent to electrical panel',
    overrideRule:
      'Electrical insulation and shock-prevention codes unconditionally override Northeast/North water placement rules.',
    action:
      'Keep water containers, indoor fountains, and plumbing fittings strictly clear of breaker boxes, outlets, and appliances, using GFCI protection near wet areas.',
  },
];

// ============================================================================
// BUILT-IN ARCHITECTURAL FLOOR PLAN PRESETS
// ============================================================================

export const VASTU_PRESETS: VastuFloorPlanPreset[] = [
  {
    id: 'urban-2bhk-north',
    name: '2BHK Urban Apartment (North-Facing)',
    subtitle: 'Standard residential flat · North Up (0°) · Balanced with realistic NW kitchen & SW master suite',
    northAngleDeg: 0,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 'm1', type: 'main_entrance', label: 'Main Door', x: 0.52, y: 0.1 },
      { id: 'm2', type: 'pooja_room', label: 'Meditation Niche', x: 0.82, y: 0.16 },
      { id: 'm3', type: 'living_room', label: 'Living Hall', x: 0.65, y: 0.34 },
      { id: 'm4', type: 'kitchen', label: 'Kitchen Hob', x: 0.82, y: 0.78 },
      { id: 'm5', type: 'master_bedroom', label: 'Master Bedroom', x: 0.2, y: 0.8 },
      { id: 'm6', type: 'guest_bedroom', label: 'Study / Bedroom 2', x: 0.2, y: 0.24 },
      { id: 'm7', type: 'toilet_bath', label: 'Common Bath', x: 0.15, y: 0.52 },
      { id: 'm8', type: 'balcony_window', label: 'East Balcony', x: 0.9, y: 0.45 },
      { id: 'm9', type: 'water_underground', label: 'Drinking Water', x: 0.78, y: 0.24 },
    ],
    safetyFlags: {
      blockedFireEgress: false,
      poorKitchenVentilation: false,
      loadBearingWallConflict: false,
      blockedDaylightAirflow: false,
      electricalWaterHazard: false,
    },
  },
  {
    id: 'corner-flat-rotated',
    name: 'Rotated Corner Plot (30° Off-Axis)',
    subtitle: 'Demonstrates compass calibration (North at 330°) and non-structural NE toilet harmonizing',
    northAngleDeg: 330,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 'r1', type: 'main_entrance', label: 'East-Side Entry', x: 0.86, y: 0.32 },
      { id: 'r2', type: 'kitchen', label: 'Kitchen Stove', x: 0.66, y: 0.84 },
      { id: 'r3', type: 'master_bedroom', label: 'Master Suite', x: 0.22, y: 0.72 },
      { id: 'r4', type: 'toilet_bath', label: 'Attached Bath', x: 0.62, y: 0.14 },
      { id: 'r5', type: 'living_room', label: 'Central Lounge', x: 0.48, y: 0.48 },
      { id: 'r6', type: 'water_overhead', label: 'Roof Tank', x: 0.18, y: 0.54 },
      { id: 'r7', type: 'balcony_window', label: 'North Window', x: 0.34, y: 0.14 },
    ],
    safetyFlags: {
      blockedFireEgress: false,
      poorKitchenVentilation: false,
      loadBearingWallConflict: false,
      blockedDaylightAirflow: false,
      electricalWaterHazard: false,
    },
  },
  {
    id: 'safety-override-demo',
    name: 'Safety Override Case Study (Ventilation & Egress)',
    subtitle: 'Shows how fire egress, kitchen ventilation, and structural integrity unconditionally override Vastu',
    northAngleDeg: 0,
    center: { x: 0.5, y: 0.5 },
    markers: [
      { id: 's1', type: 'main_entrance', label: 'South-West Entry', x: 0.22, y: 0.88 },
      { id: 's2', type: 'kitchen', label: 'Enclosed Kitchen', x: 0.82, y: 0.82 },
      { id: 's3', type: 'fire_exit', label: 'Rear Fire Exit', x: 0.88, y: 0.16 },
      { id: 's4', type: 'master_bedroom', label: 'Master Bedroom', x: 0.2, y: 0.24 },
      { id: 's5', type: 'toilet_bath', label: 'Center Bath', x: 0.5, y: 0.52 },
      { id: 's6', type: 'balcony_window', label: 'South Window', x: 0.52, y: 0.9 },
    ],
    safetyFlags: {
      blockedFireEgress: true,
      poorKitchenVentilation: true,
      loadBearingWallConflict: true,
      blockedDaylightAirflow: false,
      electricalWaterHazard: false,
    },
  },
];

// ============================================================================
// COMPASS & DIRECTIONAL ZONE MATH
// ============================================================================

export function normalizeCompassDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return ((deg % 360) + 360) % 360;
}

export function describeNorthHeading(northAngleDeg: number): string {
  const n = normalizeCompassDeg(northAngleDeg);
  if (n === 0) return 'True North is straight UP on the plan (0°)';
  if (n === 90) return 'True North points RIGHT on the plan (90°)';
  if (n === 180) return 'True North points DOWN on the plan (180°)';
  if (n === 270) return 'True North points LEFT on the plan (270°)';
  return `True North rotated ${Math.round(n)}° clockwise from top of plan`;
}

function sanitizePlotDimensions(dims?: Partial<VastuPlotDimensions>): VastuPlotDimensions {
  const width = dims?.width && Number.isFinite(dims.width) && dims.width > 0 ? dims.width : 40;
  const length = dims?.length && Number.isFinite(dims.length) && dims.length > 0 ? dims.length : 40;
  const unit: 'ft' | 'm' = dims?.unit === 'm' ? 'm' : 'ft';
  return { width: Math.min(500, Math.max(5, width)), length: Math.min(500, Math.max(5, length)), unit };
}

/**
 * Given normalized floor-plan coordinates (x, y) in [0..1], Brahmasthana center (cx, cy),
 * calibrated True North screen angle `northAngleDeg` (0 = straight UP, clockwise),
 * and optional physical plot dimensions (width × length for true rectangular bearings),
 * returns exact compass bearing [0..359], 8-zone sector, and 16-zone sub-sector.
 */
export function resolveVastuDirection(
  x: number,
  y: number,
  center: { x: number; y: number },
  northAngleDeg: number,
  plotDimensions?: Partial<VastuPlotDimensions>,
): { bearingDeg: number | null; zone8: VastuZone8; zone16: VastuZone16 } {
  const nx = x - center.x;
  const ny = y - center.y;

  // Proportional central Brahmasthana rectangle (scales naturally with rectangular plots)
  if (Math.abs(nx) < BRAHMASTHANA_HALF_EXTENT && Math.abs(ny) < BRAHMASTHANA_HALF_EXTENT) {
    return { bearingDeg: null, zone8: 'CENTER', zone16: 'CENTER' };
  }

  const dims = plotDimensions ? sanitizePlotDimensions(plotDimensions) : { width: 1, length: 1 };
  const dx = nx * dims.width;
  const dy = ny * dims.length;

  // Screen angle clockwise from straight UP (0, -1)
  const rawScreenAngleDeg = normalizeCompassDeg((Math.atan2(dx, -dy) * 180) / Math.PI);
  const bearingDeg = Number(normalizeCompassDeg(rawScreenAngleDeg - northAngleDeg).toFixed(1));

  const idx8 = Math.floor(((bearingDeg + 22.5) % 360) / 45) % 8;
  const idx16 = Math.floor(((bearingDeg + 11.25) % 360) / 22.5) % 16;

  return {
    bearingDeg,
    zone8: ZONES_8_ORDERED[idx8],
    zone16: ZONES_16_ORDERED[idx16],
  };
}

/**
 * Maps a main entrance bearing (degrees clockwise from calibrated True North)
 * to the classical 32-pada Dwara grid (N1–N8, E1–E8, S1–S8, W1–W8).
 */
export function resolveEntrancePada32(
  bearingDeg: number | null,
): VastuEntrancePada32 | null {
  if (bearingDeg === null) return null;
  const b = normalizeCompassDeg(bearingDeg);

  let wall: 'N' | 'E' | 'S' | 'W';
  let offsetDeg: number; // -45..+45 clockwise from wall midpoint

  if (b >= 315 || b < 45) {
    wall = 'N';
    offsetDeg = b >= 315 ? b - 360 : b;
  } else if (b < 135) {
    wall = 'E';
    offsetDeg = b - 90;
  } else if (b < 225) {
    wall = 'S';
    offsetDeg = b - 180;
  } else {
    wall = 'W';
    offsetDeg = b - 270;
  }

  // Project angle onto the straight perimeter wall using tan(offsetDeg) in [-1, +1]
  const clampedOffsetRad = (Math.max(-44.99, Math.min(44.99, offsetDeg)) * Math.PI) / 180;
  const t = (Math.tan(clampedOffsetRad) + 1) / 2; // 0..1 across wall
  const idx = Math.max(0, Math.min(7, Math.floor(t * 8)));

  return VASTU_ENTRANCE_PADAS_32[wall][idx];
}

// ============================================================================
// PERSONAL CHART ELEMENT AFFINITY (OPTIONAL NATAL CONTEXT)
// ============================================================================

function computePersonalChartHarmony(
  ascendant?: AscendantInfo,
  planets?: PlanetPosition[],
): VastuEvaluationResult['personalChartHarmony'] {
  if (!ascendant) return null;
  const moon = planets?.find((p) => p.id === 'Moon');
  const mod = ascendant.signIndex % 4;
  if (mod === 0) {
    return {
      lagnaSign: ascendant.signName,
      moonSign: moon?.signName ?? '—',
      primaryElement: 'Fire (Agni)',
      favorableFacingZones: 'East & Northeast (bright morning daylight)',
      note: `${ascendant.signName} Lagna belongs to the Agni (Fire) Tattva—clear East/Northeast light and an uncluttered Southeast kitchen complement vitality. Always subordinate to building safety.`,
    };
  }
  if (mod === 1) {
    return {
      lagnaSign: ascendant.signName,
      moonSign: moon?.signName ?? '—',
      primaryElement: 'Earth (Prithvi)',
      favorableFacingZones: 'South, Southwest & North (grounded stability)',
      note: `${ascendant.signName} Lagna belongs to the Prithvi (Earth) Tattva—a restful Southwest sleeping zone and organized North entry support steadiness. Always subordinate to building safety.`,
    };
  }
  if (mod === 2) {
    return {
      lagnaSign: ascendant.signName,
      moonSign: moon?.signName ?? '—',
      primaryElement: 'Air (Vayu)',
      favorableFacingZones: 'West, Northwest & North (open cross-ventilation)',
      note: `${ascendant.signName} Lagna belongs to the Vayu (Air) Tattva—unobstructed cross-ventilation and airy North/West living zones suit mental clarity. Always subordinate to building safety.`,
    };
  }
  return {
    lagnaSign: ascendant.signName,
    moonSign: moon?.signName ?? '—',
    primaryElement: 'Water (Jala)',
    favorableFacingZones: 'North, Northeast & East (serene clarity)',
    note: `${ascendant.signName} Lagna belongs to the Jala (Water) Tattva—clean, calm North/Northeast spaces and clutter-free study corners foster emotional balance. Always subordinate to building safety.`,
  };
}

// ============================================================================
// MAIN DETERMINISTIC VASTU & SAFETY-FIRST EVALUATION ENGINE
// ============================================================================

export function evaluateVastuFloorPlan(params: {
  northAngleDeg: number;
  center: { x: number; y: number };
  markers: VastuMarkerInput[];
  safetyFlags: VastuSafetyAuditFlags;
  plotDimensions?: Partial<VastuPlotDimensions>;
  ascendant?: AscendantInfo;
  planets?: PlanetPosition[];
}): VastuEvaluationResult {
  const northAngleDeg = normalizeCompassDeg(params.northAngleDeg);
  const center = {
    x: Math.max(0.15, Math.min(0.85, params.center.x)),
    y: Math.max(0.15, Math.min(0.85, params.center.y)),
  };
  const plotDimensions = sanitizePlotDimensions(params.plotDimensions);
  const { markers, safetyFlags, ascendant, planets } = params;

  // 1. Collect Active Hard Safety Hazards
  const activeSafetyHazards = SAFETY_HAZARD_SPECS.filter((h) => safetyFlags[h.key]).map((h) => ({
    key: h.key,
    title: h.title,
    overrideRule: h.overrideRule,
  }));

  // 2. Detect Geometric Hygiene / Safety Proximity Alerts
  const proximityAlerts: VastuProximityAlert[] = [];
  const waterMarkers = markers.filter(
    (m) => m.type === 'water_underground' || m.type === 'water_overhead',
  );
  const underWaterMarkers = markers.filter((m) => m.type === 'water_underground');
  const electricalMarkers = markers.filter((m) => m.type === 'electrical_panel');
  const septicMarkers = markers.filter((m) => m.type === 'septic_tank');

  for (const el of electricalMarkers) {
    for (const w of waterMarkers) {
      const distNorm = Math.hypot(el.x - w.x, el.y - w.y);
      if (distNorm < 0.16) {
        proximityAlerts.push({
          id: `prox-elec-water-${el.id}-${w.id}`,
          kind: 'electrical_water',
          title: 'Electrical–Water Proximity Alert',
          detail: `${el.label} sits very close to ${w.label} on the plan. Ensure physical moisture separation and RCD/GFCI protection regardless of compass sector.`,
          markerIds: [el.id, w.id],
          action: 'Relocate portable water dispensers/fountains clear of breaker boards and inspect waterproofing.',
        });
      }
    }
  }

  for (const sep of septicMarkers) {
    for (const w of underWaterMarkers) {
      const distNorm = Math.hypot(sep.x - w.x, sep.y - w.y);
      if (distNorm < 0.28) {
        proximityAlerts.push({
          id: `prox-septic-water-${sep.id}-${w.id}`,
          kind: 'septic_water',
          title: 'Septic–Sump Hygiene Setback Alert',
          detail: `${sep.label} appears close to ${w.label}. Sanitary engineering codes require strict separation between sewerage and drinking-water storage/borewells.`,
          markerIds: [sep.id, w.id],
          action: 'Verify actual site setback against local building code and inspect tank liners/seals immediately.',
        });
      }
    }
  }

  const safetyOverrideActive = activeSafetyHazards.length > 0 || proximityAlerts.length > 0;
  const proximityFlaggedIds = new Set(proximityAlerts.flatMap((a) => a.markerIds));

  // 3. Evaluate Every Placed Floor-Plan Marker (16-Zone + 8-Zone + 32-Pada Dwara)
  const entrancePadas: Array<{ markerId: string; label: string; pada: VastuEntrancePada32 }> = [];

  const markerEvaluations: VastuMarkerEvaluation[] = markers.map((m) => {
    const spec = VASTU_FEATURES[m.type];
    const dir = resolveVastuDirection(m.x, m.y, center, northAngleDeg, plotDimensions);
    const zMeta = VASTU_ZONE_META[dir.zone8];
    const z16Meta = dir.zone16 !== 'CENTER' ? VASTU_ZONE16_META[dir.zone16] : null;
    const entrancePada32 = m.type === 'main_entrance' ? resolveEntrancePada32(dir.bearingDeg) : null;

    if (entrancePada32) {
      entrancePadas.push({ markerId: m.id, label: m.label, pada: entrancePada32 });
    }

    // Pure directional evaluation (never distorted by safety checkboxes!)
    let directionalVerdict: VastuMarkerEvaluation['directionalVerdict'];
    let directionalScore: number;
    let rationale: string;

    const is16Auspicious = spec.auspiciousZones16.includes(dir.zone16);
    const is16Acceptable = spec.acceptableZones16.includes(dir.zone16);
    const is8Auspicious = spec.auspiciousZones.includes(dir.zone8);
    const is8Acceptable = spec.acceptableZones.includes(dir.zone8);

    if (entrancePada32) {
      if (entrancePada32.quality === 'Auspicious') {
        directionalVerdict = 'Auspicious';
        directionalScore = 95;
      } else if (entrancePada32.quality === 'Mixed') {
        directionalVerdict = 'Acceptable';
        directionalScore = 72;
      } else {
        directionalVerdict = 'Imbalanced';
        directionalScore = 45;
      }
      rationale = `Main Entrance lands on ${entrancePada32.code} (${entrancePada32.deity}) in ${zMeta.name} (${dir.zone16}${dir.bearingDeg !== null ? ` · ${dir.bearingDeg}°` : ''}): ${entrancePada32.effect}`;
    } else if (is16Auspicious || (dir.zone16 === 'CENTER' && is8Auspicious)) {
      directionalVerdict = 'Auspicious';
      directionalScore = 92;
      rationale = z16Meta
        ? `${spec.label} in ${dir.zone16} (${z16Meta.attribute}) aligns directly with classical ${zMeta.element} principles.`
        : `${spec.label} aligns directly with ${zMeta.name} (${zMeta.element}).`;
    } else if (is16Acceptable || (is8Auspicious && !is16Auspicious) || is8Acceptable) {
      // Distinguish subtle 16-zone nuance (e.g., toilet in NW vs SSW)
      directionalVerdict = 'Acceptable';
      directionalScore = is16Acceptable ? 74 : 68;
      rationale = z16Meta
        ? `${spec.label} in ${dir.zone16} (${z16Meta.attribute}) is workable; ideal 16-zone placements are ${spec.auspiciousZones16.join(', ')}. Light non-structural habits keep it harmonious.`
        : `${spec.label} in ${zMeta.name} is classically workable with light non-structural upkeep.`;
    } else {
      directionalVerdict = 'Imbalanced';
      directionalScore = 42;
      rationale =
        dir.zone8 === 'CENTER'
          ? `${spec.label} falls inside the central Brahmasthana (Space/Akasha core). Classical Vastu prefers the center open and light; prioritize clutter-free, non-structural harmonizing.`
          : `${spec.label} falls in ${dir.zone16} (${z16Meta?.attribute ?? zMeta.element}) rather than its ideal sectors (${spec.auspiciousZones16.join(', ')}). Apply free/low-cost non-structural balance rather than demolition.`;
    }

    // Check if a Hard Safety Override directly supersedes this marker
    let safetyOverrideNote: string | null = null;
    if (m.type === 'fire_exit' && safetyFlags.blockedFireEgress) {
      safetyOverrideNote =
        'HARD SAFETY OVERRIDE: Keep this fire exit 100% clear and unlocked from inside. Life-safety egress overrides every directional rule.';
    } else if (m.type === 'main_entrance' && safetyFlags.blockedFireEgress) {
      safetyOverrideNote =
        'HARD SAFETY OVERRIDE: Unobstructed exit clearance takes absolute priority over entrance Vastu adjustments.';
    } else if (m.type === 'kitchen' && safetyFlags.poorKitchenVentilation) {
      safetyOverrideNote =
        'HARD SAFETY OVERRIDE: Adequate gas exhaust, chimney ventilation, and flame clearance override Southeast stove-facing preferences.';
    } else if (m.type === 'balcony_window' && safetyFlags.blockedDaylightAirflow) {
      safetyOverrideNote =
        'HARD SAFETY OVERRIDE: Keep primary daylight and cross-ventilation windows operable—never seal them for directional Vastu.';
    } else if (
      (m.type === 'water_underground' || m.type === 'water_overhead' || m.type === 'electrical_panel') &&
      safetyFlags.electricalWaterHazard
    ) {
      safetyOverrideNote =
        'HARD SAFETY OVERRIDE: Keep all water sources safely separated from electrical panels and wiring regardless of compass direction.';
    } else if (
      safetyFlags.loadBearingWallConflict &&
      (m.type === 'toilet_bath' || m.type === 'kitchen' || m.type === 'staircase')
    ) {
      safetyOverrideNote =
        'HARD SAFETY OVERRIDE: Do not alter load-bearing walls, columns, or beams to relocate this zone; use non-structural adjustments only.';
    } else if (proximityFlaggedIds.has(m.id)) {
      safetyOverrideNote =
        'HARD SAFETY OVERRIDE (Proximity): Maintain physical safety setback between water storage and electrical panels / septic tanks.';
    }

    const verdict: VastuMarkerEvaluation['verdict'] = safetyOverrideNote
      ? 'Safety Override Active'
      : directionalVerdict;

    return {
      id: m.id,
      type: m.type,
      typeLabel: spec.label,
      label: m.label,
      x: m.x,
      y: m.y,
      bearingDeg: dir.bearingDeg,
      zone8: dir.zone8,
      zone16: dir.zone16,
      zoneName: zMeta.name,
      zone16Attribute: z16Meta?.attribute ?? 'Open Space & Equilibrium',
      element: zMeta.element,
      verdict,
      directionalVerdict,
      score: directionalScore,
      directionalScore,
      idealZones: spec.auspiciousZones,
      idealZones16: spec.auspiciousZones16,
      entrancePada32,
      rationale,
      safetyOverrideNote,
      citation: entrancePada32 ? entrancePada32.citation : spec.citation,
    };
  });

  // 4. Brahmasthana (Center) Check
  const centerMarkers = markerEvaluations.filter((e) => e.zone8 === 'CENTER');
  const heavyCenter = centerMarkers.some(
    (e) =>
      e.type === 'toilet_bath' ||
      e.type === 'septic_tank' ||
      e.type === 'kitchen' ||
      e.type === 'staircase',
  );
  const brahmasthanaStatus: VastuEvaluationResult['brahmasthanaStatus'] =
    centerMarkers.length === 0
      ? 'Open & Clear'
      : heavyCenter
        ? 'Safety / Heavy Load Alert'
        : 'Occupied — Keep Light & Uncluttered';
  const brahmasthanaNote =
    centerMarkers.length === 0
      ? 'The central Brahmasthana is free of heavy fixtures, allowing unobstructed light, circulation, and Akasha (Space) flow.'
      : heavyCenter
        ? `Central Brahmasthana contains ${centerMarkers.map((c) => c.label).join(', ')}. Keep ventilation strong, lighting bright, and fixtures spotless using strictly non-structural adjustments.`
        : `Central Brahmasthana holds ${centerMarkers.map((c) => c.label).join(', ')}. Maintain clear walking paths and minimal low-profile furnishings.`;

  // 5. Five-Element (Pancha-Mahabhuta) Balance Summary
  const elementGroups: Array<{ element: VastuElement; zones: VastuZone8[]; label: string }> = [
    { element: 'Water (Jala)', zones: ['N', 'NE'], label: 'N · NE' },
    { element: 'Fire (Agni)', zones: ['SE', 'S'], label: 'SE · S' },
    { element: 'Earth (Prithvi)', zones: ['SW', 'W'], label: 'SW · W' },
    { element: 'Air (Vayu)', zones: ['E', 'NW'], label: 'E · NW' },
    { element: 'Space (Akasha)', zones: ['CENTER'], label: 'Center (Brahmasthana)' },
  ];

  const elementBalance: VastuElementBalanceRow[] = elementGroups.map((grp) => {
    const hits = markerEvaluations.filter((m) => grp.zones.includes(m.zone8));
    const hasIssue = hits.some(
      (h) => h.directionalVerdict === 'Imbalanced' || h.verdict === 'Safety Override Active',
    );
    if (hits.length === 0) {
      return {
        element: grp.element,
        zones: grp.label,
        markerCount: 0,
        status: grp.element === 'Space (Akasha)' ? 'Balanced' : 'Unmapped',
        note:
          grp.element === 'Space (Akasha)'
            ? 'Center kept clear—ideal for Space (Akasha) flow.'
            : 'No room marker placed in this elemental zone yet.',
      };
    }
    return {
      element: grp.element,
      zones: grp.label,
      markerCount: hits.length,
      status: hasIssue ? 'Attention Needed' : 'Balanced',
      note: hasIssue
        ? `${hits.map((h) => h.label).join(', ')} — non-structural balancing or safety priority noted.`
        : `${hits.map((h) => h.label).join(', ')} align harmoniously with ${grp.element}.`,
    };
  });

  // 6. 16-Zone Balance Strip (MahaVastu-style Shakti breakdown)
  const zone16Balance: VastuZone16BalanceRow[] = ZONES_16_ORDERED.map((z) => {
    const meta = VASTU_ZONE16_META[z];
    const hits = markerEvaluations.filter((m) => m.zone16 === z);
    const hasIssue = hits.some(
      (h) => h.directionalVerdict === 'Imbalanced' || h.verdict === 'Safety Override Active',
    );
    return {
      zone: z,
      name: meta.name,
      attribute: meta.attribute,
      element: meta.element,
      markerCount: hits.length,
      labels: hits.map((h) => h.label),
      status: hits.length === 0 ? 'Unmapped' : hasIssue ? 'Attention Needed' : 'Balanced',
    };
  });

  // 7. Build Strictly Ranked Remedies (Tier 0 Safety -> 1 Free -> 2 Low Cost -> 3 Furniture -> 4 Structural Ref)
  // Fix: Group by feature type WITH ALL affected zone labels so NO imbalanced room is ever silently dropped!
  const remedies: VastuRemedyItem[] = [];

  for (const hSpec of SAFETY_HAZARD_SPECS) {
    if (!safetyFlags[hSpec.key]) continue;
    remedies.push({
      id: `tier0-${hSpec.key}`,
      tier: 0,
      tierLabel: 'Tier 0 · Hard Safety Override (Mandatory)',
      isStructural: false,
      effortLevel: 'Immediate Safety',
      costTier: 'Life Safety Priority',
      relatedZone: 'Whole Plan · Life Safety',
      title: `Safety Override: ${hSpec.title}`,
      action: hSpec.action,
      rationale: hSpec.overrideRule,
      safetyGuardrail: 'Mandatory life-safety priority—overrides all Vastu directional rules.',
      citation: 'Building Fire, Ventilation & Structural Life-Safety Code (Hard Override)',
    });
  }

  for (const alert of proximityAlerts) {
    remedies.push({
      id: `tier0-${alert.id}`,
      tier: 0,
      tierLabel: 'Tier 0 · Hard Safety Override (Mandatory)',
      isStructural: false,
      effortLevel: 'Immediate Safety',
      costTier: 'Life Safety Priority',
      relatedZone: alert.title,
      title: `Safety Override: ${alert.title}`,
      action: alert.action,
      rationale: alert.detail,
      safetyGuardrail: 'Sanitary and electrical safety codes unconditionally override Vastu placement.',
      citation: 'Electrical & Sanitary Hygiene Code (Hard Override)',
    });
  }

  const priorityMarkers = markerEvaluations.filter(
    (m) => m.directionalVerdict === 'Imbalanced' || m.verdict === 'Safety Override Active',
  );
  const secondaryMarkers = markerEvaluations.filter((m) => m.directionalVerdict === 'Acceptable');
  const remedyTargets = priorityMarkers.length > 0 ? priorityMarkers : secondaryMarkers.slice(0, 3);

  // Group all affected markers by feature type so multiple imbalanced rooms of the same type are all listed together
  const groupedTargets = new Map<VastuFeatureType, VastuMarkerEvaluation[]>();
  for (const m of remedyTargets) {
    const existing = groupedTargets.get(m.type);
    if (existing) existing.push(m);
    else groupedTargets.set(m.type, [m]);
  }

  for (const [type, group] of groupedTargets.entries()) {
    const spec = VASTU_FEATURES[type];
    const zoneListLabel = group.map((g) => `${g.label} (${g.zone16})`).join(', ');
    const countSuffix = group.length > 1 ? ` (${group.length} locations)` : '';

    // TIER 1: Free Non-Structural Habit & Layout
    remedies.push({
      id: `tier1-${type}`,
      tier: 1,
      tierLabel: 'Tier 1 · Free Non-Structural Habit & Layout',
      isStructural: false,
      effortLevel: 'Minimal Effort',
      costTier: 'Free',
      relatedZone: zoneListLabel,
      title: `Zero-Cost Daily Alignment for ${spec.label.split(' (')[0]}${countSuffix}`,
      action: group[0].entrancePada32 ? group[0].entrancePada32.nonStructuralTip : spec.freeRemedy,
      rationale: `Applies to ${zoneListLabel}. Cleanliness, daylight, and daily orientation habits resolve most practical friction without spending money.`,
      safetyGuardrail: 'Non-structural only; never block doors, windows, or ventilation vents.',
      citation: spec.citation,
    });
  }

  if (remedies.length === 0 && markerEvaluations.length > 0) {
    remedies.push(
      {
        id: 'tier1-preventive-brahmasthana',
        tier: 1,
        tierLabel: 'Tier 1 · Free Non-Structural Habit & Layout',
        isStructural: false,
        effortLevel: 'Minimal Effort',
        costTier: 'Free',
        relatedZone: 'Center (Brahmasthana) · Whole Plan',
        title: 'Preserve Open Brahmasthana & Morning Cross-Ventilation',
        action:
          'Keep the central circulation zone clutter-free and open East/North windows daily for fresh airflow and natural daylight.',
        rationale:
          'All mapped rooms already sit in auspicious classical sectors; simple daily upkeep preserves elemental balance at zero cost.',
        safetyGuardrail:
          'Keep exit corridors, balconies, and windows completely unobstructed at all times.',
        citation: 'Brihat Samhita Ch. 53 · Mayamata',
      },
      {
        id: 'tier1-preventive-safety',
        tier: 1,
        tierLabel: 'Tier 1 · Free Non-Structural Habit & Layout',
        isStructural: false,
        effortLevel: 'Minimal Effort',
        costTier: 'Free',
        relatedZone: 'Kitchen & Exits · Life Safety Maintenance',
        title: 'Routine Ventilation, Smoke Detector & Egress Check',
        action:
          'Clean kitchen exhaust filters monthly, test smoke/CO alarms, and verify all primary and secondary doors open smoothly without obstructions.',
        rationale:
          'Practical building safety and indoor air quality sustain healthy living and always take precedence over directional theories.',
        safetyGuardrail: 'Life-safety maintenance unconditionally overrides all Vastu preferences.',
        citation: 'Building Fire, Ventilation & Life-Safety Code',
      },
    );
  }

  // Group strictly imbalanced/overridden markers for Tier 2, Tier 3, and Tier 4 (no arbitrary cap!)
  const priorityGrouped = new Map<VastuFeatureType, VastuMarkerEvaluation[]>();
  for (const m of priorityMarkers) {
    const existing = priorityGrouped.get(m.type);
    if (existing) existing.push(m);
    else priorityGrouped.set(m.type, [m]);
  }

  for (const [type, group] of priorityGrouped.entries()) {
    const spec = VASTU_FEATURES[type];
    const zoneListLabel = group.map((g) => `${g.label} (${g.zone16})`).join(', ');
    const countSuffix = group.length > 1 ? ` (${group.length} locations)` : '';

    remedies.push({
      id: `tier2-${type}`,
      tier: 2,
      tierLabel: 'Tier 2 · Low-Cost Elemental & Lighting Balance',
      isStructural: false,
      effortLevel: 'Low Effort',
      costTier: 'Low Cost',
      relatedZone: zoneListLabel,
      title: `Elemental Color & Lighting Balance for ${spec.label.split(' (')[0]}${countSuffix}`,
      action: spec.lowCostRemedy,
      rationale: `Softly harmonizes ${group[0].element} across ${zoneListLabel} using breathable everyday materials—no expensive pyramids, yantras, or demolition needed.`,
      safetyGuardrail:
        'Keep textiles and lamps safely clear of open flames, gas hobs, and electrical outlets.',
      citation: spec.citation,
    });

    remedies.push({
      id: `tier3-${type}`,
      tier: 3,
      tierLabel: 'Tier 3 · Moderate Non-Structural Furniture Shift',
      isStructural: false,
      effortLevel: 'Moderate Effort',
      costTier: 'Moderate Cost',
      relatedZone: zoneListLabel,
      title: `Optional Portable Layout Shift for ${spec.label.split(' (')[0]}${countSuffix}`,
      action: spec.furnitureRemedy,
      rationale: `Improves functional ergonomics and elemental balance using movable furniture only—zero masonry or plumbing demolition.`,
      safetyGuardrail:
        'Maintain at least 90 cm clear egress pathways and never place heavy cabinets across windows or electrical panels.',
      citation: spec.citation,
    });

    if (!safetyFlags.loadBearingWallConflict) {
      remedies.push({
        id: `tier4-${type}`,
        tier: 4,
        tierLabel: 'Tier 4 · Structural Reference (New Build / Engineer Only)',
        isStructural: true,
        effortLevel: 'Structural Only (Avoid Demolition)',
        costTier: 'Reference Only',
        relatedZone: zoneListLabel,
        title: `Future Construction Reference — ${spec.label}`,
        action: spec.structuralRef,
        rationale:
          'Included strictly for educational reference if designing a brand-new home or planning a licensed architectural remodel. Not recommended for existing occupied homes.',
        safetyGuardrail:
          'NEVER cut load-bearing walls, columns, beams, plumbing stacks, or fire-rated partitions without a licensed structural engineer and local permit.',
        citation: `${spec.citation} · Structural Safety Override`,
      });
    }
  }

  remedies.sort((a, b) => a.tier - b.tier);

  // 8. Summary Counts & Separated Directional vs Safety Verdict
  const summaryCounts = {
    auspicious: markerEvaluations.filter((m) => m.directionalVerdict === 'Auspicious').length,
    acceptable: markerEvaluations.filter((m) => m.directionalVerdict === 'Acceptable').length,
    imbalanced: markerEvaluations.filter((m) => m.directionalVerdict === 'Imbalanced').length,
    safetyOverridden: markerEvaluations.filter((m) => m.verdict === 'Safety Override Active').length,
  };

  const directionalAlignmentScore =
    markerEvaluations.length > 0
      ? Math.round(
          markerEvaluations.reduce((acc, m) => acc + m.directionalScore, 0) /
            markerEvaluations.length,
        )
      : 75;

  let overallVerdict: VastuEvaluationResult['overallVerdict'];
  let summaryHeadline: string;
  if (safetyOverrideActive) {
    overallVerdict = 'Safety Action Required First';
    summaryHeadline = `${activeSafetyHazards.length + proximityAlerts.length} life-safety condition(s) active — resolve ventilation, fire egress, or setback safety first. Directional alignment separately scores ${directionalAlignmentScore}/100.`;
  } else if (directionalAlignmentScore >= 82 && summaryCounts.imbalanced === 0) {
    overallVerdict = 'Well Aligned';
    summaryHeadline = `Strong 8/16-zone classical alignment across ${markerEvaluations.length} mapped zone(s) with clear Brahmasthana and zero safety conflicts.`;
  } else if (directionalAlignmentScore >= 66) {
    overallVerdict = 'Balanced with Minor Adjustments';
    summaryHeadline = `Solid baseline livability (${summaryCounts.auspicious} auspicious, ${summaryCounts.acceptable} acceptable, ${summaryCounts.imbalanced} imbalanced) — free non-structural habits address all minor friction.`;
  } else {
    overallVerdict = 'Needs Non-Structural Harmonizing';
    summaryHeadline = `${summaryCounts.imbalanced} zone(s) sit outside primary classical sectors; start with Tier 1–2 zero/low-cost non-structural adjustments rather than demolition.`;
  }

  const citations = Array.from(
    new Set([
      'Brihat Samhita Ch. 53 (Varahamihira — Vastuvidya & 32-Pada Dwara)',
      'Mayamata & Manasara (Classical Vastu Purusha Mandala & Directional Zones)',
      'Vishwakarma Prakasha (Residential & 16-Zone Functional Placement)',
      'Life-Safety Building Code (Fire Egress, Ventilation, Sanitary & Electrical Hard Override)',
    ]),
  );

  return {
    northAngleDeg,
    northDirectionLabel: describeNorthHeading(northAngleDeg),
    center,
    plotDimensions,
    safetyOverrideActive,
    activeSafetyHazards,
    proximityAlerts,
    overallScore: directionalAlignmentScore,
    directionalAlignmentScore,
    overallVerdict,
    summaryHeadline,
    summaryCounts,
    brahmasthanaStatus,
    brahmasthanaNote,
    markerEvaluations,
    elementBalance,
    zone16Balance,
    entrancePadas,
    remedies,
    personalChartHarmony: computePersonalChartHarmony(ascendant, planets),
    safetyPolicyStatement: VASTU_SAFETY_POLICY_STATEMENT,
    citations,
  };
}
