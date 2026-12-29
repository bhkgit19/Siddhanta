export type AyanamsaId =
  | 'lahiri'
  | 'true_chitrapaksha'
  | 'raman'
  | 'kp'
  | 'fagan_bradley';

export type KpAyanamsaVariant = 'kp_old' | 'kp_new';

export type HouseSystemId = 'whole_sign' | 'equal' | 'sripati' | 'placidus';

export type NodeMode = 'true' | 'mean';

export type DashaYearMode = 'solar_365_2425' | 'savana_360';

export type GulikaMode = 'separate_start_middle' | 'identical_start';

export type VargaVariant = 'bphs_standard' | 'parivritti_jagannatha';

export type JaiminiKarakaScheme = 'seven' | 'eight';

export type ArudhaExceptionMode = 'bphs_standard' | 'strict_no_exception';

export type ChartStyle = 'south' | 'north';

export type PlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export type SevenPlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn';

export type VargaId =
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D7'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D40'
  | 'D45'
  | 'D60'
  | 'D150';

export type DignityLevel =
  | 'Exalted'
  | 'Moolatrikona'
  | 'Own Sign'
  | 'Great Friend'
  | 'Friend'
  | 'Neutral'
  | 'Enemy'
  | 'Great Enemy'
  | 'Debilitated';

export interface CalculationConfig {
  ayanamsa: AyanamsaId;
  houseSystem: HouseSystemId;
  nodeMode: NodeMode;
  dashaYearMode: DashaYearMode;
  gulikaMode?: GulikaMode;
  vargaVariant?: VargaVariant;
  jaiminiKarakaScheme?: JaiminiKarakaScheme;
  arudhaExceptionMode?: ArudhaExceptionMode;
  kpAyanamsaVariant?: KpAyanamsaVariant;
}

export interface BirthInput {
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:mm or HH:mm:ss
  latitude: number;
  longitude: number;
  placeName: string;
  uncertaintyMinutes: number;
  manualIanaZone?: string;
  manualUtcOffsetMinutes?: number;
  isBirthTimeUnknown?: boolean;
  unknownTimeReference?: 'noon' | 'sunrise';
}

export interface ResolvedTimezone {
  ianaZone: string;
  offsetMinutes: number;
  offsetLabel: string;
  isDst: boolean;
  localIso: string;
  utcIso: string;
  utcYear: number;
  utcMonth: number;
  utcDay: number;
  utcHourDecimal: number;
  dstNote: string;
  isAmbiguousOrGap: boolean;
}

export interface DegreeParts {
  degrees: number;
  minutes: number;
  seconds: number;
  formatted: string;
}

export interface PlanetPosition {
  id: PlanetId;
  sanskritName: string;
  abbreviation: string;
  longitude: number; // 0..360 sidereal
  latitude: number;
  speedLongitude: number;
  isRetrograde: boolean;
  signIndex: number; // 0=Aries..11=Pisces
  signName: string;
  sanskritSign: string;
  degreeInSign: number;
  degreeFormatted: string;
  nakshatraIndex: number; // 0..26
  nakshatraName: string;
  nakshatraLord: PlanetId;
  pada: number; // 1..4
  wholeSignHouse: number; // 1..12
  bhavaChalitHouse: number; // 1..12
  shiftsInBhavaChalit: boolean;
  navamshaSignIndex: number; // 0..11
  navamshaSignName: string;
  navamshaHouse: number; // 1..12 from D9 lagna
  dignity: DignityLevel;
  dignityCitation: string;
  isCombust: boolean;
  distanceFromSunDeg: number | null;
  combustionOrbDeg: number | null;
  lordsHouses: number[];
  aspectsHouses: number[];
}

export interface AscendantInfo {
  longitude: number;
  signIndex: number;
  signName: string;
  sanskritSign: string;
  degreeInSign: number;
  degreeFormatted: string;
  nakshatraName: string;
  nakshatraLord: PlanetId;
  pada: number;
  navamshaSignIndex: number;
  navamshaSignName: string;
  mcLongitude: number;
}

export interface BhavaCusp {
  houseNumber: number; // 1..12
  cuspLongitude: number;
  signIndex: number;
  signName: string;
  degreeInSignFormatted: string;
  startBoundary: number;
  endBoundary: number;
  lord: PlanetId;
}

export interface AspectRelation {
  fromPlanet: PlanetId;
  fromHouse: number;
  toHouse: number;
  aspectType:
    | '7th (Full)'
    | '4th (Mars Special)'
    | '8th (Mars Special)'
    | '5th (Jupiter Special)'
    | '9th (Jupiter Special)'
    | '3rd (Saturn Special)'
    | '10th (Saturn Special)';
  targetPlanets: PlanetId[];
  citation: string;
}

export interface DashaPeriod {
  lord: string;
  subLabel?: string;
  level: 'maha' | 'antar' | 'pratyantar' | 'sukshma' | 'prana';
  startDateIso: string;
  endDateIso: string;
  startMs?: number;
  /** Original pre-birth start timestamp when `startMs` is clamped to birth. */
  unclampedStartMs?: number;
  endMs?: number;
  durationDays: number;
  isActiveNow: boolean;
  children?: DashaPeriod[];
}

export interface VimshottariResult {
  moonNakshatra: string;
  startingLord: PlanetId;
  balanceAtBirthYears: number;
  balanceAtBirthFormatted: string;
  yearLengthDays: number;
  citation: string;
  mahadashas: DashaPeriod[];
}

export type DashaSystemId =
  | 'vimshottari'
  | 'yogini'
  | 'ashtottari'
  | 'kalachakra'
  | 'chara'
  | 'narayana'
  | 'shodashottari'
  | 'dwadashottari'
  | 'panchottari'
  | 'shatabdika'
  | 'chaturashiti_sama'
  | 'dwisaptati_sama'
  | 'shashtihayani'
  | 'shoola';

export interface MultiDashaSystemResult {
  id: DashaSystemId;
  name: string;
  category: 'Nakshatra (Universal)' | 'Nakshatra (Conditional)' | 'Rashi (Jaimini)';
  cycleYears: number;
  startingLabel: string;
  balanceAtBirthFormatted: string;
  isApplicable: boolean;
  applicabilityStatus: 'Universal' | 'Applicable' | 'Not Applicable';
  applicabilityCondition: string;
  applicabilityNote: string;
  citation: string;
  extraMeta?: string;
  mahadashas: DashaPeriod[];
}

export interface MultiDashaBundle {
  vimshottari: VimshottariResult;
  yogini: MultiDashaSystemResult;
  ashtottari: MultiDashaSystemResult;
  kalachakra: MultiDashaSystemResult;
  chara: MultiDashaSystemResult;
  narayana: MultiDashaSystemResult;
  shodashottari: MultiDashaSystemResult;
  dwadashottari: MultiDashaSystemResult;
  panchottari: MultiDashaSystemResult;
  shatabdika: MultiDashaSystemResult;
  chaturashitiSama: MultiDashaSystemResult;
  dwisaptatiSama: MultiDashaSystemResult;
  shashtihayani: MultiDashaSystemResult;
  shoola?: MultiDashaSystemResult;
  allSystems: MultiDashaSystemResult[];
}

export interface VargaChartData {
  id: VargaId;
  divisionNumber: number;
  name: string;
  sanskritName: string;
  domain: string;
  formulaCitation: string;
  lagnaSignIndex: number;
  lagnaSignName: string;
  lagnaDetail?: string; // e.g., D-60 deity or D-150 Nadiamsha #
  planets: Record<
    PlanetId,
    {
      signIndex: number;
      signName: string;
      house: number;
      detail?: string;
    }
  >;
}

export interface VimshopakaPlanetRow {
  planet: SevenPlanetId;
  shadvarga: number; // out of 20
  saptavarga: number; // out of 20
  dashavarga: number; // out of 20
  shodashavarga: number; // out of 20
  assessment: 'Ati-Purna (Very Strong)' | 'Purna (Strong)' | 'Madhya (Moderate)' | 'Alpa (Weak)';
}

export interface SodhitaPindaRow {
  planet: SevenPlanetId;
  rashiPinda: number;
  grahaPinda: number;
  sodhyaPinda: number;
  reducedTotalBindus: number;
}

export interface SodhitaAshtakavargaResult {
  trikonaBhinna: Record<SevenPlanetId, { signs: number[]; total: number }>;
  ekadhipatyaBhinna: Record<SevenPlanetId, { signs: number[]; total: number }>;
  sodhitaSarva: { signs: number[]; total: number };
  pindaByPlanet: Record<SevenPlanetId, SodhitaPindaRow>;
  transitEfficacyBySign: number[]; // 0..100 normalized Sodhita transit potency per rashi 0..11
  citation: string;
}

export interface AshtakavargaResult {
  bhinna: Record<SevenPlanetId, { signs: number[]; total: number }>;
  sarva: { signs: number[]; total: number };
  kakshyaMap: Record<SevenPlanetId, Record<number, string[]>>; // planet -> signIndex -> list of contributing kakshya lords
  sodhita?: SodhitaAshtakavargaResult;
  citation: string;
}

export type AshtakavargaSavBand = 'Excellent' | 'Middling' | 'Lean';
export type AshtakavargaHeuristicVerdict = 'Strong' | 'Moderate' | 'Watchful';
export type AshtakavargaPlanetBand = 'Strong' | 'Moderate' | 'Needs Support';

export interface AshtakavargaHousePrediction {
  house: number; // 1..12
  signIndex: number;
  signName: string;
  topic: string;
  savBindus: number;
  savBand: AshtakavargaSavBand;
  reducedSavBindus: number | null;
  reducedSavTransitEfficacy: number | null;
  houseLord: SevenPlanetId;
  houseLordPlacementSignName: string;
  houseLordPlacementHouse: number;
  houseLordDignity: DignityLevel;
  houseLordIsCombust: boolean;
  houseLordBavInHouseSign: number;
  houseLordSodhyaPinda: number | null;
  houseLordPindaRank: number | null;
  occupants: PlanetId[];
  beneficOccupants: PlanetId[];
  maleficOccupants: PlanetId[];
  bhavaBalaRupas: number | null;
  bhavaBalaRank: number | null;
  bhavaBalaBand: 'Strong' | 'Moderate' | 'Weak' | null;
  verdict: AshtakavargaHeuristicVerdict;
  verdictScore: number; // 0..100 classical heuristic index (not a probability)
  headline: string;
  interpretation: string;
  evidencePoints: string[];
  timingNote: string;
  classicalBasis: string;
}

export interface AshtakavargaPlanetPrediction {
  planet: SevenPlanetId;
  karaka: string;
  signIndex: number;
  signName: string;
  house: number;
  dignity: DignityLevel;
  isCombust: boolean;
  functionalLordships: number[];
  bavTotal: number;
  bavInOwnSign: number;
  bavTotalRank: number;
  sodhyaPinda: number | null;
  pindaRank: number | null;
  reducedTotalBindus: number | null;
  shadbalaRupas: number | null;
  shadbalaRatio: number | null;
  shadbalaRank: number | null;
  shadbalaMeetsMinimum: boolean | null;
  ishtaKashtaVerdict: IshtaKashtaVerdict | null;
  vimshopakaSaptavarga: number | null;
  vimshopakaAssessment: VimshopakaPlanetRow['assessment'] | null;
  dignityModifier: 'Strengthened' | 'Neutral' | 'Weakened';
  strengthBand: AshtakavargaPlanetBand;
  verdictScore: number; // 0..100 classical heuristic index (not a probability)
  headline: string;
  interpretation: string;
  evidencePoints: string[];
  dashaActivationNote: string | null;
  transitNote: string | null;
  classicalBasis: string;
}

export interface AshtakavargaFlowAnalysis {
  h1: number;
  h10: number;
  h11: number;
  h12: number;
  checks: {
    eleventhExceedsTenth: boolean;
    twelfthBelowEleventh: boolean;
    firstExceedsTwelfth: boolean;
  };
  favorableCount: number;
  status: 'Favorable' | 'Mixed' | 'Reverse';
  headline: string;
  interpretation: string;
  citation: string;
}

export interface AshtakavargaKhandaSegment {
  index: 1 | 2 | 3;
  lifePhase: 'Early life' | 'Middle life' | 'Later life';
  signs: string[];
  savSum: number;
  sharePct: number;
  relativeBand: 'Highest' | 'Middle' | 'Lowest' | 'Balanced';
  beneficPlanetCount: number;
  maleficPlanetCount: number;
  note: string;
}

export interface AshtakavargaKhandaAnalysis {
  scheme: string;
  segments: AshtakavargaKhandaSegment[];
  total: number;
  strongestSegment: 1 | 2 | 3;
  weakestSegment: 1 | 2 | 3;
  yogaName: string;
  yogaNameNote: string;
  headline: string;
  interpretation: string;
  citation: string;
}

export interface SaturnRekhaNakshatraAnalysis {
  lagnaSignIndex: number;
  lagnaSignName: string;
  saturnSignIndex: number;
  saturnSignName: string;
  spanSigns: number;
  savSum: number;
  weightedSum: number;
  rawQuotient: number;
  rawRemainder: number;
  quotientMod27: number;
  remainderNakshatraNumber: number; // 1..27 — alternate commentator reading
  remainderNakshatraName: string;
  nakshatraNumber: number; // 1..27 — Mahanibandha author's preferred quotient method
  nakshatraIndex: number; // 0..26
  nakshatraName: string;
  trineNakshatras: Array<{ nakshatraNumber: number; nakshatraIndex: number; nakshatraName: string }>;
  sensitiveNakshatraNames: string[];
  activeMaleficTransitWarning: string | null;
  note: string;
  citation: string;
}

export interface AshtakavargaCurrentDashaNote {
  dateIso: string;
  mahaLord: string | null;
  antarLord: string | null;
  pratyantarLord: string | null;
  label: string;
  mahaPlanet: SevenPlanetId | null;
  mahaPlanetBand: AshtakavargaPlanetBand | null;
  summary: string;
}

export interface AshtakavargaLiveTransitNote {
  planet: PlanetId;
  signName: string;
  houseFromLagna: number;
  nakshatraName: string;
  bavBindus: number | null;
  savBindus: number;
  kakshyaLord: string;
  kakshyaBinduPresent: boolean | null;
  gocharaVerdict: 'Favorable' | 'Neutral' | 'Challenging';
  isSensitiveNakshatra: boolean;
  note: string;
}

export interface AshtakavargaKakshyaTimingRow {
  planet: SevenPlanetId;
  bhogaKalaText: string;
  approxDuration: string;
  note: string;
}

export interface AshtakavargaTimingIndicators {
  lagnaSavBindus: number;
  lagnaFructificationAge: number;
  lagnaFructificationNote: string;
  saturnRekha: SaturnRekhaNakshatraAnalysis;
  currentDasha: AshtakavargaCurrentDashaNote;
  liveTransits: AshtakavargaLiveTransitNote[];
  kakshyaTimingReference: AshtakavargaKakshyaTimingRow[];
}

export interface AshtakavargaOverallVerdict {
  verdict: AshtakavargaHeuristicVerdict;
  score: number; // 0..100 classical heuristic index (not a probability)
  title: string;
  summary: string;
  keyTakeaways: string[];
}

export interface AshtakavargaEyeOpenerCard {
  id: string;
  tag: 'Superpower' | 'Paradox' | 'Blind Spot' | 'Active Now' | 'Timing Shift' | 'Hidden Edge';
  tone: 'positive' | 'accent' | 'warning';
  title: string;
  insight: string;
  evidence: string[];
  action: string;
}

export interface AshtakavargaLifePillarTile {
  id: 'career_wealth' | 'love_partnerships' | 'vitality_peace' | 'timing_momentum';
  title: string;
  status: 'Thriving' | 'Steady' | 'Watchful' | 'Active';
  scoreLabel: string;
  headline: string;
  detail: string;
  signals: string[];
}

export interface AshtakavargaActionTakeaway {
  priority: number;
  category: 'Leverage' | 'Guardrail' | 'Timing' | 'Direction' | 'Remedy';
  headline: string;
  detail: string;
}

export interface AshtakavargaExecutiveBriefing {
  archetypeTitle: string;
  archetypeStory: string;
  coreSignals: Array<{ label: string; value: string; tone: 'positive' | 'accent' | 'warning' }>;
  pillars: AshtakavargaLifePillarTile[];
  eyeOpeners: AshtakavargaEyeOpenerCard[];
  actionTakeaways: AshtakavargaActionTakeaway[];
  watchNowStrip: string[];
}

export interface AshtakavargaPredictionReport {
  asOfDateIso: string;
  overall: AshtakavargaOverallVerdict;
  flow: AshtakavargaFlowAnalysis;
  khanda: AshtakavargaKhandaAnalysis;
  timing: AshtakavargaTimingIndicators;
  houses: AshtakavargaHousePrediction[];
  planets: AshtakavargaPlanetPrediction[];
  pav: AshtakavargaPavAnalysis;
  confluence: AshtakavargaConfluenceAnalysis;
  balancing: AshtakavargaBalancingAnalysis;
  zeroBindu: AshtakavargaZeroBinduAnalysis;
  remedialFocus: AshtakavargaRemedialFocusAnalysis;
  mahanibandhaReadings: AshtakavargaMahanibandhaReadings;
  executiveBriefing: AshtakavargaExecutiveBriefing;
  citations: string[];
  disclaimer: string;
  methodologyNote: string;
}

// ----------------------------------------------------------------------------
// ASHTAKAVARGA MAHANIBANDHA — DETAILED CLASSICAL PREDICTIONS
// (Paired Bhava dynamics, BAV 0–8 exact Phala + contributor lineage,
//  Sodhya Pinda timing triggers, Sade Sati readiness, Dik-SAV quarters)
// ----------------------------------------------------------------------------

export interface AshtakavargaPairedBhavaReading {
  id:
    | 'wealth_retention'
    | 'kendra_trikona'
    | 'upachaya_growth'
    | 'peace_vs_friction'
    | 'partnership_balance'
    | 'dharma_vs_karma';
  title: string;
  formulaLabel: string;
  status: 'Favorable' | 'Balanced' | 'Effortful';
  headline: string;
  prediction: string;
  advice: string;
  metrics: Array<{ label: string; value: string }>;
}

export interface AshtakavargaGrahaBinduPhala {
  planet: SevenPlanetId;
  natalSignName: string;
  natalHouse: number;
  natalBav: number;
  natalTierLabel: string;
  natalReading: string;
  signatureHouse: number;
  signatureHouseTopic: string;
  signatureSignName: string;
  signatureBav: number;
  signatureReading: string;
  contributorsPresent: AshtakavargaContributorId[];
  contributorsAbsent: AshtakavargaContributorId[];
  lagnaContributes: boolean;
  beneficContributorsCount: number;
  maleficContributorsCount: number;
  lineageSummary: string;
  liveTransitSignName: string | null;
  liveTransitBav: number | null;
  liveTransitReading: string | null;
  liveKakshyaNote: string | null;
}

export interface AshtakavargaPindaTriggerRow {
  planet: SevenPlanetId;
  sodhyaPinda: number | null;
  baseRashiSignName: string | null;
  baseRashiHouse: number | null;
  baseNakshatraNumber: number | null;
  baseNakshatraName: string | null;
  trineNakshatraNames: string[];
  keyHouse: number;
  keyHouseLabel: string;
  keySignName: string;
  keySignBav: number;
  weightedProduct: number | null;
  weightedRashiSignName: string | null;
  weightedRashiHouse: number | null;
  weightedNakshatraNumber: number | null;
  weightedNakshatraName: string | null;
  liveMatchingTransits: string[];
  timingPrediction: string;
}

export interface AshtakavargaSadeSatiPhaseRow {
  id: 'rising_12' | 'peak_1' | 'setting_2' | 'dhaiya_4' | 'ashtama_8';
  label: string;
  houseFromMoon: number;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  saturnBav: number;
  savBindus: number;
  readiness: 'Constructive' | 'Mixed' | 'Pacing Needed';
  isActiveNow: boolean;
  reading: string;
}

export interface AshtakavargaDirectionQuarter {
  direction: 'East' | 'South' | 'West' | 'North';
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  signs: [string, string, string];
  savSum: number;
  sharePct: number;
  rank: number;
  houseNumbers: [number, number, number];
  reading: string;
}

export interface AshtakavargaSamudayaGroup {
  id:
    | 'benefics'
    | 'malefics'
    | 'luminaries'
    | 'dharma_wealth'
    | 'action_career';
  label: string;
  planets: SevenPlanetId[];
  description: string;
  signs: number[]; // 12-sign summed bindus
  total: number;
  meanPerSign: number;
  kendraAvg: number;
  trikonaAvg: number;
  upachayaAvg: number;
  dusthanaAvg: number;
  strongestSignName: string;
  strongestSignBindus: number;
  weakestSignName: string;
  weakestSignBindus: number;
  verdict: 'Strong' | 'Balanced' | 'Lean';
  prediction: string;
}

export interface AshtakavargaSamudayaAnalysis {
  groups: AshtakavargaSamudayaGroup[];
  beneficVsMaleficDelta: number; // total(benefics) - total(malefics)
  headline: string;
  note: string;
}

export interface AshtakavargaLagnaBavRow {
  contributor: AshtakavargaContributorId;
  bindusBySign: number[];
  total: number;
  offsetsFromContributor: number[];
}

export interface AshtakavargaLagnaBavAnalysis {
  rows: AshtakavargaLagnaBavRow[];
  columnTotals: number[]; // 12 signs, each 0..8
  grandTotal: number; // exact classical invariant = 49
  combinedWithSavTotal: number; // 337 + 49 = 386 study reference only
  natalLagnaSignIndex: number;
  natalLagnaSignName: string;
  natalLagnaBindus: number;
  vitalityBand: 'High Vitality & Agency' | 'Steady Vitality' | 'Pacing & Structure Helpful';
  strongestHouse: number;
  strongestSignName: string;
  strongestBindus: number;
  weakestHouse: number;
  weakestSignName: string;
  weakestBindus: number;
  prediction: string;
  variantNote: string;
}

export interface AshtakavargaExtremeCell {
  series: AshtakavargaContributorId; // SevenPlanetId | 'Lagna'
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  bindus: number; // 0 (Chhidra) | 8 (Poorna) | 7 (Near-Poorna)
  reading: string;
}

export interface AshtakavargaChhidraPoornaAnalysis {
  chhidraCells: AshtakavargaExtremeCell[]; // exact 0-bindu voids
  poornaCells: AshtakavargaExtremeCell[]; // exact 8-bindu saturated peaks
  nearPoornaCells: AshtakavargaExtremeCell[]; // 7-bindu high-intensity watch
  headline: string;
  guidance: string;
}

export interface AshtakavargaGunakaraPlanetRow {
  planet: SevenPlanetId;
  grahaGunakara: number;
  rashiPinda: number;
  grahaPinda: number;
  sodhyaPinda: number;
  reducedTotalBindus: number;
  rashiTerms: string; // concise non-zero terms e.g. "Taurus 2×10 + Leo 1×10"
  grahaTerms: string; // concise non-zero terms
}

export interface AshtakavargaGunakaraAnalysis {
  rashiMultipliers: Array<{ signIndex: number; signName: string; multiplier: number }>;
  grahaMultipliers: Array<{ planet: SevenPlanetId; multiplier: number }>;
  planetRows: AshtakavargaGunakaraPlanetRow[];
  note: string;
}

export interface AshtakavargaKakshyaYogaPindaRow {
  planet: SevenPlanetId;
  rawKakshyaWeightedSum: number;
  dignityMultiplier: number;
  dignityLabel: string;
  kakshyaPinda: number;
  kakshyaPindaRank: number;
  sodhyaPinda: number | null;
  kendraTrikonaReducedShare: number;
  activeYogaCount: number;
  yogaPinda: number;
  yogaPindaRank: number;
  reading: string;
}

export interface AshtakavargaKakshyaYogaPindaAnalysis {
  rows: AshtakavargaKakshyaYogaPindaRow[];
  topKakshyaPlanet: SevenPlanetId;
  topYogaPlanet: SevenPlanetId;
  traditionNote: string;
}

export interface AshtakavargaVayavyaSegment {
  id: 'early' | 'middle' | 'later';
  label: string;
  ageRange: string;
  houses: [number, number, number, number];
  signs: [string, string, string, string];
  savSum: number;
  sharePct: number;
  rank: number;
  reading: string;
}

export interface AshtakavargaVayavyaAnalysis {
  segments: AshtakavargaVayavyaSegment[];
  total: number;
  strongestId: 'early' | 'middle' | 'later';
  weakestId: 'early' | 'middle' | 'later';
  summary: string;
}

export interface AshtakavargaPrasnaHouseRow {
  house: number;
  topic: string;
  signName: string;
  lagnaLord: SevenPlanetId;
  karyesha: SevenPlanetId;
  lagnaBindus: number;
  bindusBetweenArc: number; // SAV sum along arc from Lagna lord sign to Karyesha sign
  arcSpanSigns: number;
  karyeshaBavInHouse: number;
  lagnaLordBavInHouse: number;
  ripeness: 'Swift / Supported' | 'Steady / Moderate' | 'Delayed / Effortful';
  reading: string;
}

export interface AshtakavargaPrasnaAnalysis {
  lagnaBavAtAscendant: number;
  lagnaLord: SevenPlanetId;
  lagnaLordSignName: string;
  houses: AshtakavargaPrasnaHouseRow[];
  note: string;
}

export interface AshtakavargaHouseContributorDiagnostic {
  house: number;
  topic: string;
  signIndex: number;
  signName: string;
  savBindus: number;
  contributorsPresent: SevenPlanetId[]; // planets whose BAV contributes >=4 bindus (or self-benefic support)
  bavByPlanet: Record<SevenPlanetId, number>;
  patternTag: string;
  diagnosticReading: string;
}

export interface AshtakavargaVarshaphalaOverlay {
  asOfDateIso: string;
  completedYears: number;
  yearNumber: number; // completedYears + 1
  munthaSignIndex: number;
  munthaSignName: string;
  munthaHouseFromNatalLagna: number;
  munthaLord: SevenPlanetId;
  munthaSavBindus: number;
  munthaLordBavInMuntha: number;
  planetBavInMuntha: Record<SevenPlanetId, number>;
  yearGrade: 'Auspicious & Flowing' | 'Balanced & Productive' | 'Effortful / Pacing Advised';
  headline: string;
  reading: string;
  note: string;
}

export interface AshtakavargaNavamshaPlanetRow {
  planet: SevenPlanetId;
  d9SignIndex: number;
  d9SignName: string;
  d9House: number;
  d9Dispositor: SevenPlanetId;
  d9OwnBav: number; // from genuine D-9 AV grid
  d9Sav: number; // from genuine D-9 AV grid
  d1ProjectedBavOnD9Sign: number; // natal D-1 BAV evaluated at planet's D-9 sign
  d1ProjectedSavOnD9Sign: number; // natal D-1 SAV evaluated at planet's D-9 sign
  d9DispositorBavInD9: number;
  band: 'Strong D-9 Backing' | 'Steady D-9 Support' | 'Inner Work Needed';
  reading: string;
}

export interface AshtakavargaNavamshaAnalysis {
  d9LagnaSignName: string;
  d9LagnaSav: number;
  d9SeventhHouseSignName: string;
  d9SeventhHouseSav: number;
  d9SavTotal: number; // exact 337 invariant
  planetRows: AshtakavargaNavamshaPlanetRow[];
  headline: string;
  note: string;
}

export interface AshtakavargaBhavaChalitaShiftRow {
  planet: SevenPlanetId;
  rashiSignName: string;
  rashiHouse: number;
  rashiOwnBav: number;
  rashiSav: number;
  chalitaHouse: number;
  chalitaEquivalentSignName: string;
  chalitaOwnBav: number;
  chalitaSav: number;
  savDelta: number;
  bavDelta: number;
  reading: string;
}

export interface AshtakavargaBhavaChalitaComparison {
  shiftedCount: number;
  shiftedPlanets: AshtakavargaBhavaChalitaShiftRow[];
  headline: string;
  note: string;
}

export interface AshtakavargaKakshyaNathaRow {
  planet: SevenPlanetId;
  context: 'live_transit' | 'natal_placement';
  signName: string;
  degreeFormatted: string;
  kakshyaLord: AshtakavargaContributorId;
  binduPresent: boolean;
  lordDignity: string;
  lordIsCombust: boolean;
  lordShadbalaRatio: number | null;
  lordNatalInDusthana: boolean;
  lordTransitInDusthana: boolean | null;
  deliveryStatus:
    | 'Full Delivery'
    | 'Diluted (Bindu 1, Weak Lord)'
    | 'Muted (0 Bindu)'
    | 'Quiet (0 Bindu, Weak Lord)';
  reading: string;
}

export interface AshtakavargaKakshyaNathaAudit {
  hasLiveOverlay: boolean;
  rows: AshtakavargaKakshyaNathaRow[];
  dilutedCount: number;
  note: string;
}

export interface AshtakavargaShodhanaVariantRow {
  id: 'bphs' | 'phaladeepika' | 'saravali';
  name: string;
  ruleSummary: string;
  reducedSavTotal: number;
  deltaVsBphs: number;
  pindaByPlanet: Record<SevenPlanetId, number>;
  avgSodhyaPinda: number;
}

export interface AshtakavargaShodhanaVariants {
  variants: AshtakavargaShodhanaVariantRow[];
  maxSpreadSav: number;
  note: string;
}

export interface AshtakavargaNodalProxyRow {
  node: 'Rahu' | 'Ketu';
  natalSignName: string;
  natalHouse: number;
  dispositor: SevenPlanetId;
  coRulerProxy: 'Saturn' | 'Mars';
  natalSav: number;
  dispositorBavAtNatal: number;
  coRulerBavAtNatal: number;
  liveTransitSignName: string | null;
  liveTransitSav: number | null;
  liveDispositorBav: number | null;
  liveCoRulerBav: number | null;
  liveKakshyaLord: AshtakavargaContributorId | null;
  liveDispositorKakshyaBindu: boolean | null;
  liveCoRulerKakshyaBindu: boolean | null;
  reading: string;
}

export interface AshtakavargaNodalOverlay {
  nodes: AshtakavargaNodalProxyRow[];
  note: string;
}

export interface AshtakavargaMicroKakshyaRow {
  planet: 'Sun' | 'Moon';
  context: 'live_transit' | 'natal_placement';
  signName: string;
  degreeInSign: number;
  kakshyaIndex: number; // 0..7
  kakshyaLord: AshtakavargaContributorId;
  currentBindu: boolean;
  nextKakshyaLord: AshtakavargaContributorId;
  nextSignName: string;
  nextBindu: boolean;
  flipType: '0 → 1 (Opening)' | '1 → 0 (Quieting)' | '1 → 1 (Sustained)' | '0 → 0 (Quiet)';
  degToNextBoundary: number;
  estTimeToNext: string;
  reading: string;
}

export interface AshtakavargaKarakaCountingRow {
  id: 'father' | 'mother' | 'siblings' | 'santana' | 'vivaha';
  label: string;
  karakaPlanet: SevenPlanetId;
  countedRule: string;
  targetSignName: string;
  targetBindus: number;
  sodhyaPinda: number | null;
  product: number | null;
  triggerRashiSignName: string | null;
  triggerNakshatraNumber: number | null;
  triggerNakshatraName: string | null;
  trineNakshatraNames: string[];
  liveMatchingTransits: string[];
  reading: string;
}

export interface AshtakavargaModalityQuad {
  id: 'kendra' | 'panapara' | 'apoklima';
  label: string;
  houses: [number, number, number, number];
  signs: [string, string, string, string];
  savSum: number;
  sharePct: number;
  rank: number;
  theme: string;
  reading: string;
}

export interface AshtakavargaMargaRow {
  id: 'ashtama_8' | 'dhaiya_4' | 'rising_12' | 'peak_1' | 'setting_2';
  label: string;
  signName: string;
  houseFromMoon: number;
  saturnBav: number;
  moonBav: number;
  combinedBav: number; // max 16
  savBindus: number;
  outcome: 'Restructuring with Payoff' | 'Steady Discipline' | 'Extra Pacing Advised';
  isActiveNow: boolean;
  reading: string;
}

export interface AshtakavargaConjunctionWinnerRow {
  context: 'natal_conjunction' | 'natal_combustion' | 'live_conjunction';
  planetA: SevenPlanetId;
  planetB: SevenPlanetId;
  signName: string;
  separationDeg: number;
  bavA: number;
  bavB: number;
  dominantPlanet: SevenPlanetId | 'Tie';
  reading: string;
}

export interface AshtakavargaPakaLagnaRow {
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  savBindus: number;
  lagnaLordBav: number;
  band: 'Peak Momentum' | 'Steady' | 'Conservation / Pacing';
  isNatalPosition: boolean;
  isLiveTransit: boolean;
}

export interface AshtakavargaPakaLagnaAnalysis {
  lagnaLord: SevenPlanetId;
  natalSignName: string;
  liveSignName: string | null;
  liveSav: number | null;
  liveBand: 'Peak Momentum' | 'Steady' | 'Conservation / Pacing' | null;
  peakSigns: string[];
  pacingSigns: string[];
  signs: AshtakavargaPakaLagnaRow[];
  summary: string;
}

export interface AshtakavargaMediniLens {
  hasLiveTransits: boolean;
  macroBias: 'Expansion / Constructive' | 'Consolidation / Mixed' | 'Caution / Defensive';
  jupiterSignName: string | null;
  jupiterSav: number | null;
  saturnSignName: string | null;
  saturnSav: number | null;
  mercuryKakshyaFlip: string | null;
  sunKakshyaFlip: string | null;
  summary: string;
  disclaimer: string;
}

export interface AshtakavargaSpecializedTechniques {
  microKakshyaTiming: AshtakavargaMicroKakshyaRow[];
  karakaCounting: AshtakavargaKarakaCountingRow[];
  modalityQuads: AshtakavargaModalityQuad[];
  modalityTotal: number;
  ashtakavargaMarga: AshtakavargaMargaRow[];
  conjunctionFilter: AshtakavargaConjunctionWinnerRow[];
  pakaLagna: AshtakavargaPakaLagnaAnalysis;
  mediniLens: AshtakavargaMediniLens;
  note: string;
}

export interface AshtakavargaRareConcepts {
  navamshaAv: AshtakavargaNavamshaAnalysis;
  bhavaChalitaCompare: AshtakavargaBhavaChalitaComparison;
  kakshyaNathaAudit: AshtakavargaKakshyaNathaAudit;
  shodhanaVariants: AshtakavargaShodhanaVariants;
  nodalOverlay: AshtakavargaNodalOverlay;
  specialized: AshtakavargaSpecializedTechniques;
}

export interface AshtakavargaMahanibandhaReadings {
  pairedBhavas: AshtakavargaPairedBhavaReading[];
  grahaBinduPhala: AshtakavargaGrahaBinduPhala[];
  pindaTriggers: AshtakavargaPindaTriggerRow[];
  sadeSatiHeadline: string;
  sadeSatiPhases: AshtakavargaSadeSatiPhaseRow[];
  activeSaturnPhaseLabel: string | null;
  directions: AshtakavargaDirectionQuarter[];
  strongestDirection: 'East' | 'South' | 'West' | 'North';
  directionalSummary: string;
  samudaya: AshtakavargaSamudayaAnalysis;
  lagnaBav: AshtakavargaLagnaBavAnalysis;
  chhidraPoorna: AshtakavargaChhidraPoornaAnalysis;
  gunakaraBreakdown: AshtakavargaGunakaraAnalysis;
  kakshyaYogaPinda: AshtakavargaKakshyaYogaPindaAnalysis;
  vayavya: AshtakavargaVayavyaAnalysis;
  prasna: AshtakavargaPrasnaAnalysis;
  houseContributors: AshtakavargaHouseContributorDiagnostic[];
  varshaphalaOverlay: AshtakavargaVarshaphalaOverlay;
  rareConcepts: AshtakavargaRareConcepts;
  headline: string;
  citation: string;
}

// ----------------------------------------------------------------------------
// ASHTAKAVARGA MAHANIBANDHA — EXTENDED TECHNIQUES
// (PAV, BAV+SAV confluence, balancing groups, zero-bindu, remedies,
//  and the forward dasha × high-bindu transit trigger scanner)
// ----------------------------------------------------------------------------

export type AshtakavargaContributorId = SevenPlanetId | 'Lagna';

export interface AshtakavargaPavRow {
  contributor: AshtakavargaContributorId;
  bindusBySign: number[];
  total: number;
}

export interface AshtakavargaPavMatrix {
  planet: SevenPlanetId;
  rows: AshtakavargaPavRow[];
  columnTotals: number[]; // column sums must equal the planet's Bhinna Ashtakavarga
  grandTotal: number;
  signNames: string[];
  checksumMatchesBav: boolean;
}

export interface AshtakavargaPavAnalysis {
  contributorOrder: AshtakavargaContributorId[];
  signNames: string[];
  byPlanet: Record<SevenPlanetId, AshtakavargaPavMatrix>;
  note: string;
  citation: string;
}

export type AshtakavargaBavBand = 'High (5+)' | 'Medium (3–4)' | 'Low (0–2)';
export type AshtakavargaConfluenceBand =
  | 'Peak Confluence'
  | 'Supported'
  | 'Mixed'
  | 'Low / Muted';

export interface AshtakavargaConfluenceRow {
  planet: SevenPlanetId;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  bavBindus: number;
  savBindus: number;
  bavBand: AshtakavargaBavBand;
  savBand: AshtakavargaSavBand;
  band: AshtakavargaConfluenceBand;
  score: number; // 0..100 relative heuristic index, not a probability
  note: string;
}

export interface AshtakavargaConfluenceAnalysis {
  natal: AshtakavargaConfluenceRow[];
  liveTransit: AshtakavargaConfluenceRow[];
  natalPeakCount: number;
  natalSupportedCount: number;
  livePeakCount: number;
  liveSupportedCount: number;
  headline: string;
  note: string;
  citation: string;
}

export type AshtakavargaBalancingGroupId = 'Bandhuka' | 'Sevaka' | 'Poshaka' | 'Ghataka';
export type AshtakavargaPurushartha = 'Dharma' | 'Artha' | 'Kama' | 'Moksha';
export type AshtakavargaBalancingGroupStatus =
  | 'Dominant'
  | 'Supportive'
  | 'Mixed'
  | 'Lean'
  | 'Watchful'
  | 'Protective';

export interface AshtakavargaBalancingGroupHouse {
  house: number;
  signIndex: number;
  signName: string;
  savBindus: number;
}

export interface AshtakavargaBalancingGroup {
  id: AshtakavargaBalancingGroupId;
  sanskritMeaning: string;
  purushartha: AshtakavargaPurushartha;
  houses: [number, number, number];
  signNames: string[];
  houseBindus: AshtakavargaBalancingGroupHouse[];
  binduSum: number;
  sharePct: number;
  rank: number; // 1 = highest bindu sum among the four groups
  classicalPriority: 1 | 2 | 3 | 4; // classical order: Poshaka > Bandhuka > Sevaka > Ghataka
  status: AshtakavargaBalancingGroupStatus;
  classicalNote: string;
  interpretation: string;
}

export interface AshtakavargaBalancingAnalysis {
  groups: AshtakavargaBalancingGroup[];
  total: number;
  meanPerGroup: number;
  balanceSpread: number;
  balanceIndex: number; // 0..100 relative evenness index, not a probability
  balanceBand: 'Well Balanced' | 'Moderately Balanced' | 'Concentrated';
  strongestGroup: AshtakavargaBalancingGroupId;
  weakestGroup: AshtakavargaBalancingGroupId;
  classicalOrderNote: string;
  headline: string;
  interpretation: string;
  citation: string;
}

export interface AshtakavargaZeroBinduCell {
  planet: SevenPlanetId;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  natalOccupants: PlanetId[];
  isOwnNatalSign: boolean;
  note: string;
}

export interface AshtakavargaZeroBinduTransitTrigger {
  transitPlanet: PlanetId;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  zeroBinduPlanets: SevenPlanetId[];
  natalOccupants: PlanetId[];
  isLive: boolean;
  sourceDateIso: string | null;
  note: string;
}

export interface AshtakavargaZeroBinduSecondaryTrigger {
  transitPlanet: PlanetId;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  relationType: 'owned_sign' | 'occupied_sign' | 'owned_and_occupied';
  affectedPlanets: SevenPlanetId[];
  zeroBinduTargetSigns: string[];
  isLive: boolean;
  sourceDateIso: string | null;
  note: string;
}

export interface AshtakavargaZeroBinduAnalysis {
  cells: AshtakavargaZeroBinduCell[];
  zeroSignIndicesByPlanet: Record<SevenPlanetId, number[]>;
  zeroSignIndices: number[];
  activeTransitTriggers: AshtakavargaZeroBinduTransitTrigger[];
  secondaryTransitTriggers: AshtakavargaZeroBinduSecondaryTrigger[];
  natalContextNotes: string[];
  headline: string;
  interpretation: string;
  vigilanceNote: string;
  citation: string;
}

export type AshtakavargaRemedyPriority = 'High' | 'Moderate' | 'Maintenance';

export interface AshtakavargaRemedialFocusEntry {
  planet: SevenPlanetId;
  priority: AshtakavargaRemedyPriority;
  priorityScore: number; // 0..100 relative focus index, not a probability
  reasons: string[];
  flaggedHouses: number[];
  flaggedHouseSigns: string[];
  zeroBinduSigns: string[];
  sodhyaPinda: number | null;
  pindaRank: number | null;
  planetStrengthBand: AshtakavargaPlanetBand | null;
  headline: string;
  rationale: string;
  remedies: EthicalRemedyItem[];
  citation: string;
}

export interface AshtakavargaRemedialFocusAnalysis {
  entries: AshtakavargaRemedialFocusEntry[];
  focusPlanets: SevenPlanetId[];
  headline: string;
  summary: string;
  ethicsNote: string;
  citation: string;
}

export type AshtakavargaForwardHorizonMonths = 6 | 12 | 24;

export interface AshtakavargaForwardTransitSample {
  dateIso: string;
  planets: Record<
    PlanetId,
    {
      longitude: number;
      signIndex: number;
      speedLongitude: number;
    }
  >;
}

export interface AshtakavargaForwardPeakTransit {
  planet: PlanetId;
  signIndex: number;
  signName: string;
  houseFromLagna: number;
  bavBindus: number | null;
  savBindus: number;
  confluenceBand: AshtakavargaConfluenceBand;
  isSlowMover: boolean;
  isDashaRelevant: boolean;
  gocharaVerdict: 'Favorable' | 'Neutral' | 'Challenging';
}

export type AshtakavargaForwardWindowBand = 'Peak Trigger' | 'Supported Trigger';

export interface AshtakavargaForwardTriggerWindow {
  id: string;
  startDateIso: string;
  endDateIso: string;
  peakDateIso: string;
  durationDays: number;
  score: number; // 0..100 relative heuristic index, not a probability
  band: AshtakavargaForwardWindowBand;
  headline: string;
  dashaLabel: string;
  mahaLord: string | null;
  antarLord: string | null;
  pratyantarLord: string | null;
  activeDashaPlanets: SevenPlanetId[];
  peakTransits: AshtakavargaForwardPeakTransit[];
  dashaAlignmentCount: number;
  highBinduTransitCount: number;
  slowMoverSupport: boolean;
  zeroBinduWarning: string | null;
  interpretation: string;
  guidance: string;
  evidence: string[];
}

export interface AshtakavargaForwardTriggerReport {
  startDateIso: string;
  endDateIso: string;
  horizonMonths: AshtakavargaForwardHorizonMonths;
  cadenceDays: number;
  sampleCount: number;
  thresholdsNote: string;
  windows: AshtakavargaForwardTriggerWindow[];
  peakWindows: AshtakavargaForwardTriggerWindow[];
  bestWindow: AshtakavargaForwardTriggerWindow | null;
  headline: string;
  summary: string;
  methodologyNote: string;
  disclaimer: string;
  citations: string[];
}

export type IshtaKashtaVerdict = 'Benefic-Yielding' | 'Balanced' | 'Friction-Prone';

export interface ShadbalaPlanetRow {
  planet: SevenPlanetId;
  sthanaBala: number;
  digBala: number;
  kalaBala: number;
  cheshtaBala: number;
  naisargikaBala: number;
  drikBala: number;
  totalVirupas: number;
  totalRupas: number;
  requiredRupas: number;
  ratio: number;
  meetsMinimum: boolean;
  rank: number;
  uchchaBala?: number; // 0..60 virupas (BPHS Ch. 27)
  ishtaPhala?: number; // 0..60 virupas = sqrt(uchchaBala * cheshtaBala)
  kashtaPhala?: number; // 0..60 virupas = sqrt((60 - uchchaBala) * (60 - cheshtaBala))
  netIshtaKashta?: number; // ishtaPhala - kashtaPhala (-60..+60)
  ishtaVerdict?: IshtaKashtaVerdict;
}

export interface BhavaBalaRow {
  house: number; // 1..12
  signIndex: number;
  signName: string;
  lord: SevenPlanetId;
  bhavadhipatiBala: number; // virupas (Shadbala of house lord)
  bhavaDigbala: number; // 0..60 virupas (sign-nature directional strength)
  bhavaDrishtiBala: number; // virupas (net planetary aspects onto bhava cusp)
  totalVirupas: number;
  totalRupas: number;
  rank: number; // 1 = strongest house
  strengthBand: 'Strong' | 'Moderate' | 'Weak';
  note: string;
}

export interface PlanetaryAvasthaRow {
  planet: PlanetId;
  baladi: 'Bala (Infant)' | 'Kumara (Adolescent)' | 'Yuva (Youthful)' | 'Vriddha (Aged)' | 'Mrita (Dormant)';
  baladiYield: string;
  jagradadi: 'Jagrat (Awake)' | 'Swapna (Dreaming)' | 'Sushupti (Sleeping)';
  deeptadi: string;
  lajjitadi?: string;
  sayanadi?: string;
  sayanadiTone?: 'Supportive' | 'Balanced' | 'Restful / Cautious';
  citation: string;
}

export interface SpecialPointInfo {
  id: string;
  name: string;
  category: 'Special Lagna' | 'Aprakasha Upagraha' | 'Time Upagraha';
  longitude: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  nakshatraIndex?: number;
  nakshatraName?: string;
  nakshatraLord?: PlanetId;
  pada?: number;
  wholeSignHouse: number;
  note: string;
  citation: string;
}

export interface YogaResult {
  id: string;
  name: string;
  category:
    | 'Pancha Mahapurusha'
    | 'Raja Yoga'
    | 'Dhana Yoga'
    | 'Lunar Yoga'
    | 'Solar Yoga'
    | 'Prominent Combination'
    | 'Viparita / Cancellation'
    | 'Dosha / Caution';
  isPresent: boolean;
  involvedPlanets: PlanetId[];
  housesInvolved: number[];
  conditionSummary: string;
  effectSummary: string;
  strengthNote: string;
  citation: string;
}

export interface SensitivitySample {
  offsetMinutes: number;
  shiftedLocalTime: string;
  lagnaSignName: string;
  lagnaDegreeFormatted: string;
  lagnaSignChanged: boolean;
  navamshaLagnaSignName: string;
  navamshaLagnaChanged: boolean;
  moonNakshatraPada: string;
  moonPadaChanged: boolean;
  bhavaShifts: string[];
  dashaBalanceDeltaDays: number;
  anyCriticalFlip: boolean;
}

export interface SensitivityReport {
  uncertaintyMinutes: number;
  verdict: 'Stable' | 'Moderate sensitivity' | 'High boundary sensitivity';
  summary: string;
  lagnaNextBoundaryMinutes: number | null;
  lagnaPrevBoundaryMinutes: number | null;
  navamshaNextBoundaryMinutes: number | null;
  navamshaPrevBoundaryMinutes: number | null;
  nodeModeDiscrepancy: string | null;
  d150BoundaryNote?: string;
  samples: SensitivitySample[];
}

export type TaraNature = 'Auspicious' | 'Sensitive' | 'Watchful';

export interface TaraNakshatraSlot {
  paryaya: 1 | 2 | 3;
  paryayaLabel: 'Janma (1–9)' | 'Anujanma (10–18)' | 'Trijanma (19–27)';
  countFromJanma: number; // 1..27
  nakshatraIndex: number; // 0..26
  nakshatraName: string;
  nakshatraLord: PlanetId;
  specialTag: string | null;
  natalPlanets: PlanetId[];
  hasLagna: boolean;
}

export interface TaraChakraRow {
  taraNumber: number; // 1..9
  name: string;
  sanskritName: string;
  englishGloss: string;
  nature: TaraNature;
  vimshottariLord: PlanetId;
  slots: [TaraNakshatraSlot, TaraNakshatraSlot, TaraNakshatraSlot];
  natalPlanetsInTara: PlanetId[];
  hasLagna: boolean;
  significance: string;
  predictionGuidance: string;
}

export interface PlanetTaraSummary {
  planet: PlanetId;
  nakshatraName: string;
  countFromJanma: number; // 1..27
  taraNumber: number; // 1..9
  taraName: string;
  paryaya: 1 | 2 | 3;
  nature: TaraNature;
  dashaTaraNumber: number; // 1..9 for Vimshottari lord
  dashaTaraName: string;
  dashaTaraNature: TaraNature;
  plainSummary: string;
}

export type SensitiveZoneId =
  | 'drekkana_22'
  | 'navamsha_55'
  | 'navamsha_64'
  | 'navamsha_73'
  | 'navamsha_88'
  | 'navamsha_108';

export interface SensitiveDivisionalPoint {
  id: SensitiveZoneId;
  name: string;
  sanskritName: string;
  referenceBasis: 'Lagna' | 'Moon';
  offsetDegrees: number; // 180, 210, 240, 290, or 356.67
  houseOffsetFromRef: number; // 7, 8, 9, 10/11, 12/1
  bandStartLon: number;
  bandEndLon: number;
  zodiacSignIndex: number;
  zodiacSignName: string;
  degreeBandFormatted: string; // e.g. "10° 00' – 20° 00'"
  nakshatraName?: string;
  nakshatraLord?: PlanetId;
  pada?: number;
  nakshatraPadaLabel?: string;
  nakshatraBandSpanLabel?: string;
  partIndex: number; // 1..3 for D3, 1..9 for D9
  partLabel: string;
  divisionalChart: 'D3' | 'D9';
  divisionalSignIndex: number;
  divisionalSignName: string;
  divisionalHouseFromRef: number; // 8 for D3, 7 for 55th, 4 for 64th/88th, 1 for 73rd, 12 for 108th
  primaryLord: PlanetId;
  primaryLordHouse: number;
  primaryLordDignity: DignityLevel;
  rashiLord: PlanetId;
  rashiLordHouse: number;
  rashiLordDignity: DignityLevel;
  planetsInExactBand: PlanetId[];
  planetsInDivisionalSign: PlanetId[];
  tone:
    | 'Watchful / Transformative'
    | 'Dharmic / Turning Point'
    | 'Mirror / Partnership & Vitality'
    | 'Karmic Closure / Exit';
  significance: string;
  predictionImpact: string;
  plainEnglishNote: string;
  citation: string;
}

export type FixedZodiacPointType =
  | 'Pushkara Navamsha'
  | 'Pushkara Bhaga'
  | 'Mrityu Bhaga'
  | 'Gandanta'
  | 'Vargottama';

export interface FixedZodiacHit {
  pointType: FixedZodiacPointType;
  target: PlanetId | 'Lagna';
  signIndex: number;
  signName: string;
  degreeInSign: number;
  degreeFormatted: string;
  referenceDegree?: number;
  orbDeg?: number;
  subLabel: string;
  tone: 'Supportive' | 'Watchful' | 'Transformative';
  significance: string;
  plainEnglishNote: string;
}

export type SpecialNakshatraCount = 10 | 16 | 18 | 22 | 25 | 27;

export interface SpecialNakshatraEntry {
  countFromMoon: SpecialNakshatraCount;
  name: 'Karma' | 'Sanghatika' | 'Samudayika' | 'Vainashika' | 'Manasa' | 'Abhisheka';
  title: string;
  nakshatraIndex: number;
  nakshatraName: string;
  nakshatraLord: PlanetId;
  signSpan: string;
  taraNumber: number;
  taraName: string;
  cycleNumber: 2 | 3;
  taraPositionNote: string;
  signFromMoonLabel: string;
  natalPlanets: PlanetId[];
  hasLagna: boolean;
  tone: 'Supportive' | 'Turning Point' | 'Watchful';
  significance: string;
  transitRule: string;
  plainEnglishNote: string;
}

export interface BhriguBinduDetail {
  longitude: number;
  signIndex: number;
  signName: string;
  degreeInSign: number;
  degreeFormatted: string;
  houseFromLagna: number;
  nakshatraIndex: number;
  nakshatraName: string;
  pada: number;
  oppositeSignIndex: number;
  oppositeSignName: string;
  natalPlanetsNear: PlanetId[];
  houseThemePlain: string;
  transitRule: string;
}

export interface YogiAvayogiDetail {
  yogiLongitude: number;
  yogiSignIndex: number;
  yogiSignName: string;
  yogiDegreeFormatted: string;
  yogiNakshatraIndex: number;
  yogiNakshatraName: string;
  yogiPada?: number;
  yogiPlanet: PlanetId;
  duplicateYogi: PlanetId;
  yogiHouseFromLagna: number;
  avayogiLongitude: number;
  avayogiSignIndex: number;
  avayogiSignName: string;
  avayogiDegreeFormatted: string;
  avayogiNakshatraIndex: number;
  avayogiNakshatraName: string;
  avayogiPada?: number;
  avayogiPlanet: PlanetId;
  avayogiHouseFromLagna: number;
  natalPlanetsInYogiNak: PlanetId[];
  natalPlanetsInAvayogiNak: PlanetId[];
  plainEnglishSummary: string;
}

export type SpecialDrekkanaType = 'Sarpa' | 'Ayudha' | 'Nigada' | 'Pakshi';

export interface SpecialDrekkanaPlacement {
  target: PlanetId | 'Lagna';
  longitude?: number;
  signIndex: number;
  signName: string;
  decanate: 1 | 2 | 3;
  degreeFormatted: string;
  nakshatraIndex?: number;
  nakshatraName?: string;
  pada?: number;
  categories: SpecialDrekkanaType[];
  summary: string;
  dashaColoring: string;
  plainEnglishNote: string;
}

export interface ZodiacSpecialPointsBundle {
  fixedZodiacHits: FixedZodiacHit[];
  pushkaraNavamshaTargets: Array<PlanetId | 'Lagna'>;
  pushkaraBhagaTargets: Array<PlanetId | 'Lagna'>;
  mrityuBhagaTargets: Array<PlanetId | 'Lagna'>;
  gandantaTargets: Array<PlanetId | 'Lagna'>;
  vargottamaTargets: Array<PlanetId | 'Lagna'>;
  specialNakshatras: SpecialNakshatraEntry[];
  bhriguBindu: BhriguBinduDetail;
  yogiAvayogi: YogiAvayogiDetail;
  specialDrekkanas: SpecialDrekkanaPlacement[];
  keyPlainHighlights: string[];
  citation: string;
}

export interface SpecialNakshatraTransitMeta {
  countFromMoon: SpecialNakshatraCount;
  nakshatraName: string;
  taraPositionNote: string;
  speedTier: 'Slow Mover (Sets the Stage)' | 'Fast Mover (Exact Date-Trigger)';
  durationHint: string;
  isDashaLordMultiplied: boolean;
  isPriorityDashaStar: boolean;
  bavBindus: number | null;
  savBindus: number | null;
  ashtakavargaVerdict: string;
  pairedSlowMovers: string[];
}

export interface DashaSpecialPointSignal {
  id: string;
  category:
    | 'Fixed Segment (Natal)'
    | 'Fixed Segment (Transit)'
    | 'Special Nakshatra Transit'
    | 'Bhrigu Bindu Transit'
    | 'Yogi / Avayogi'
    | 'Special Drekkana';
  label: string;
  planet: PlanetId;
  roleTag: string;
  tone: 'Supportive' | 'Turning Point' | 'Watchful';
  headline: string;
  detail: string;
  plainAdvice: string;
  scoreDelta: number;
  windowStartIso?: string;
  windowEndIso?: string;
  peakDateIso?: string;
  durationDays?: number;
  windowLabel?: string;
  specialNakshatraMeta?: SpecialNakshatraTransitMeta;
}

export interface TaraAndSensitivePointsResult {
  janmaNakshatraIndex: number;
  janmaNakshatraName: string;
  janmaNakshatraLord: PlanetId;
  lagnaTaraNumber: number;
  lagnaTaraName: string;
  lagnaTaraNature: TaraNature;
  taraRows: TaraChakraRow[];
  planetTaraMap: Record<PlanetId, PlanetTaraSummary>;
  drekkana22FromLagna: SensitiveDivisionalPoint;
  drekkana22FromMoon: SensitiveDivisionalPoint;
  navamsha55FromLagna: SensitiveDivisionalPoint;
  navamsha55FromMoon: SensitiveDivisionalPoint;
  navamsha64FromMoon: SensitiveDivisionalPoint;
  navamsha64FromLagna: SensitiveDivisionalPoint;
  navamsha73FromLagna: SensitiveDivisionalPoint;
  navamsha73FromMoon: SensitiveDivisionalPoint;
  navamsha88FromLagna: SensitiveDivisionalPoint;
  navamsha88FromMoon: SensitiveDivisionalPoint;
  navamsha108FromLagna: SensitiveDivisionalPoint;
  navamsha108FromMoon: SensitiveDivisionalPoint;
  zodiacSpecialPoints?: ZodiacSpecialPointsBundle;
  keyPredictiveTakeaways: string[];
  citation: string;
}
export type SensitiveTransitSeverity =
  | 'Severe Warning'
  | 'High Alert'
  | 'Sharp Turning Point'
  | 'Disruptive Bhagyodaya'
  | 'Bhagyodaya Trigger';

export interface DashaLordBhagyodayaMeta {
  functionalRole:
    | 'Yogakaraka'
    | 'Functional Benefic'
    | 'Mixed / Neutral'
    | 'Functional Malefic (6/8/12)';
  d9Dignity: 'Exalted' | 'Own Sign' | 'Debilitated' | 'Neutral';
  isDebilitatedInD1OrD9: boolean;
  isWaxingMoon?: boolean;
  transitSpeedTier: 'Slow Sustained Phase' | 'Fast Precision Date-Trigger';
  bavBindus: number | null;
  savBindus: number | null;
  ashtakavargaSupport:
    | 'Amplified (Strong BAV & SAV)'
    | 'Moderate Support'
    | 'Muted / Heavy Effort (Low Bindus)'
    | 'Not Provided';
}

export interface DashaLordPressurePointMeta {
  dashaSynchronized: boolean;
  dashaSyncNote: string;
  bavBindus: number | null;
  savBindus: number | null;
  ashtakavargaFilter:
    | 'Cushioned / Maximized (4+ BAV)'
    | 'Moderate (3 BAV)'
    | 'Sharpened Friction (0–2 BAV)'
    | 'SAV-Based Support'
    | 'Not Provided';
  retrogradeLoopNote: string | null;
}

export interface DashaLordSensitiveTransitHit {
  id: string;
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha' | 'Slow-Mover Transit';
  planet: PlanetId;
  zoneId: SensitiveZoneId;
  zoneName: string;
  referenceBasis: 'Lagna' | 'Moon';
  bandZodiacSign: string;
  bandDegreeRange: string;
  divisionalSignName: string;
  divisionalChart: 'D3' | 'D9';
  transitSignName: string;
  transitDegreeFormatted: string;
  isRetrograde: boolean;
  isAlsoNatalLordOfZone: boolean;
  natalHousesRuled: number[];
  natalHouseOccupied: number;
  natalDignity: DignityLevel;
  severity: SensitiveTransitSeverity;
  bhagyodayaMeta?: DashaLordBhagyodayaMeta;
  pressurePointMeta?: DashaLordPressurePointMeta;
  headline: string;
  bluntPrediction: string;
  domainImpacts: {
    healthAndBody: string;
    careerAndMoney: string;
    relationshipsAndMind: string;
  };
  hardActionAdvice: string;
}

export interface DashaLordTransitStatusRow {
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
  planet: PlanetId;
  transitSignName: string;
  transitDegreeFormatted: string;
  isRetrograde: boolean;
  activeHits: DashaLordSensitiveTransitHit[];
  nearestZoneLabel: string;
  nearestDistanceDeg: number;
}

export interface DashaPeriodSensitiveTransitWindow {
  id: string;
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
  planet: PlanetId;
  zoneId: SensitiveZoneId;
  zoneName: string;
  referenceBasis: 'Lagna' | 'Moon';
  startDateIso: string;
  endDateIso: string;
  peakDateIso: string;
  durationDays: number;
  hasRetrogradePass: boolean;
  passCount?: number;
  isThreeActRetroLoop?: boolean;
  severity: SensitiveTransitSeverity;
  bandLabel: string;
  bluntBrief: string;
}

export interface DashaSensitivePointsEvaluation {
  mdTaraName: string;
  mdTaraNature: TaraNature;
  adTaraName: string | null;
  adTaraNature: TaraNature | null;
  pdTaraName?: string | null;
  pdTaraNature?: TaraNature | null;
  sdTaraName?: string | null;
  sdTaraNature?: TaraNature | null;
  activeTriggers: Array<{
    pointLabel: string;
    triggerType: 'Dasha Lord' | 'Natal Occupant' | 'Transit Contact';
    planet: PlanetId;
    tone: 'Supportive' | 'Dharmic Pivot' | 'Watchful';
    note: string;
  }>;
  dashaLordLiveStatuses: DashaLordTransitStatusRow[];
  dashaLordActiveHits: DashaLordSensitiveTransitHit[];
  backgroundSlowMoverHits?: DashaLordSensitiveTransitHit[];
  periodTransitHitWindows: DashaPeriodSensitiveTransitWindow[];
  specialPointSignals?: DashaSpecialPointSignal[];
  periodScanNote: string | null;
  bluntVerdictBanner: string | null;
  scoreDelta: number;
  summary: string;
}

export interface Phase2ParashariBundle {
  vargas: Record<VargaId, VargaChartData>;
  vargaVariant: VargaVariant;
  gulikaMode: GulikaMode;
  vimshopaka: VimshopakaPlanetRow[];
  ashtakavarga: AshtakavargaResult;
  shadbala: ShadbalaPlanetRow[];
  bhavaBala?: BhavaBalaRow[];
  bhavaSandhi?: BhavaSandhiReport;
  avasthas: PlanetaryAvasthaRow[];
  specialLagnas: SpecialPointInfo[];
  upagrahas: SpecialPointInfo[];
  yogas: YogaResult[];
  multiDasha: MultiDashaBundle;
  sensitivePoints?: TaraAndSensitivePointsResult;
  sunriseLocalIso: string;
  sunsetLocalIso: string;
  isDayBirth: boolean;
}

export interface JaiminiCharaKaraka {
  code: 'AK' | 'AmK' | 'BK' | 'MK' | 'PiK' | 'PK' | 'GK' | 'DK';
  title: string;
  signification: string;
  planet: PlanetId;
  signIndex: number;
  signName: string;
  navamshaSignIndex: number;
  navamshaSignName: string;
  rawDegreeInSign: number;
  effectiveDegree: number;
  effectiveDegreeFormatted: string;
  note: string;
  tieBreakNote?: string | null;
  sthiraKarakaSubstitute?: PlanetId | null;
}

export interface JaiminiArudhaPada {
  house: number;
  code: string;
  name: string;
  houseSignIndex: number;
  houseSignName: string;
  lord: PlanetId;
  lordSelectionNote: string;
  lordSignIndex: number;
  lordSignName: string;
  distanceSigns: number;
  padaSignIndex: number;
  padaSignName: string;
  padaHouseFromLagna: number;
  occupants: PlanetId[];
  exceptionApplied: boolean;
  exceptionNote: string | null;
}

export interface JaiminiArgalaEntry {
  argalaHouseOffset: number;
  argalaSignIndex: number;
  argalaSignName: string;
  argalaPlanets: PlanetId[];
  obstructionHouseOffset: number | null;
  obstructionSignIndex: number | null;
  obstructionSignName: string | null;
  obstructionPlanets: PlanetId[];
  argalaType:
    | 'Primary (Dhana)'
    | 'Primary (Sukha)'
    | 'Primary (Labha)'
    | 'Secondary (Putra)'
    | 'Special Malefic (Viparita)';
  label: string;
  status: 'Unobstructed' | 'Net Active' | 'Balanced / Neutralized' | 'Obstructed' | 'Inactive';
  verdictNote: string;
  argalaNature?: 'Shubha' | 'Papa' | 'Mixed' | 'None';
  argalaWeight?: number;
  obstructionWeight?: number;
  netWeight?: number;
  dignityNotes?: string[];
}

export interface JaiminiKarakamshaInfo {
  atmakaraka: PlanetId;
  karakamshaSignIndex: number;
  karakamshaSignName: string;
  karakamshaHouseInD1: number;
  planetsInKarakamshaD9: PlanetId[];
  planetsInKarakamshaD1: PlanetId[];
  aspectingPlanetsD1: PlanetId[];
  twelfthFromKarakamshaSignName: string;
  planetsIn12thFromKarakamshaD9: PlanetId[];
  significations: string[];
  citation: string;
}

export interface JaiminiResult {
  karakaScheme: JaiminiKarakaScheme;
  arudhaExceptionMode: ArudhaExceptionMode;
  charaKarakas: JaiminiCharaKaraka[];
  arudhaPadas: JaiminiArudhaPada[];
  karakamsha: JaiminiKarakamshaInfo;
  rashiDrishti: Array<{
    signIndex: number;
    signName: string;
    modality: 'movable' | 'fixed' | 'dual';
    aspectingSigns: string[];
    occupants: PlanetId[];
  }>;
  argalaBySign: Record<number, JaiminiArgalaEntry[]>;
  charaKarakaTieNotes?: string[];
  citation: string;
}

export interface KpCuspRow {
  house: number;
  longitude: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  nakshatraName: string;
  pada: number;
  signLord: PlanetId;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
}

export interface KpPlanetRow {
  id: PlanetId;
  longitude: number;
  isRetrograde: boolean;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  nakshatraName: string;
  pada: number;
  kpHouse: number;
  signLord: PlanetId;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
  ownedHouses: number[];
  starLordHouses: number[];
  ownHouses: number[];
  signifiedHouses: number[];
  nodeAgentNote: string | null;
}

export interface KpHouseSignificatorRow {
  house: number;
  cuspSignName: string;
  cuspSignLord: PlanetId;
  cuspSubLord: PlanetId;
  levelA: PlanetId[];
  levelB: PlanetId[];
  levelC: PlanetId[];
  levelD: PlanetId[];
  allSignificators: PlanetId[];
}

export interface KpResult {
  ayanamsaName: string;
  isKpAyanamsa: boolean;
  ayanamsaNotice: string;
  cusps: KpCuspRow[];
  planets: KpPlanetRow[];
  houseSignificators: KpHouseSignificatorRow[];
  citation: string;
}

export interface KpRulingPlanetsResult {
  queryDate: string;
  queryTime: string;
  placeName: string;
  timezoneLabel: string;
  ayanamsaName: string;
  dayLord: PlanetId;
  lagnaSignName: string;
  lagnaDegreeFormatted: string;
  lagnaSignLord: PlanetId;
  lagnaStarLord: PlanetId;
  lagnaSubLord: PlanetId;
  lagnaSubSubLord?: PlanetId;
  moonSignName: string;
  moonDegreeFormatted: string;
  moonSignLord: PlanetId;
  moonStarLord: PlanetId;
  moonSubLord: PlanetId;
  moonSubSubLord?: PlanetId;
  rankedRulingPlanets: Array<{
    planet: PlanetId;
    count: number;
    score: number;
    sources: string[];
  }>;
  excludedRetrogradePlanets?: PlanetId[];
  excludedRetroStarPlanets?: PlanetId[];
  excludedCombustPlanets?: PlanetId[];
  nodeSubstitutionPlanets?: PlanetId[];
  filteredRulingPlanets?: Array<{
    planet: PlanetId;
    count: number;
    score: number;
    sources: string[];
  }>;
  nodeSubstitutions: string[];
  citation: string;
}

export interface TajikaPanchadhikariRow {
  office: string;
  planet: SevenPlanetId;
  varshaHouse: number;
  varshaSignName: string;
  aspectsVarshaLagna: boolean;
  aspectType: string;
  panchaVargiyaBala: number;
  isVarsheshwara: boolean;
}

export interface TajikaSahamRow {
  name: string;
  domain: string;
  longitude: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  varshaHouse: number;
  lord: PlanetId;
  formulaUsed: string;
}

export interface TajikaAspectRow {
  planetA: PlanetId;
  planetB: PlanetId;
  aspectKind: 'Conjunction' | 'Sextile' | 'Square' | 'Trine' | 'Opposition' | 'None';
  nature: 'Friendly' | 'Inimical' | 'Neutral';
  degreeGap: number;
  allowedOrb: number;
  state: 'Applying (Ithasala)' | 'Separating (Easarapha)';
}

export interface TajikaYogaRow {
  name: string;
  type:
    | 'Ithasala'
    | 'Easarapha'
    | 'Kamboola'
    | 'Nakta'
    | 'Yamaya'
    | 'Ikkabala'
    | 'Induvara'
    | 'Manau'
    | 'Radda'
    | 'Tambira'
    | 'Kuttha'
    | 'Durapha'
    | 'Duhphali Kuttha';
  planets: PlanetId[];
  housesConnected: number[];
  summary: string;
  plainMeaning: string;
  activatedWindows: string[];
  verdict: 'Favorable' | 'Mixed' | 'Challenging';
  citation: string;
}

export interface TajikaMuddaAntardasha {
  lord: PlanetId;
  startDateIso: string;
  endDateIso: string;
  durationDays: number;
  isActiveNow: boolean;
  focusNote: string;
}

export interface TajikaMuddaPeriod {
  lord: PlanetId;
  startDateIso: string;
  endDateIso: string;
  durationDays: number;
  isActiveNow: boolean;
  varshaHouse: number;
  varshaSignName: string;
  panchaVargiyaBala: number | null;
  roles: string[];
  tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution';
  headline: string;
  narrative: string;
  practicalGuidance: string;
  activeYogas: string[];
  activatedSahams: string[];
  antardashas: TajikaMuddaAntardasha[];
  citations: string[];
}

export interface TajikaPillarSummary {
  id: 'lagna' | 'varsheshwara' | 'muntha' | 'yogas';
  title: string;
  verdict: 'Favorable' | 'Supportive' | 'Mixed' | 'Challenging';
  summary: string;
  citation: string;
}

export interface TajikaDomainForecast {
  id: 'career' | 'wealth' | 'relationships' | 'health' | 'learning' | 'home';
  title: string;
  rating: 'Strong' | 'Supportive' | 'Mixed' | 'Caution';
  headline: string;
  detailedReading: string;
  supportingSignals: string[];
  watchOutSignals: string[];
  peakWindows: string[];
  cautionWindows: string[];
  citations: string[];
}

export interface TajikaAnnualReport {
  overallVerdict: 'Favorable' | 'Moderately Favorable' | 'Mixed' | 'Challenging';
  overallScore: number;
  headline: string;
  executiveSummary: string[];
  pillars: TajikaPillarSummary[];
  supportingFactors: string[];
  challengingFactors: string[];
  keyWindows: {
    bestWindows: Array<{ lord: PlanetId; dates: string; reason: string }>;
    sensitiveWindows: Array<{ lord: PlanetId; dates: string; reason: string }>;
  };
  domainForecasts: TajikaDomainForecast[];
  methodologyNote: string;
}

export interface TajikaVarshaphalaResult {
  varshaYear: number;
  completedYears: number;
  solarReturnLocalFormatted: string;
  solarReturnUtcIso: string;
  timezoneLabel: string;
  ayanamsaName: string;
  natalSunLongitude: number;
  returnSunLongitude: number;
  sunReturnPrecisionArcsec: number;
  isVarshaDaytime: boolean;
  varshaAscendant: AscendantInfo;
  varshaPlanets: PlanetPosition[];
  muntha: {
    signIndex: number;
    signName: string;
    sanskritSign: string;
    varshaHouse: number;
    lord: SevenPlanetId;
    quality: 'Favorable' | 'Mixed' | 'Challenging';
    note: string;
  };
  varsheshwara: {
    planet: SevenPlanetId;
    office: string;
    panchaVargiyaBala: number;
    aspectsVarshaLagna: boolean;
    rationale: string;
  };
  panchadhikari: TajikaPanchadhikariRow[];
  panchaVargiyaBalaByPlanet?: Record<SevenPlanetId, number>;
  sahams: TajikaSahamRow[];
  aspects: TajikaAspectRow[];
  yogas: TajikaYogaRow[];
  muddaDasha: TajikaMuddaPeriod[];
  annualReport: TajikaAnnualReport;
  tithiPravesha?: TithiPraveshaResult;
  citation: string;
}

export interface TithiPraveshaCrossCheck {
  agreementLevel: 'Aligned' | 'Partial' | 'Divergent';
  yearLordHarmony: 'Friendly' | 'Neutral' | 'Tense';
  lagnaLink: string;
  sharedThemes: string[];
  divergences: string[];
  summary: string;
}

export interface TithiPraveshaResult {
  varshaYear: number;
  completedYears: number;
  returnLocalFormatted: string;
  returnUtcIso: string;
  nextReturnLocalFormatted?: string;
  nextReturnUtcIso?: string;
  cycleDurationDays?: number;
  timezoneLabel: string;
  ayanamsaName: string;
  natalTithiIndex: number; // 1..30
  natalTithiName: string;
  natalTithiAngleDeg: number; // 0..360
  returnTithiAngleDeg: number;
  precisionArcsec: number;
  natalSolarMonthSign: string;
  vaaraName: string; // Weekday of Tithi Pravesha
  vaaraLord: SevenPlanetId; // Classical Tithi Pravesha Year Lord (Varesha)
  horaLord: SevenPlanetId; // Planetary hour lord at Tithi Pravesha
  isDaytime: boolean;
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  vaaraLordHouse: number;
  vaaraLordSign: string;
  vaaraLordDignity: string;
  tpLagnaFromNatal?: number;
  keyObservations: string[];
  tajikaCrossCheck: TithiPraveshaCrossCheck;
  citation: string;
}

export interface Phase3SystemsBundle {
  jaimini: JaiminiResult;
  kp: KpResult;
}

// --- PHASE 4: NADI/BHRIGU, CHAKRAS & CLASSICAL ANCILLARY SYSTEMS ---

export interface NadiDirectionalTrine {
  direction: 'East (Fire)' | 'South (Earth)' | 'West (Air)' | 'North (Water)';
  signs: string[];
  planets: Array<{
    id: PlanetId;
    signName: string;
    degreeFormatted: string;
    karakaRole: string;
  }>;
  combinationSummary: string;
  lineage: string;
}

export interface NadiCombinationRule {
  id: string;
  title: string;
  lineage: 'Bhrigu Nandi Nadi (R.G. Rao)' | 'Bhrigu Saral Paddhati (Oral/Saptarishis)' | 'Dhruva Nadi (Satyacharya)' | 'Chandra Kala Nadi (Deva Keralam)';
  planets: PlanetId[];
  triggerDetail: string;
  effectSummary: string;
  confidenceNote: string;
  citation: string;
}

export interface BnnJupiterProgressionRow {
  ageRange: string;
  ages: number[];
  signIndex: number;
  signName: string;
  houseFromNatalLagna: number;
  trinalNatalPlanets: PlanetId[];
  adjacentNatalPlanets: PlanetId[];
  themeSummary: string;
}

export interface BhriguBinduInfo {
  longitude: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  nakshatraName: string;
  pada: number;
  houseFromLagna: number;
  oppositeSignName: string;
  methodNote: string;
  transitActivationNote: string;
  citation: string;
}

export interface BnnParivartanaInfo {
  planetA: PlanetId;
  signA: string;
  planetB: PlanetId;
  signB: string;
  effectNote: string;
}

export interface BnnConjunctionChain {
  signName: string;
  orderedPlanets: Array<{ id: PlanetId; degreeFormatted: string }>;
  sequenceSummary: string;
}

export interface BnnKarakaNeighborhood {
  karaka: PlanetId;
  karakaTitle: string;
  signName: string;
  conjunct: PlanetId[];
  secondAhead: PlanetId[];
  twelfthBehind: PlanetId[];
  seventhOpposite: PlanetId[];
  trinalPartners: PlanetId[];
  isEmptyFlanks: boolean;
  summary: string;
}

export interface BnnNatalStructuralSynthesis {
  parivartanas: BnnParivartanaInfo[];
  degreeOrderedChains: BnnConjunctionChain[];
  retrogradeRearReach: Array<{
    planet: PlanetId;
    natalSign: string;
    rearSign: string;
    rearSignPlanets: PlanetId[];
    note: string;
  }>;
  rahuKetuAxisNote: string;
  saturnVocationProfile: string;
  karakaNeighborhoods: BnnKarakaNeighborhood[];
  citation: string;
}

export interface NadiBhriguResult {
  bnnDirectionalTrines: NadiDirectionalTrine[];
  bnnCombinations: NadiCombinationRule[];
  bnnStructural?: BnnNatalStructuralSynthesis;
  jupiterProgression: BnnJupiterProgressionRow[];
  bhriguBindu: BhriguBinduInfo;
  bspRules: NadiCombinationRule[];
  dhruvaChandraKala: {
    lagnaNadiamshaNumber: number;
    lagnaNadiamshaName: string;
    moonNadiamshaNumber: number;
    moonNadiamshaName: string;
    sunNadiamshaNumber: number;
    sunNadiamshaName: string;
    rules: NadiCombinationRule[];
    citation: string;
  };
  lineageDisclaimer: string;
}

export interface SarvatobhadraCell {
  row: number; // 0..8
  col: number; // 0..8
  kind: 'nakshatra' | 'vowel' | 'consonant' | 'rashi' | 'tithi' | 'vara' | 'center';
  label: string;
  subLabel?: string;
  nakshatraIndex28?: number; // 0..27 (with Abhijit = 21)
  rashiIndex?: number; // 0..11
  tithiGroup?: 'Nanda' | 'Bhadra' | 'Jaya' | 'Rikta' | 'Purna';
  varaIndex?: number; // 0..6 (Sun..Sat)
  transitingPlanets: PlanetId[];
  vedhaFrom: Array<{
    planet: PlanetId;
    ray: 'Front (Straight)' | 'Left (Direct)' | 'Right (Retrograde)';
    nature: 'Shubha (Benefic)' | 'Papa (Malefic)';
    isStationary?: boolean;
  }>;
  isNatalHighlight: boolean;
  natalTags: string[];
}

export type SbcPlanetMotionState =
  | 'Stambhana (Stationary)'
  | 'Vakra (Retrograde)'
  | 'Atichara (Accelerated)'
  | 'Sheeghra (Fast)'
  | 'Sama (Normal)'
  | 'Manda (Slow)';

export interface SbcPlanetMotionEntry {
  planet: PlanetId;
  nakshatra28Index: number;
  nakshatra28Name: string;
  speedDegPerDay: number;
  motionState: SbcPlanetMotionState;
  rayWeight: number;
  nature: 'Shubha (Benefic)' | 'Papa (Malefic)';
  natureReason: string;
  activeRaysLabel: string;
  isSlowClimate: boolean;
  isStationary: boolean;
  isRetrograde: boolean;
  impactNote: string;
}

export interface SbcSensitiveStarEval {
  id: string;
  role: string;
  countLabel: string;
  nakshatra28Index: number;
  nakshatra28Name: string;
  lifeDomain: string;
  directOccupants: Array<{
    planet: PlanetId;
    nature: 'Shubha (Benefic)' | 'Papa (Malefic)';
    motionState: SbcPlanetMotionState;
  }>;
  beneficVedha: string[];
  maleficVedha: string[];
  weightedScore: number; // Positive = supportive, negative = challenging
  status: 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear';
  prediction: string;
  advice: string;
}

export interface SbcPairCombination {
  id: string;
  targetLabel: string;
  planets: [PlanetId, PlanetId];
  comboName: string;
  tone: 'Favorable' | 'Mixed' | 'Caution';
  interpretation: string;
}

export interface SbcDomainForecast {
  id: 'career' | 'wealth' | 'health' | 'relationships' | 'mind' | 'reputation';
  domainTitle: string;
  outlook: 'Favorable' | 'Supportive' | 'Mixed' | 'Watchful' | 'Caution';
  weightedScore: number;
  keyTriggers: string[];
  detailedPrediction: string;
  actionAdvice: string;
}

export interface SbcNatalPlanetVedhaRow {
  planet: PlanetId;
  nakshatra28Name: string;
  directOccupants: PlanetId[];
  beneficVedha: string[];
  maleficVedha: string[];
  weightedScore: number;
  status: 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear';
  effectSummary: string;
}

export interface SbcSwaraAnalysis {
  nameSound: string;
  matchedSyllableLabel: string;
  consonantStatus: 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear';
  consonantBenefics: string[];
  consonantMalefics: string[];
  vowelChar: string | null;
  vowelLabel: string | null;
  vowelStatus: 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear';
  vowelBenefics: string[];
  vowelMalefics: string[];
  interpretation: string;
}

export interface SarvatobhadraDeepAnalysis {
  totalWeightedScore: number;
  overallIntensityLabel: 'High Intensity' | 'Elevated' | 'Moderate' | 'Calm';
  planetMotions: SbcPlanetMotionEntry[];
  sensitiveStars: SbcSensitiveStarEval[];
  pairCombinations: SbcPairCombination[];
  domainForecasts: SbcDomainForecast[];
  natalPlanetVedha: SbcNatalPlanetVedhaRow[];
  swaraAnalysis: SbcSwaraAnalysis;
  directOccupationsSummary: string[];
  multiLattaAlerts?: string[];
  trishulaConfirmation?: {
    sunStarName: string;
    cautionStars: string[];
    janmaHit: boolean;
    otherHits: string[];
    summary: string;
  };
  kotaConfirmation?: {
    verdict: 'Well Protected' | 'Mixed Defense' | 'Alert — Malefics Inside Fort';
    kotaSwami: PlanetId;
    kotaPala: PlanetId;
    summary: string;
  };
  cornerPadaVedhas?: Array<{
    planet: PlanetId;
    nature: 'Shubha (Benefic)' | 'Papa (Malefic)';
    nakshatraName: string;
    pada: number;
    cornerVowel: string;
    oppositeCornerVowel: string;
    hitsCenterPurna: boolean;
    diagonalNote: string;
  }>;
  navamshaPadaVedhas?: Array<{
    planet: PlanetId;
    nature: 'Shubha (Benefic)' | 'Papa (Malefic)';
    sourceLabel: string;
    targetLabel: string;
    navamshaSign: string;
    navamshaSignReceivesVedha: boolean;
    hitsNatalExactPada: string | null;
    note: string;
  }>;
}

export type SbcRayMode = '2-ray' | '3-ray' | 'hybrid-3-ray';

export interface SbcSlowMoverSegment {
  planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu';
  nakshatra28Index: number;
  nakshatra28Name: string;
  startDate: string; // YYYY-MM-DD (clamped to scan window start if ongoing earlier)
  endDate: string;   // YYYY-MM-DD (clamped to scan window end if ongoing past)
  startsBeforeWindow: boolean;
  endsAfterWindow: boolean;
  days: number;
  isCurrent: boolean;
  isRetro: boolean;
  nature: 'Shubha (Benefic)' | 'Papa (Malefic)';
  hasStationary: boolean;
  stationaryDates: string[];
  targetsHit: string[];
  sensitiveStarsHit: string[];
}

export interface SbcSlowMoverTimelineResult {
  anchorDate: string;
  windowStartDate: string;
  windowEndDate: string;
  rayMode: SbcRayMode;
  nodeMode: 'true' | 'mean';
  nameSound: string;
  segments: SbcSlowMoverSegment[];
}

export interface SarvatobhadraResult {
  grid: SarvatobhadraCell[][];
  rayMode?: SbcRayMode;
  natalMarkers: {
    janmaNakshatra: string;
    janmaRashi: string;
    janmaTithiGroup: string;
    janmaVara: string;
    nameSound: string;
  };
  stationaryPlanets?: PlanetId[];
  targetVedhaSummary: Array<{
    target: 'Janma Nakshatra' | 'Janma Rashi' | 'Janma Tithi Group' | 'Janma Weekday' | 'Name Sound (Akshara)';
    label: string;
    beneficVedha: string[];
    maleficVedha: string[];
    status: 'Protected (Shubha)' | 'Mixed Vedha' | 'Afflicted (Papa)' | 'Clear';
    netBalance?: number;
    vedhaBhanga?: boolean;
    vedhaBhangaNote?: string;
    climatePlanets?: string[];
    triggerPlanets?: string[];
    hasStambhana?: boolean;
    directOccupants?: PlanetId[];
    weightedScore?: number;
  }>;
  convergence?: {
    beneficCount: number;
    maleficCount: number;
    mixedCount: number;
    clearCount: number;
    rule3of5Triggered: boolean;
    direction: 'Benefic Surge (3+ of 5)' | 'Malefic Pressure (3+ of 5)' | 'Balanced / Watch';
    summary: string;
  };
  deepAnalysis?: SarvatobhadraDeepAnalysis;
  citation: string;
}

export interface SudarshanaHouseRow {
  house: number; // 1..12
  lagnaSign: string;
  lagnaPlanets: PlanetId[];
  chandraSign: string;
  chandraPlanets: PlanetId[];
  suryaSign: string;
  suryaPlanets: PlanetId[];
  activeAges: number[];
}

export interface KotaChakraResult {
  kotaSwami: PlanetId;
  kotaPala: PlanetId;
  zones: Array<{
    zone: 'Stambha (Inner Pillar)' | 'Madhya (Inner Fort)' | 'Prakara (Fort Wall)' | 'Bahya (Exterior)';
    nakshatras: string[];
    transitingPlanets: Array<{ planet: PlanetId; nakshatra: string; nature: 'Benefic' | 'Malefic' }>;
    riskNote: string;
  }>;
  verdict: 'Well Protected' | 'Alert — Malefics Inside Fort' | 'Mixed Defense';
  summary: string;
  citation: string;
}

export interface SanghattaChakraResult {
  janmaNakshatra: string;
  sensitivePoints: Array<{
    offset: number;
    name: string;
    nakshatraName: string;
    transitingPlanets: PlanetId[];
    status: 'Afflicted by Malefic' | 'Supported by Benefic' | 'Clear';
  }>;
  summary: string;
  citation: string;
}

export interface KurmaChakraResult {
  regions: Array<{
    direction: string;
    bodyPart: string;
    nakshatras: string[];
    natalPlanets: PlanetId[];
    transitPlanets: PlanetId[];
  }>;
  citation: string;
}

export interface KalanalaChakraResult {
  sunNakshatra: string;
  spokes: Array<{
    spoke: number;
    nakshatras: string[];
    transitingPlanets: PlanetId[];
    vedhaActive: boolean;
    note: string;
  }>;
  citation: string;
}

export interface ChakrasBundleResult {
  transitDate: string;
  transitTime: string;
  timezoneLabel: string;
  ayanamsaName: string;
  nameSound: string;
  sarvatobhadra: SarvatobhadraResult;
  sudarshana: {
    houses: SudarshanaHouseRow[];
    currentAgeHouse: number;
    currentAge: number;
    citation: string;
  };
  kota: KotaChakraResult;
  sanghatta: SanghattaChakraResult;
  kurma: KurmaChakraResult;
  kalanala: KalanalaChakraResult;
}

export interface LalKitabResult {
  varshaphalAge: number;
  cycleYear: number; // 1..12
  natalHouses: Array<{
    house: number;
    naturalSign: string;
    pakkaGharPlanet: string;
    natalPlanets: PlanetId[];
    varshaShiftedPlanets: PlanetId[];
    houseNature: string;
  }>;
  sleepingPlanets: Array<{
    planet: PlanetId;
    house: number;
    reason: string;
  }>;
  karmicDebts: Array<{
    name: string;
    detected: boolean;
    trigger: string;
    ethicalRemedyNote: string;
  }>;
  citation: string;
}

export interface PanchaPakshiResult {
  birthBird: 'Vulture' | 'Owl' | 'Crow' | 'Cock' | 'Peacock';
  birthPaksha: 'Shukla' | 'Krishna';
  birthNakshatra: string;
  targetDate: string;
  dayYamas: Array<{
    yama: number;
    startLocal: string;
    endLocal: string;
    activity: 'Rule' | 'Eat' | 'Walk' | 'Sleep' | 'Die';
    strength: 'Peak' | 'Good' | 'Neutral' | 'Weak' | 'Avoid';
    isCurrent: boolean;
  }>;
  nightYamas: Array<{
    yama: number;
    startLocal: string;
    endLocal: string;
    activity: 'Rule' | 'Eat' | 'Walk' | 'Sleep' | 'Die';
    strength: 'Peak' | 'Good' | 'Neutral' | 'Weak' | 'Avoid';
    isCurrent: boolean;
  }>;
  citation: string;
}

export interface SwaraNimittaResult {
  vedicWeekday: string;
  paksha: 'Shukla' | 'Krishna';
  sunriseSwara: 'Ida (Left / Lunar)' | 'Pingala (Right / Solar)';
  currentEstimatedSwara: 'Ida (Left / Lunar)' | 'Pingala (Right / Solar)';
  currentTattva: 'Prithvi (Earth)' | 'Jala (Water)' | 'Tejas (Fire)' | 'Vayu (Air)' | 'Akasha (Ether)';
  guidance: string;
  nimittaChecklist: Array<{
    category: string;
    auspiciousSign: string;
    cautionSign: string;
    citation: string;
  }>;
  citation: string;
}

export interface PrashnaAshtamangalaResult {
  queryDate: string;
  queryTime: string;
  placeName: string;
  timezoneLabel: string;
  prashnaLagnaSign: string;
  prashnaLagnaDegree: string;
  prashnaLagnaLord: PlanetId;
  prashnaMoonSign: string;
  prashnaMoonNakshatra: string;
  arudhaSeedNumber: number;
  arudhaSign: string;
  lagnaLordHouse: number;
  moonHouse: number;
  verdict: 'Favorable' | 'Mixed / Effort Needed' | 'Challenging / Delayed';
  verdictSummary: string;
  keyRules: string[];
  ashtamangala: {
    numbers: [number, number, number];
    sankhya: number;
    pastDigit: number;
    presentDigit: number;
    futureDigit: number;
    trisputaSign: string;
    trisputaDegree: string;
    swarnaArudhaSign: string;
    reading: string;
    citation: string;
  };
  citation: string;
}

export type MuhurtaActivityId =
  | 'business'
  | 'travel'
  | 'marriage'
  | 'education'
  | 'property'
  | 'medical';

export interface MuhurtaEvaluationResult {
  activity: MuhurtaActivityId;
  activityLabel: string;
  date: string;
  time: string;
  score: number;
  maxScore: number;
  verdict: 'Auspicious' | 'Acceptable (With Precautions)' | 'Avoid / Unfavorable';
  checks: Array<{
    factor: string;
    observed: string;
    status: 'Pass' | 'Neutral' | 'Caution';
    note: string;
    citation: string;
  }>;
  citation: string;
}

export interface OptionalCrossTraditionResult {
  numerology: {
    mulankBirthNumber: number;
    mulankPlanet: string;
    bhagyankDestinyNumber: number;
    bhagyankPlanet: string;
    chaldeanNameNumber: number;
    chaldeanReduced: number;
    personalYearNumber: number;
    summary: string;
    citation: string;
  };
  western: {
    age: number;
    profectionHouse: number;
    profectionSign: string;
    timeLord: SevenPlanetId;
    tropicalSunSign: string;
    tropicalSunDegree: string;
    tropicalAscSign: string;
    tropicalAscDegree: string;
    profectionTheme: string;
    citation: string;
  };
  bazi: {
    yearPillar: { stem: string; branch: string; animal: string; element: string };
    monthPillar: { stem: string; branch: string; animal: string; element: string };
    dayPillar: { stem: string; branch: string; animal: string; element: string };
    hourPillar: { stem: string; branch: string; animal: string; element: string };
    dayMaster: string;
    elementCounts: Record<'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water', number>;
    summary: string;
    citation: string;
  };
}

export interface PrashnaMuhurtaBundleResult {
  prashna: PrashnaAshtamangalaResult;
  muhurta: MuhurtaEvaluationResult;
  panchaPakshi: PanchaPakshiResult;
  swaraNimitta: SwaraNimittaResult;
}

export interface Phase4NatalBundle {
  nadi: NadiBhriguResult;
  lalKitab: LalKitabResult;
  optionalSystems: OptionalCrossTraditionResult;
}

export interface KpAyanamsaSubLordDelta {
  cuspNumber: number;
  activeAyanamsaSubLord: PlanetId;
  kpAyanamsaSubLord: PlanetId;
  activeAyanamsaStarLord: PlanetId;
  kpAyanamsaStarLord: PlanetId;
}

export interface KpConsistencyReport {
  computedWithAuthenticKpAyanamsa: boolean;
  activeChartAyanamsa: AyanamsaId;
  activeChartAyanamsaName: string;
  kpAyanamsaDegrees: number;
  subLordChanges: KpAyanamsaSubLordDelta[];
  summary: string;
}

export interface CalculationResult {
  computedAtIso: string;
  engineVersion: string;
  julianDayUt: number;
  ayanamsaId: AyanamsaId;
  ayanamsaName: string;
  ayanamsaDegrees: number;
  ayanamsaFormatted: string;
  houseSystemId: HouseSystemId;
  houseSystemName: string;
  nodeMode: NodeMode;
  dashaYearMode: DashaYearMode;
  timezone: ResolvedTimezone;
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  bhavaCusps: BhavaCusp[];
  aspects: AspectRelation[];
  vimshottari: VimshottariResult;
  sensitivity: SensitivityReport;
  phase2: Phase2ParashariBundle;
  phase3: Phase3SystemsBundle;
  phase4: Phase4NatalBundle;
  isBirthTimeUnknown?: boolean;
  unknownTimeReference?: 'noon' | 'sunrise';
  effectiveBirthTimeUsed?: string;
  ephemerisRangeWarning?: string | null;
  kpConsistency?: KpConsistencyReport;
}

export interface TransitPlanetOverlay {
  id: PlanetId;
  longitude: number;
  speedLongitude?: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  isRetrograde: boolean;
  nakshatraName: string;
  pada: number;
  houseFromLagna: number;
  houseFromMoon: number;
  bavBindus: number | null; // 0..8 for Sun..Saturn
  savBindus: number;
  kakshyaLord: string;
  kakshyaBinduPresent: boolean | null;
  gocharaVerdict: 'Favorable' | 'Neutral' | 'Challenging';
  vedhaNote: string | null;
}

export interface TransitOverlayResult {
  transitDate: string;
  transitTime: string;
  ayanamsaName: string;
  timezoneLabel: string;
  planets: TransitPlanetOverlay[];
  citation: string;
}

export interface DailyTimingResult {
  date: string;
  time: string;
  placeName: string;
  timezoneLabel: string;
  sunriseLocal: string;
  sunsetLocal: string;
  vara: { name: string; lord: SevenPlanetId };
  tithi: { number: number; name: string; paksha: 'Shukla' | 'Krishna'; percentElapsed: number };
  nakshatra: { name: string; lord: PlanetId; pada: number; percentElapsed: number };
  yoga: { number: number; name: string; nature: 'Auspicious' | 'Neutral' | 'Inauspicious' };
  karana: { name: string; type: 'Movable' | 'Fixed' };
  rahuKalam: string;
  yamaganda: string;
  gulikaKalam: string;
  abhijitMuhurta: string;
  horas: Array<{
    index: number;
    period: 'Day' | 'Night';
    lord: SevenPlanetId;
    startLocal: string;
    endLocal: string;
    isCurrent: boolean;
  }>;
  chaughadia: Array<{
    period: 'Day' | 'Night';
    name: string;
    lord: SevenPlanetId;
    quality: 'Good' | 'Neutral' | 'Avoid';
    startLocal: string;
    endLocal: string;
    isCurrent: boolean;
  }>;
  taraBala: {
    natalMoonNakshatra: string;
    transitMoonNakshatra: string;
    taraNumber: number; // 1..9
    taraName: string;
    quality: 'Favorable' | 'Mixed' | 'Unfavorable';
    note: string;
  };
  chandraBala: {
    natalMoonSign: string;
    transitMoonSign: string;
    houseFromNatalMoon: number;
    quality: 'Favorable' | 'Unfavorable';
    note: string;
  };
  citation: string;
}

export interface CompatibilityKootaRow {
  name: string;
  maxPoints: number;
  obtainedPoints: number;
  detail: string;
  citation: string;
}

export interface DashakootaRow {
  name: string;
  verdict: 'Uttama (Strong)' | 'Madhyama (Acceptable)' | 'Adhama (Unfavorable)';
  detail: string;
}

export interface CompatibilityResult {
  chartAName: string;
  chartBName: string;
  chartAMoon: string;
  chartBMoon: string;
  ashtakootaTotal: number;
  ashtakootaMax: number;
  ashtakootaVerdict: string;
  ashtakootaRows: CompatibilityKootaRow[];
  dashakootaFavorableCount: number;
  dashakootaRows: DashakootaRow[];
  kujaDoshaA: { present: boolean; note: string };
  kujaDoshaB: { present: boolean; note: string };
  kujaDoshaBalanceNote: string;
  citation: string;
}

export interface ChartProfilePlaintext {
  id: string;
  displayName: string;
  birthDate: string;
  birthTime: string;
  uncertaintyMinutes: number;
  placeName: string;
  latitude: number;
  longitude: number;
  manualIanaZone?: string;
  manualUtcOffsetMinutes?: number;
  isBirthTimeUnknown?: boolean;
  unknownTimeReference?: 'noon' | 'sunrise';
  config: CalculationConfig;
  isSelf: boolean;
  subjectConsentRecorded: boolean;
  consentNote: string;
  researchConsentOptIn: boolean;
  notes: string;
  btrEvents?: BtrLifeEvent[];
  backtestCohort?: BacktestCohortCase[];
  backtestEnabledCaseIds?: string[];
  isReferenceDemo?: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export type PredictionStatus = 'pending' | 'hit' | 'miss' | 'unclear';

/**
 * Granular empirical outcome grade stored inside the encrypted outcome envelope.
 * Firestore top-level `status` remains strictly within ['pending','hit','miss','unclear'].
 */
export type OutcomeGrade = 'hit' | 'partial' | 'miss' | 'no_call' | 'unclear';

export interface StructuredPredictionSpec {
  domainId: string;
  direction: 'Positive / Expansion' | 'Milestone / Event' | 'Caution / Friction' | 'Neutral / Shift';
  windowStartIso: string;
  windowEndIso: string;
  ageYearsAtPrediction?: number;
  domainAgeBaseRate?: number; // 0.05..0.95 empirical prior
}

export interface JournalPredictionSnapshot {
  engineVersion: string;
  config: CalculationConfig;
  configHash?: string;
  weightsHash?: string;
  pillarScores?: {
    parashari: number;
    jaimini: number;
    kp: number;
    transit: number;
    bnn?: number;
    naadi?: number;
    tajika?: number;
  };
  structuredSpec?: StructuredPredictionSpec;
  dashaSystem?: string;
  dashaLevel?: string;
  rawScore?: number; // 0..100 uncalibrated signal index
  uncertaintyMinutes?: number;
  domainId?: string;
  sourceType?: 'master_verdict' | 'event_scanner' | 'kp_milestone' | 'life_guide' | 'synthesis' | 'manual';
  asOfIso?: string;
}

export type PredictionDirection = 'positive' | 'negative' | 'neutral';

export interface JournalEntryPlaintext {
  id: string;
  chartId: string;
  chartName: string;
  loggedAtIso: string;
  targetStartDate: string;
  targetEndDate: string;
  category: string;
  techniqueUsed: string;
  sourceCitation: string;
  direction?: PredictionDirection;
  priorProbability: number; // 0.05..0.95
  statement: string;
  status: PredictionStatus;
  outcomeGrade?: OutcomeGrade;
  gradedBlind?: boolean;
  /** Optional actual YYYY-MM-DD date the event occurred (used to compute timing error MAE). */
  actualEventDate?: string;
  outcomeNotes: string;
  resolvedAtIso?: string;
  updatedAtIso?: string;
  predictionSnapshot?: JournalPredictionSnapshot;
}

export interface TechniqueAccuracyRow {
  technique: string;
  totalLogged: number;
  pendingCount: number;
  hitCount: number;
  partialCount?: number;
  missCount: number;
  noCallCount?: number;
  unclearCount: number;
  decidedCount: number;
  observedHitRate: number | null;
  wilsonLow?: number | null;
  wilsonHigh?: number | null;
  brierScore?: number | null;
  logLoss?: number | null;
  expectedChanceRate: number | null;
  liftOverChance: number | null;
  binomialPValue: number | null;
  sampleAssessment:
    | 'Insufficient sample (n < 20)'
    | 'Preliminary (n = 20–49)'
    | 'Calibrated (n >= 50)';
}

export interface CalibrationBin {
  binLabel: string;
  rangeMin: number;
  rangeMax: number;
  count: number;
  meanPredictedProb: number;
  observedHitRate: number;
  wilsonLow: number;
  wilsonHigh: number;
}

export interface TechniqueCalibrationCurve {
  technique: string;
  sampleSize: number;
  brierScore: number | null;
  logLoss: number | null;
  bins: CalibrationBin[];
}

export interface LearnedDomainWeightsRow {
  domainKey: string;
  sampleSize: number;
  isReliable: boolean;
  weights: {
    parashari: number;
    jaimini: number;
    kp: number;
    transit: number;
  };
  ciHalfWidth: {
    parashari: number;
    jaimini: number;
    kp: number;
    transit: number;
  };
  learnedBrier: number | null;
  fixedBaselineBrier: number | null;
  learnedLogLoss: number | null;
  fixedBaselineLogLoss: number | null;
  improvementNote: string;
}

export interface PlattCalibrationModel {
  isCalibrated: boolean;
  sampleSize: number;
  minSampleSize: number;
  slopeA: number;
  interceptB: number;
  brierScore: number | null;
  baselineBrierScore: number | null;
  logLoss?: number | null;
  baselineLogLoss?: number | null;
  /** Weighted mean |predicted - observed| across reliability bins (0 is perfect). */
  expectedCalibrationError?: number | null;
  /** Observed hit rate minus mean predicted probability (negative = overconfident). */
  calibrationInTheLarge?: number | null;
  prospectiveCount?: number;
  retrospectiveExcludedCount?: number;
  blindGradedCount?: number;
  partialCount?: number;
  abstentionCount?: number;
  reliabilityBins: CalibrationBin[];
  byTechniqueCurves?: TechniqueCalibrationCurve[];
  /**
   * Domain-specific Platt curves fit only when a domain has enough resolved outcomes.
   * `isCalibrated` is true only when the domain curve beats the global curve's Brier score
   * on that domain under deterministic 5-fold cross-validation.
   */
  byDomainCurves?: DomainCalibrationCurve[];
  summary: string;
}

export interface DomainCalibrationCurve {
  /** Canonical domain key (career, wealth, marriage, children, health, property, travel, general). */
  domainKey: string;
  /** Human-readable label taken from the dominant journal category in this domain. */
  label: string;
  sampleSize: number;
  minSampleSize: number;
  isCalibrated: boolean;
  slopeA: number;
  interceptB: number;
  /** Out-of-fold Brier score of the domain curve (null when cross-validation could not run). */
  brierScore: number | null;
  /** Global curve's in-domain Brier score (conservative baseline for the gating comparison). */
  globalBrierScoreOnDomain: number | null;
  summary: string;
}

export interface JournalDimensionRow {
  key: string;
  label: string;
  totalLogged: number;
  decidedCount: number;
  hitCount: number;
  partialCount?: number;
  missCount: number;
  noCallCount?: number;
  observedHitRate: number | null;
  wilsonLow: number | null;
  wilsonHigh: number | null;
  brierScore: number | null;
  logLoss?: number | null;
}

export interface JournalBreakdowns {
  byTechnique: TechniqueAccuracyRow[];
  byDomain: JournalDimensionRow[];
  byDashaLevel: JournalDimensionRow[];
  byConfig: JournalDimensionRow[];
  learnedDomainWeights?: LearnedDomainWeightsRow[];
  calibration: PlattCalibrationModel;
  overallDecided: number;
  overallHits: number;
  overallPartials?: number;
  overallNoCalls?: number;
  overallHitRate: number | null;
  overallWilsonLow: number | null;
  overallWilsonHigh: number | null;
  overallBrierScore: number | null;
  overallLogLoss?: number | null;
}

export interface SensitivityEnsembleSummary {
  totalSamples: number;
  uncertaintyMinutes: number;
  lagnaHoldCount: number;
  lagnaHoldRate: number;
  navamshaHoldCount: number;
  navamshaHoldRate: number;
  moonPadaHoldCount: number;
  moonPadaHoldRate: number;
  bhavaHoldCount: number;
  bhavaHoldRate: number;
  overallHoldCount: number;
  overallHoldRate: number;
  maxDashaBalanceDeltaDays: number;
  verdictLabel: string;
}

export interface VerdictStabilityBadge {
  status: 'Holds' | 'Boundary Caution' | 'Flips — Rectify First' | 'Birth Time Unknown';
  label: string;
  uncertaintyMinutes: number;
  detail: string;
  downgradedConfidence: boolean;
  ensemble?: SensitivityEnsembleSummary;
}

export interface CalibratedProbabilitySummary {
  probabilityPercent: number;
  wilsonLowPercent: number;
  wilsonHighPercent: number;
  sampleSize: number;
  brierScore: number | null;
  /** Whether the interval came from a domain-specific curve or the global curve. */
  calibrationScope?: 'domain' | 'global';
  domainKey?: string;
}

export interface RoadmapModule {
  id: string;
  phase: number;
  phaseLabel: string;
  title: string;
  category: string;
  status: 'Implemented' | 'Not implemented';
  details: string[];
  disputedRulesNote?: string;
}

export interface DeityMantraRecommendation {
  role: 'Primary Ishta Devata' | 'System Adhi-Devata' | 'Protective / Shanti Deity';
  deity: string;
  planetBasis: PlanetId;
  derivationRule: string;
  mantraDevanagari: string;
  mantraTransliteration: string;
  meaning: string;
  practiceProtocol: string;
  citation: string;
}

export interface EthicalRemedyItem {
  category: 'Mantra & Prayer' | 'Charity (Dana)' | 'Behavioral / Seva' | 'Fasting (Vrata)' | 'Traditional Upaya';
  costTier: 'Free' | 'Low Cost';
  title: string;
  action: string;
  targetBasis: string;
  traditionalBasis: string;
  citation: string;
}

export interface TimelineMilestone {
  id: string;
  windowLabel: string;
  calendarSpan: string;
  title: string;
  tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution';
  isCurrent?: boolean;
  triggerRule: string;
  prediction: string;
  guidance: string;
  lineage: string;
}

export interface SystemDomainPrediction {
  domain: string;
  outlook: 'Favorable' | 'Supportive' | 'Mixed' | 'Caution';
  ruleBasis: string;
  interpretation: string;
  lineage: string;
}

export interface SystemDescriptiveReading {
  systemKey: 'nadi' | 'chakras' | 'lalkitab';
  systemTitle: string;
  subtitle: string;
  headline: string;
  overallVerdict: 'Favorable' | 'Moderately Favorable' | 'Mixed' | 'Cautious';
  executiveOverview: string[];
  supportingFactors: string[];
  watchOutFactors: string[];
  domainPredictions: SystemDomainPrediction[];
  timelineTitle: string;
  timelineSubtitle: string;
  timeline: TimelineMilestone[];
  deityAndMantras: DeityMantraRecommendation[];
  remedies: EthicalRemedyItem[];
  ethicsNote: string;
}

// ============================================================================
// MULTI-BOOK DASHA + TRANSIT PREDICTION TYPES
// (KP Reader III, KP House Groupings, Naadi Astrology: Transit Secrets,
//  Bhrigu Nandi Nadi, K.N. Rao Jaimini Chara Dasha, BPHS)
// ============================================================================

export type DashaPeriodLevel = 'maha' | 'antar' | 'pratyantar' | 'sukshma';

export interface KpFourStepHierarchy {
  step1StarOccupant: number[];
  step2SelfOccupant: number[];
  step3StarOwner: number[];
  step4SelfOwner: number[];
  isUntenanted: boolean;
  weightedHouses: Array<{
    house: number;
    rank: 1 | 2 | 3 | 4;
    weight: number;
    viaEmptyHouse: boolean;
  }>;
}

export interface KpNodeAgentResolution {
  node: 'Rahu' | 'Ketu';
  conjoinedPlanets: PlanetId[];
  aspectingPlanets: PlanetId[];
  signLord: PlanetId;
  starLord: PlanetId;
  summary: string;
}

export interface KpMoonGoAheadWindow {
  status: 'Go-Ahead Active Today' | 'Upcoming Execution Window' | 'Awaiting Dasha/Cusp Alignment';
  todayMoonLords: string;
  nextWindowLabel: string;
  detail: string;
}

export interface DashaTransitPlanetInfo {
  id: PlanetId;
  longitude: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  isRetrograde: boolean;
  isCombust?: boolean;
  inPlanetaryWar?: boolean;
  planetaryWarNote?: string | null;
  nakshatraName: string;
  pada: number;
  kpSignLord: PlanetId;
  kpStarLord: PlanetId;
  kpSubLord: PlanetId;
  kpSubSubLord?: PlanetId;
  houseFromLagna: number;
  houseFromMoon: number;
  bavBindus: number | null;
  savBindus: number;
  gocharaVerdict: 'Favorable' | 'Neutral' | 'Challenging';
  vedhaNote: string | null;
  sensitiveZoneHits?: string[];
}

export interface DashaKpStellarRow {
  role: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
  lord: PlanetId;
  rawLabel: string;
  kpHouse: number;
  ownedHouses: number[];
  starLord: PlanetId;
  starLordHouses: number[];
  subLord: PlanetId;
  subLordHouses: number[];
  subSubLord?: PlanetId;
  combinedSignifiedHouses: number[];
  fourStepHierarchy?: KpFourStepHierarchy;
  nodeAgentNote: string | null;
  nodeAgentResolution?: KpNodeAgentResolution | null;
  isNatalRetrograde?: boolean;
  isNatalCombust?: boolean;
  isNatalWarDefeated?: boolean;
  parashariDignity: string;
  transitSignName: string;
  transitHouseFromLagna: number;
  transitSignLord: PlanetId;
  transitStarLord: PlanetId;
  transitSubLord: PlanetId;
  transitSubSubLord?: PlanetId;
  isTransitRetrograde: boolean;
  isTransitCombust?: boolean;
  isTransitWarDefeated?: boolean;
  summary: string;
}

export interface DashaKpHouseGroupEval {
  id: string;
  domain: string;
  formulaHouses: number[];
  negationHouses?: number[];
  primaryCusp: number;
  primaryCuspSubLord: PlanetId;
  primaryCuspSubSubLord?: PlanetId;
  cslStarLord?: PlanetId;
  cslOwnedHouses?: number[];
  cslSignifiedHouses?: number[];
  cslPositiveHits?: number[];
  cslNegationHits?: number[];
  sslSignifiedHouses?: number[];
  sslPositiveHits?: number[];
  sslNegationHits?: number[];
  sslClosureVerdict?: 'Smooth Closure' | 'Negotiated / Mixed' | 'Friction / Hurdle';
  sslClosureNote?: string;
  primaryCuspOccupancy?: 'Empty — Lord Primary' | 'Occupied — Tenants Primary';
  primaryCuspOccupants?: PlanetId[];
  tenantLandlordNote?: string;
  signFertilityTag?: 'Fruitful' | 'Semi-Fruitful' | 'Barren / Slow Yield';
  signModalityTag?: 'Movable (Fast Start)' | 'Fixed (Steady / Slow)' | 'Dual (Negotiated)';
  signNatureNote?: string;
  cuspalInterlinkStatus?: 'Aligned' | 'Mixed Loop' | 'Self-Sabotage Loop';
  cuspalInterlinkNote?: string;
  deliveryModifiers?: string[];
  hasDelayReworkTag?: boolean;
  moonGoAhead?: KpMoonGoAheadWindow;
  rulingPlanetConfirmed?: boolean;
  promiseScore?: number; // 0..100
  activationScore?: number; // 0..100
  frictionScore?: number; // 0..100
  blockedByReason?: string | null;
  natalPromise: 'Promised' | 'Mixed / Conditional' | 'Weak / Delayed';
  promiseStrength?: 'Strong Promise' | 'Moderate Promise' | 'Conditional Promise' | 'Weak / Delayed';
  netFriction?: 'Clear' | 'Conditional / Friction' | 'Active Contradiction';
  frictionNote?: string | null;
  natalPromiseDetail: string;
  dashaMatchLords: string[];
  dashaNegationLords?: string[];
  dashaScore: number; // 0..100
  transitConfirmation: 'Confirmed & Active' | 'Partial Transit Support' | 'Awaiting Transit Trigger';
  transitTriggerDetail: string;
  uniqueCuspDelta?: string;
  nextTriggerDate?: string | null;
  nextTriggerLabel?: string;
  overallStatus:
    | 'High Probability (Promised + Activated)'
    | 'Active (Moderate)'
    | 'Watchful / Caution'
    | 'Low / Dormant';
  predictionText: string;
  citations: string[];
  crossCheckOverlayCitations?: string[];
  degreeAspectHits?: KpDegreeAspectHit[];
  transitDegreeHits?: KpDegreeAspectHit[];
  degreeAspectSummary?: string | null;
  punarphooNote?: string | null;
  badhakaMarakaNote?: string | null;
  exchangeBoostNote?: string | null;
  fortunaLinkNote?: string | null;
  cslPositionalStatus?: 'Self-Tenanted (Own Star)' | 'Untenanted (Direct)' | 'Tenanted';
  cilSummary?: string | null;
  swaBhuktiAdjustmentNote?: string | null;
  dualLordshipAdjustmentNote?: string | null;
}

export type KpPositionalStatusLabel = 'Self-Tenanted (Own Star)' | 'Untenanted (Direct)' | 'Tenanted';

export interface KpPlanetPositionalStatus {
  planet: PlanetId;
  status: KpPositionalStatusLabel;
  authorityHouses: number[];
  note: string;
}

export interface KpCuspInterlinkRow {
  house: number;
  signLord: PlanetId;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
  cslPositionalStatus: KpPositionalStatusLabel;
  linkedHouses: number[];
  summary: string;
}

export interface KpCilMatrixSummary {
  positionalStatuses: KpPlanetPositionalStatus[];
  cuspInterlinks: KpCuspInterlinkRow[];
  summary: string;
}

export type KpAspectType = 'Conjunction' | 'Sextile' | 'Square' | 'Trine' | 'Opposition';

export interface KpDegreeAspectHit {
  source: PlanetId;
  targetLabel: string;
  aspect: KpAspectType;
  orbDeg: number;
  nature: 'Supportive' | 'Tense' | 'Mixed';
  isTransit: boolean;
  summary: string;
}

export interface KpPunarphooResult {
  isPresent: boolean;
  severity: 'None' | 'Mild' | 'Moderate' | 'Strong';
  triggers: string[];
  summary: string;
}

export interface KpBadhakaMarakaResult {
  lagnaSignName: string;
  lagnaModality: 'Movable' | 'Fixed' | 'Dual';
  badhakaHouse: 7 | 9 | 11;
  badhakaLord: PlanetId;
  marakaHouses: [2, 7];
  marakaLords: PlanetId[];
  summary: string;
}

export interface KpExchangePair {
  type: 'Star Exchange' | 'Sign Exchange';
  planetA: PlanetId;
  planetB: PlanetId;
  summary: string;
}

export interface KpFortunaResult {
  isDayBirth: boolean;
  longitude: number;
  signIndex: number;
  signName: string;
  degreeFormatted: string;
  kpHouse: number;
  signLord: PlanetId;
  starLord: PlanetId;
  subLord: PlanetId;
  subSubLord: PlanetId;
  activeTransitHits: KpDegreeAspectHit[];
  dashaAlignmentLords: PlanetId[];
  summary: string;
}

export interface KpAdvancedContext {
  fortuna: KpFortunaResult;
  punarphoo: KpPunarphooResult;
  badhakaMaraka: KpBadhakaMarakaResult;
  starExchanges: KpExchangePair[];
  signExchanges: KpExchangePair[];
  cuspAspectCount: number;
  liveTransitHitCount: number;
}

export interface DashaNaadiTransitTrigger {
  id: string;
  transitPlanet: PlanetId;
  transitSignName: string;
  transitDegree: string;
  isRetrograde: boolean;
  linkageType:
    | 'Conjunction (Same Sign)'
    | 'Directional Trine (5th/9th)'
    | 'Opposition (7th Axis)'
    | 'Forward Push (2nd)'
    | 'Rear Pull (12th)'
    | 'Retrograde Rear-Sign'
    | 'Own/Exalted Karaka Sign'
    | 'Natal-Transit Exchange';
  natalTargetPlanets: PlanetId[];
  destinyModifiers: PlanetId[];
  simultaneousTransits: string[];
  tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution';
  title: string;
  prediction: string;
  citation: string;
}

export interface JaiminiRajaYogaActivation {
  pair: 'AK + AmK' | 'AK + PK' | 'AmK + DK';
  label: string;
  planets: [PlanetId, PlanetId];
  connectionType: 'Conjunction' | 'Rashi Drishti' | 'Dasha Convergence';
  isNatalMutual: boolean;
  isActivatedNow: boolean;
  meaning: string;
}

export interface JaiminiKarakamsaHouseTheme {
  houseOffset: 1 | 5 | 10 | 12;
  label: string;
  signName: string;
  planetsD9: PlanetId[];
  signLord: PlanetId;
  theme: string;
}

export interface JaiminiKarakamsaReadout {
  atmakaraka: PlanetId;
  atmakarakaDegreeShort: string;
  karakamsaSignName: string;
  karakamsaHouseInD1: number;
  activatedByDasha: boolean;
  activationNote: string;
  houseThemes: JaiminiKarakamsaHouseTheme[];
}

export interface JaiminiArgalaSummaryTarget {
  targetLabel: string;
  signName: string;
  netVerdict: 'Unobstructed Support' | 'Net Supportive' | 'Balanced' | 'Obstructed' | 'Quiet';
  supportCount: number;
  obstructedCount: number;
  summaryLine: string;
  entries: JaiminiArgalaEntry[];
}

export interface JaiminiArudhaLiveInsight {
  code: '11th from AL' | '12th from AL' | '2nd from UL';
  domain: string;
  signName: string;
  natalPlanets: PlanetId[];
  liveTransits: PlanetId[];
  tone: 'supportive' | 'neutral' | 'watchful';
  impact: string;
}

export interface DashaJaiminiCharaAnalysis {
  isRashiDasha: boolean;
  mdSignName: string;
  mdSignIndex: number;
  adSignName: string | null;
  pdSignName: string | null;
  sdSignName?: string | null;
  mdSignLord: PlanetId;
  adSignLord: PlanetId | null;
  mdSignLordReason?: string;
  adSignLordReason?: string | null;
  activeKarakas: Array<{
    code: string;
    title: string;
    planet: PlanetId;
    signName?: string;
    degreeShort?: string;
    relation: string;
    meaning: string;
  }>;
  activeArudhas: Array<{
    code: string;
    name: string;
    relation: string;
  }>;
  arudhaLiveInsights?: JaiminiArudhaLiveInsight[];
  rajaYogas?: JaiminiRajaYogaActivation[];
  karakamsaReadout?: JaiminiKarakamsaReadout;
  argalaSummary?: JaiminiArgalaSummaryTarget[];
  rashiDrishtiPlanets: PlanetId[];
  doubleTransitChecks: Array<{
    target: string;
    jupiterLink: string;
    saturnLink: string;
    confirmed: boolean;
    note: string;
    practicalTrigger?: string;
  }>;
  rajayogaNotes: string[];
  summary: string;
  citation: string;
}

export interface DashaTransitTimelineWindow {
  phaseLabel: string;
  dateIso: string;
  dateRange: string;
  jupiterSign: string;
  saturnSign: string;
  rahuSign: string;
  ketuSign: string;
  keyShiftNote: string;
  tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution';
}

export interface DashaPeriodPredictionRequest {
  birth: BirthInput;
  config?: Partial<CalculationConfig>;
  dashaSystemId: DashaSystemId;
  level: DashaPeriodLevel;
  mdLord: string;
  mdSubLabel?: string;
  adLord?: string;
  adSubLabel?: string;
  pdLord?: string;
  pdSubLabel?: string;
  sdLord?: string;
  sdSubLabel?: string;
  startDateIso: string;
  endDateIso: string;
  transitDate?: string; // YYYY-MM-DD
  transitTime?: string; // HH:MM
}

export interface DashaBphsLordProfile {
  role: 'Mahadasha' | 'Antardasha' | 'Pratyantardasha' | 'Sukshmadasha';
  lord: PlanetId;
  functionalNature:
    | 'Yogakaraka'
    | 'Functional Benefic'
    | 'Neutral / Mixed'
    | 'Functional Malefic'
    | 'Maraka / Vigilance Lord';
  functionalReason: string;
  natalSignName: string;
  natalHouse: number;
  ownedHouses: number[];
  dignity: string;
  d9Summary: string;
  isVargottama: boolean;
  isCombust: boolean;
  isRetrograde: boolean;
  baladi: string;
  baladiYieldPct: number;
  jagradadi: string;
  deeptadi: string;
  lajjitadi: string;
  shadbalaRupas: number | null;
  shadbalaRatio: number | null;
  deliveryStrengthScore: number; // 0..100
  deliveryNote: string;
}

export interface DashaBphsMutualGeometry {
  pairLabel: string;
  fromLord: PlanetId;
  toLord: PlanetId;
  signDistance: number; // 1..12
  axisName:
    | '1/1 Conjunction (Same Sign)'
    | '5/9 Nava-Panchama (Trine)'
    | '4/10 Kendra (Angular Action)'
    | '1/7 Samasaptaka (Opposition Kendra)'
    | '3/11 Upachaya (Growth Axis)'
    | '2/12 Dwidwadasha (Adjustment Axis)'
    | '6/8 Shadashtaka (Testing Axis)';
  panchadhaRelationship:
    | 'Adhi Mitra (Great Friend)'
    | 'Mitra (Friend)'
    | 'Sama (Neutral)'
    | 'Shatru (Enemy)'
    | 'Adhi Shatru (Great Enemy)';
  tone: 'Favorable' | 'Productive' | 'Mixed' | 'Caution';
  interpretation: string;
  citation: string;
}

export interface DashaBphsAshtakavargaRow {
  planet: SevenPlanetId;
  transitSignName: string;
  houseFromLagna: number;
  bavBindus: number; // 0..8
  savBindus: number;
  kakshyaLord: string;
  kakshyaBinduPresent: boolean | null;
  verdict: 'Strong Delivery' | 'Moderate' | 'Cautious / Low Bindu';
  note: string;
}

export interface DashaBphsAnalysis {
  lagnaSignName: string;
  lagnaFunctionalOverview: string;
  lordProfiles: DashaBphsLordProfile[];
  mutualGeometries: DashaBphsMutualGeometry[];
  pakaBhogaNote: string;
  triggeredYogas: Array<{
    name: string;
    category: string;
    involvedPlanets: PlanetId[];
    description: string;
    citation: string;
  }>;
  ashtakavargaTransits: DashaBphsAshtakavargaRow[];
  bphsScoreDelta: number; // -12..+12
  summary: string;
  citations: string[];
}

export interface DashaBnnRoundCheck {
  planet: 'Jupiter' | 'Saturn';
  roundNumber: number;
  roundLabel: string;
  approxAgeAtTransit: number;
  transitSignName: string;
  transitDegree: string;
  isRetrograde: boolean;
  contactedNatalKarakas: Array<{
    planet: PlanetId;
    relation: string;
    karakaTheme: string;
  }>;
  guidance: string;
  citation: string;
}

export interface DashaBnnPeriodAnalysis {
  jupiterRound: DashaBnnRoundCheck;
  saturnRound: DashaBnnRoundCheck;
  natalStructure: BnnNatalStructuralSynthesis;
  summary: string;
  citation: string;
}

export type SpecialLagnaTargetId =
  | 'hora_lagna'
  | 'ghatika_lagna'
  | 'indu_lagna'
  | 'varnada_lagna';

export type SpecialLagnaMatchType =
  | 'Same Sign & Same Nakshatra'
  | 'Same Sign'
  | 'Same Nakshatra';

export interface SpecialLagnaPeakWindow {
  startDateIso: string;
  endDateIso: string;
  closestDateIso: string;
  minOrbDeg: number;
  isTightCore: boolean; // <= 2.0° core peak vs 2.0°–3.0° peak orb
  hasRetrogradePass: boolean;
}

export interface SpecialLagnaLayerSummary {
  d1NatalPromise: string;
  naturalVsFunctional: string;
  strengthAndAvastha: string;
  divisionalSupport: string;
  ashtakavargaAndGochara: string;
  taraAndSensitivePoints: string;
  kpAndDashaAlignment: string;
}

export interface SpecialLagnaTransitActivation {
  id: string;
  dashaRole: 'Mahadasha' | 'Antardasha' | 'Mahadasha & Antardasha';
  planet: PlanetId;
  specialLagnaId: SpecialLagnaTargetId;
  specialLagnaName: string;
  specialLagnaDomain: string;
  specialLagnaSignName: string;
  specialLagnaDegreeFormatted: string;
  specialLagnaNakshatraLabel: string;
  specialLagnaHouse: number;
  status: 'Active Now' | 'Active in Period Window';
  matchType: SpecialLagnaMatchType;
  liveOrbDeg: number | null;
  isLivePeakWindow: boolean; // true when liveOrbDeg <= 3.0
  transitPositionLabel: string;
  crossingSpan: {
    startDateIso: string;
    endDateIso: string;
    hasRetrogradePass: boolean;
  } | null;
  peakWindows: SpecialLagnaPeakWindow[];
  amplifierTone:
    | 'Amplified Opportunity'
    | 'Productive with Friction'
    | 'Restrained / Effort-Driven'
    | 'Volatile / High-Cost Surge';
  layers: SpecialLagnaLayerSummary;
  tensionReconciliations: string[];
  narrativeInterpretation: string;
}

export interface DashaSpecialLagnaEvaluation {
  checkedLords: Array<{
    dashaRole: 'Mahadasha' | 'Antardasha';
    planet: PlanetId;
    transitSignName: string;
    transitNakshatraName: string;
    transitPada: number;
    activatedCount: number;
  }>;
  activations: SpecialLagnaTransitActivation[];
  hasLiveActivation: boolean;
  hasLivePeakWindow: boolean;
  hasPeriodActivation: boolean;
  scoreDelta: number; // Bounded amplifier (-3..+6); never overrides main D-1 promise
  concisePointer: string | null;
}

export type KalachakraGatiType = 'Regular' | 'Manduka' | 'Markati' | 'Simhavalokana';

export interface KalachakraGatiTransition {
  type: KalachakraGatiType;
  fromSignIndex: number;
  fromSignName: string;
  toSignIndex: number;
  toSignName: string;
  sequenceStepIndex: number; // 0..8 index of toSign in the 9-sign sequence
  summary: string;
  advice: string;
}

export interface DashaKalachakraAnalysis {
  isSavya: boolean;
  directionLabel: 'Savya (Clockwise)' | 'Apasavya (Reverse)';
  blockLabel: string; // e.g., 'Savya Block A'
  paramayusYears: number;
  sequenceSignNames: string[];
  dehaSignIndex: number;
  dehaSignName: string;
  dehaLord: PlanetId;
  dehaLordHouse: number | null;
  dehaLordDignity: string;
  dehaLordStatus: 'Strong' | 'Moderate' | 'Vulnerable';
  jeevaSignIndex: number;
  jeevaSignName: string;
  jeevaLord: PlanetId;
  jeevaLordHouse: number | null;
  jeevaLordDignity: string;
  jeevaLordStatus: 'Strong' | 'Moderate' | 'Vulnerable';
  activeMdSignIndex: number;
  activeMdSignName: string;
  activeAdSignIndex: number | null;
  activeAdSignName: string | null;
  isMdDeha: boolean;
  isMdJeeva: boolean;
  isAdDeha: boolean;
  isAdJeeva: boolean;
  mdHouseFromLagna: number;
  mdHouseFromMoon: number;
  mdHouseFromDeha: number;
  mdHouseFromJeeva: number;
  mdOccupants: PlanetId[];
  moonNavamshaSignIndex: number;
  moonNavamshaSignName: string;
  matchesMoonNavamsha: boolean;
  activeGati: KalachakraGatiTransition | null;
  sequenceGatis: KalachakraGatiTransition[];
  dehaAfflictions: string[];
  jeevaAfflictions: string[];
  dehaSupport: string[];
  jeevaSupport: string[];
  keyInsights: string[];
  ethicsNote: string;
}

export interface DashaPeriodPredictionResult {
  dashaSystemId: DashaSystemId;
  dashaSystemName: string;
  dashaCategory: 'Nakshatra (Universal)' | 'Nakshatra (Conditional)' | 'Rashi (Jaimini)';
  isApplicable: boolean;
  applicabilityStatus: 'Universal' | 'Applicable' | 'Not Applicable';
  applicabilityNote: string;
  level: DashaPeriodLevel;
  periodLabel: string;
  mdLabel: string;
  adLabel: string | null;
  pdLabel: string | null;
  sdLabel?: string | null;
  startDateIso: string;
  endDateIso: string;
  transitDate: string;
  transitTime: string;
  ayanamsaName: string;
  timezoneLabel: string;
  overallVerdict: 'Favorable' | 'Moderately Favorable' | 'Mixed' | 'Challenging';
  overallScore: number; // 0..100
  headline: string;
  executiveSummary: string[];
  dashaTransitSynergyNote: string;
  swaBhuktiNote: string | null;
  dualLordshipNote: string | null;
  bphsAnalysis: DashaBphsAnalysis;
  bnnAnalysis: DashaBnnPeriodAnalysis;
  kpStellarRows: DashaKpStellarRow[];
  kpHouseGroups: DashaKpHouseGroupEval[];
  kpRulingPlanets?: KpRulingPlanetsResult;
  kpAdvancedContext?: KpAdvancedContext;
  kpCilMatrix?: KpCilMatrixSummary;
  kpAyanamsaVariant?: KpAyanamsaVariant;
  kpAyanamsaLabel?: string;
  naadiTriggers: DashaNaadiTransitTrigger[];
  bhriguBinduTransitNote: string;
  jaiminiAnalysis: DashaJaiminiCharaAnalysis;
  kalachakraAnalysis?: DashaKalachakraAnalysis;
  sensitivePointsEval?: DashaSensitivePointsEvaluation;
  specialLagnaTransitEval?: DashaSpecialLagnaEvaluation;
  transitPlanets: DashaTransitPlanetInfo[];
  periodTransitWindows: DashaTransitTimelineWindow[];
  deityAndMantras: DeityMantraRecommendation[];
  remedies: EthicalRemedyItem[];
  citations: string[];
  ethicsNote: string;
}

// ============================================================================
// PHASE 5: DETERMINISTIC SYNTHESIS ENGINE & ETHICAL REMEDIES TYPES
// ============================================================================

export type SynthesisDomainId =
  | 'career_promotion'
  | 'job_change'
  | 'business_ventures'
  | 'wealth_finance'
  | 'marriage_partnership'
  | 'education_exams'
  | 'property_home'
  | 'foreign_travel'
  | 'children_progeny'
  | 'health_wellbeing';

export type SynthesisVerdict =
  | 'Favorable'
  | 'Moderately Favorable'
  | 'Mixed'
  | 'Challenging'
  | 'Cannot be judged';

export type TechniqueStance = 'Supports' | 'Mixed' | 'Conflicts / Cautions' | 'Inconclusive';

export interface SynthesisTechniqueAssessment {
  id: 'bphs' | 'kp' | 'jaimini' | 'bnn' | 'naadi_transits' | 'tajika_ashtakavarga';
  systemName: string;
  traditionLabel: string;
  stance: TechniqueStance;
  score: number; // 0..100
  headline: string;
  evidencePoints: string[];
  conflictOrCaveat: string | null;
  citations: string[];
}

export interface SynthesisHorizonCheckpoint {
  monthLabel: string; // e.g. "2026-12"
  dateIso: string; // YYYY-MM-DD
  vimshottariLabel: string;
  charaLabel: string;
  jupiterSign: string;
  saturnSign: string;
  rahuSign: string;
  kpTransitMatch: boolean;
  doubleTransitActive: boolean;
  bavScoreNote: string;
  naadiLinkNote: string;
  windowScore: number; // 0..100
  rating: 'Peak Window' | 'Supportive' | 'Mixed' | 'Caution';
  summary: string;
}

export interface RankedRemedyEntry {
  id: string;
  tier: 1 | 2 | 3 | 4 | 5;
  tierLabel:
    | 'Tier 1 · Free Devotion & Mantra'
    | 'Tier 2 · Free Behavioral Seva'
    | 'Tier 3 · Free / Low-Cost Vrata'
    | 'Tier 4 · Low-Cost Charity (Dana)'
    | 'Tier 5 · Optional Gemstone Advisory';
  costTier: 'Free' | 'Low Cost' | 'Optional / Paid (Never Required)';
  category: 'Mantra & Prayer' | 'Behavioral / Seva' | 'Fasting (Vrata)' | 'Charity (Dana)' | 'Gemstone Advisory';
  title: string;
  planetBasis: PlanetId;
  action: string;
  rationale: string;
  safetyNote?: string;
  citation: string;
}

export interface GemstoneSafetyAssessment {
  planet: SevenPlanetId;
  gemstoneName: string;
  sanskritName: string;
  functionalNature: string;
  verdict: 'Optional Candidate' | 'Not Recommended (Use Charity/Mantra)' | 'Contraindicated';
  rationale: string;
  preferredFreeAlternative: string;
  citation: string;
}

export interface SynthesisRemediesPlan {
  ishtaDevata: DeityMantraRecommendation;
  supportingDeities: DeityMantraRecommendation[];
  rankedRemedies: RankedRemedyEntry[];
  gemstoneSafety: GemstoneSafetyAssessment[];
  antiExploitationPledge: string;
  medicalSafetyNote: string;
}

export interface SynthesisQueryRequest {
  birth: BirthInput;
  config?: Partial<CalculationConfig>;
  questionText?: string;
  domainId?: SynthesisDomainId;
  startDateIso?: string;
  horizonMonths?: 6 | 12 | 24;
  includeRulingPlanets?: boolean;
}

export interface SynthesisResult {
  queryId: string;
  questionText: string;
  matchedDomainId: SynthesisDomainId | null;
  matchedDomainLabel: string;
  routingConfidence: 'Explicit Selection' | 'Matched from Question' | 'Blocked / Unjudgeable';
  startDateIso: string;
  endDateIso: string;
  horizonMonths: 6 | 12 | 24;
  ayanamsaName: string;
  timezoneLabel: string;
  verdict: SynthesisVerdict;
  verdictReason: string;
  cannotJudgeReason: string | null;
  birthTimeGuardrailTriggered: boolean;
  birthTimeSensitivityNote: string;
  overallScore: number | null; // null when "Cannot be judged"
  agreementSummary: {
    supportingCount: number;
    mixedCount: number;
    conflictingCount: number;
    inconclusiveCount: number;
    consensusLabel:
      | 'Strong Cross-System Agreement'
      | 'Moderate Agreement'
      | 'Split / Conflicting Signals'
      | 'Cannot Be Judged Reliably';
    agreementNarrative: string;
  };
  supportingSystems: SynthesisTechniqueAssessment[];
  conflictingOrMixedSystems: SynthesisTechniqueAssessment[];
  allAssessments: SynthesisTechniqueAssessment[];
  activeDashaSnapshot: {
    vimshottari: string;
    chara: string;
    yogini: string;
    applicableConditionalDashas: string[];
  };
  rulingPlanetsCheck: {
    included: boolean;
    queryMomentLabel: string;
    topRulingPlanets: PlanetId[];
    overlapWithDomainSignificators: PlanetId[];
    note: string;
  } | null;
  horizonTimeline: SynthesisHorizonCheckpoint[];
  peakWindows: Array<{ monthLabel: string; reason: string }>;
  cautionWindows: Array<{ monthLabel: string; reason: string }>;
  remediesPlan: SynthesisRemediesPlan;
  allCitations: string[];
  ethicsDisclaimer: string;
}

// ============================================================================
// PHASE 6: VASTU FLOOR-PLAN & SAFETY-FIRST WORKBENCH TYPES
// ============================================================================

export type VastuZone8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'CENTER';

export type VastuZone16 =
  | 'N'
  | 'NNE'
  | 'NE'
  | 'ENE'
  | 'E'
  | 'ESE'
  | 'SE'
  | 'SSE'
  | 'S'
  | 'SSW'
  | 'SW'
  | 'WSW'
  | 'W'
  | 'WNW'
  | 'NW'
  | 'NNW'
  | 'CENTER';

export type VastuFeatureType =
  | 'main_entrance'
  | 'kitchen'
  | 'master_bedroom'
  | 'guest_bedroom'
  | 'water_underground'
  | 'water_overhead'
  | 'toilet_bath'
  | 'pooja_room'
  | 'living_room'
  | 'dining_room'
  | 'work_desk'
  | 'cash_locker'
  | 'electrical_panel'
  | 'septic_tank'
  | 'staircase'
  | 'balcony_window'
  | 'fire_exit';

export interface VastuPlotDimensions {
  width: number; // physical width (left-to-right on plan)
  length: number; // physical length (top-to-bottom on plan)
  unit: 'ft' | 'm';
}

export interface VastuEntrancePada32 {
  code: string; // e.g., 'N4', 'E3', 'S4', 'W4'
  wall: 'N' | 'E' | 'S' | 'W';
  index: number; // 1..8 along that wall
  deity: string;
  quality: 'Auspicious' | 'Mixed' | 'Caution';
  effect: string;
  nonStructuralTip: string;
  citation: string;
}

export interface VastuZone16BalanceRow {
  zone: Exclude<VastuZone16, 'CENTER'>;
  name: string;
  attribute: string;
  element: VastuElement;
  markerCount: number;
  labels: string[];
  status: 'Balanced' | 'Attention Needed' | 'Unmapped';
}

export interface VastuProximityAlert {
  id: string;
  kind: 'electrical_water' | 'septic_water';
  title: string;
  detail: string;
  markerIds: [string, string];
  action: string;
}

export type VastuElement = 'Water (Jala)' | 'Fire (Agni)' | 'Earth (Prithvi)' | 'Air (Vayu)' | 'Space (Akasha)';

export interface VastuMarkerInput {
  id: string;
  type: VastuFeatureType;
  label: string;
  x: number; // normalized 0..1 left-to-right on floor plan
  y: number; // normalized 0..1 top-to-bottom on floor plan
}

export interface VastuSafetyAuditFlags {
  blockedFireEgress: boolean;
  poorKitchenVentilation: boolean;
  loadBearingWallConflict: boolean;
  blockedDaylightAirflow: boolean;
  electricalWaterHazard: boolean;
}

export interface VastuFloorPlanPreset {
  id: string;
  name: string;
  subtitle: string;
  northAngleDeg: number; // 0 = True North is straight UP on the plan; clockwise degrees
  center: { x: number; y: number };
  markers: VastuMarkerInput[];
  safetyFlags: VastuSafetyAuditFlags;
}

export interface VastuMarkerEvaluation {
  id: string;
  type: VastuFeatureType;
  typeLabel: string;
  label: string;
  x: number;
  y: number;
  bearingDeg: number | null; // 0..359 from calibrated True North, null for CENTER
  zone8: VastuZone8;
  zone16: VastuZone16;
  zoneName: string;
  zone16Attribute: string;
  element: VastuElement;
  verdict: 'Auspicious' | 'Acceptable' | 'Imbalanced' | 'Safety Override Active';
  directionalVerdict: 'Auspicious' | 'Acceptable' | 'Imbalanced';
  score: number; // 0..100 (directional score — never crushed by safety flags)
  directionalScore: number; // explicit alias for clarity
  idealZones: VastuZone8[];
  idealZones16: VastuZone16[];
  entrancePada32: VastuEntrancePada32 | null;
  rationale: string;
  safetyOverrideNote: string | null;
  citation: string;
}

export interface VastuRemedyItem {
  id: string;
  tier: 0 | 1 | 2 | 3 | 4;
  tierLabel:
    | 'Tier 0 · Hard Safety Override (Mandatory)'
    | 'Tier 1 · Free Non-Structural Habit & Layout'
    | 'Tier 2 · Low-Cost Elemental & Lighting Balance'
    | 'Tier 3 · Moderate Non-Structural Furniture Shift'
    | 'Tier 4 · Structural Reference (New Build / Engineer Only)';
  isStructural: boolean;
  effortLevel: 'Immediate Safety' | 'Minimal Effort' | 'Low Effort' | 'Moderate Effort' | 'Structural Only (Avoid Demolition)';
  costTier: 'Life Safety Priority' | 'Free' | 'Low Cost' | 'Moderate Cost' | 'Reference Only';
  relatedZone: string;
  title: string;
  action: string;
  rationale: string;
  safetyGuardrail: string;
  citation: string;
}

export interface VastuElementBalanceRow {
  element: VastuElement;
  zones: string;
  markerCount: number;
  status: 'Balanced' | 'Attention Needed' | 'Unmapped';
  note: string;
}

export interface VastuEvaluationResult {
  northAngleDeg: number;
  northDirectionLabel: string;
  center: { x: number; y: number };
  plotDimensions: VastuPlotDimensions;
  safetyOverrideActive: boolean;
  activeSafetyHazards: Array<{
    key: keyof VastuSafetyAuditFlags;
    title: string;
    overrideRule: string;
  }>;
  proximityAlerts: VastuProximityAlert[];
  overallScore: number; // pure directional alignment score (0..100)
  directionalAlignmentScore: number;
  overallVerdict: 'Well Aligned' | 'Balanced with Minor Adjustments' | 'Needs Non-Structural Harmonizing' | 'Safety Action Required First';
  summaryHeadline: string;
  summaryCounts: {
    auspicious: number;
    acceptable: number;
    imbalanced: number;
    safetyOverridden: number;
  };
  brahmasthanaStatus: 'Open & Clear' | 'Occupied — Keep Light & Uncluttered' | 'Safety / Heavy Load Alert';
  brahmasthanaNote: string;
  markerEvaluations: VastuMarkerEvaluation[];
  elementBalance: VastuElementBalanceRow[];
  zone16Balance: VastuZone16BalanceRow[];
  entrancePadas: Array<{ markerId: string; label: string; pada: VastuEntrancePada32 }>;
  remedies: VastuRemedyItem[];
  personalChartHarmony: {
    lagnaSign: string;
    moonSign: string;
    primaryElement: VastuElement;
    favorableFacingZones: string;
    note: string;
  } | null;
  safetyPolicyStatement: string;
  citations: string[];
}

// ============================================================================
// PHASE 7: BIRTH TIME RECTIFICATION (BTR), RULE EDITOR & BACKTESTING LAB TYPES
// ============================================================================

export type BtrEventCategory =
  // Marriage & Spouses
  | 'engagement_relationship'
  | 'marriage_partnership'
  | 'second_marriage'
  | 'third_marriage'
  | 'spouse_milestone'
  | 'divorce_separation'
  | 'first_spouse_death'
  | 'second_spouse_death'
  | 'in_laws_event'
  // Children & Progeny (1st–4th)
  | 'first_child_birth'
  | 'first_child_death'
  | 'second_child_birth'
  | 'second_child_death'
  | 'third_child_birth'
  | 'third_child_death'
  | 'fourth_child_birth'
  | 'fourth_child_death'
  | 'children_progeny'
  | 'child_loss_crisis'
  | 'child_marriage_grandchild'
  | 'child_adoption'
  // Parents, Siblings & Extended Family
  | 'younger_sibling_birth'
  | 'younger_sibling_death'
  | 'elder_sibling_event'
  | 'elder_sibling_death'
  | 'sibling_birth'
  | 'sibling_loss_death'
  | 'mother_event'
  | 'mother_death_loss'
  | 'father_event'
  | 'father_death_loss'
  | 'maternal_grandparent_death'
  | 'paternal_grandparent_death'
  | 'parents_lineage'
  | 'family_member_death'
  // Foreign, Relocation & Homeland
  | 'foreign_job_career'
  | 'foreign_study_education'
  | 'return_to_homeland'
  | 'visa_pr_citizenship'
  | 'foreign_travel'
  // Finance, Career & Assets
  | 'first_job_start'
  | 'career_promotion'
  | 'job_change_transfer'
  | 'business_launch'
  | 'govt_service_authority'
  | 'job_loss_setback'
  | 'retirement_pension'
  | 'financial_gain'
  | 'financial_loss'
  | 'major_loan_mortgage'
  | 'inheritance_legacy'
  | 'property_relocation'
  | 'property_sale_moveout'
  | 'vehicle_purchase'
  | 'public_award_recognition'
  // Health, Accidents & Surgeries
  | 'accident_injury'
  | 'vehicle_accident'
  | 'surgery_hospitalization'
  | 'health_surgery'
  | 'chronic_illness_burnout'
  | 'sudden_crisis_escape'
  // Legal & Disputes
  | 'legal_case_loss'
  | 'legal_victory_settlement'
  // Education, Research & Spiritual
  | 'education_award'
  | 'competitive_exam_success'
  | 'publication_creative_patent'
  | 'spiritual_pilgrimage'
  | 'life_turning_point_d60';

export interface BtrLifeEvent {
  id: string;
  dateIso: string; // YYYY-MM-DD
  category: BtrEventCategory;
  label: string;
  split: 'training' | 'holdout';
  notes?: string;
}

export interface BtrLockedWeights {
  dasha: number; // Vimshottari MD/AD activation
  transit: number; // Saturn + Jupiter Double Transit & Gochara
  vargas: number; // D-9 / D-10 / D-7 / D-12 Lagna & lord alignment
  kp: number; // KP Placidus cusp Sub-Lord house significators
  chara: number; // Jaimini Chara Dasha Rashi activation
}

export interface BtrEventKpBreakdown {
  cuspHouse: number;
  csl: PlanetId;
  ssl: PlanetId;
  sslVerdict: 'Confirming' | 'Mixed' | 'Negating';
  cslPositiveWeight: number;
  cslNegationWeight: number;
  tenantLandlordStatus: 'Empty — Lord Primary' | 'Occupied — Tenants Primary';
  cuspalInterlinkStatus: 'Aligned' | 'Mixed Loop' | 'Self-Sabotage Loop';
  transitStarSubLocked: boolean;
  moonGoAheadMatched: boolean;
  signFertility: 'Fruitful' | 'Semi-Fruitful' | 'Barren / Slow Yield';
  cslPositionalStatus?: 'Self-Tenanted (Own Star)' | 'Untenanted (Direct)' | 'Tenanted';
  rpMatched?: boolean;
  degreeAspectHitCount?: number;
  transitDegreeHitCount?: number;
  punarphooApplied?: boolean;
  badhakaMarakaApplied?: boolean;
  fortunaMatched?: boolean;
  exchangeApplied?: boolean;
  deliveryModifierPenalty?: number;
  swaBhuktiDualNote?: string;
  note: string;
}

export interface BtrEventMatchDetail {
  eventId: string;
  dateIso: string;
  label: string;
  category: BtrEventCategory;
  split: 'training' | 'holdout';
  score: number; // 0..100
  components: {
    dasha: number;
    transit: number;
    vargas: number;
    kp: number;
    chara: number;
  };
  kpBreakdown?: BtrEventKpBreakdown;
  evidenceSummary: string;
}

export interface BtrClassicalDiagnostics {
  pranapadaSign: string;
  pranapadaAligned: boolean;
  pranapadaNote: string;
  kundaSign: string;
  kundaAligned: boolean;
  kundaNote: string;
  gulikaSign: string | null;
  gulikaAligned: boolean;
  gulikaNote: string;
  upapadaSign: string;
  upapadaHouse: number;
  ulMarriageHits: number;
  ulMarriageTotal: number;
  narayanaHits: number;
  narayanaTotal: number;
  summary: string;
}

export interface BtrCandidateWindow {
  rank: number; // 1, 2, 3
  windowStartTime: string; // HH:mm:ss
  windowEndTime: string; // HH:mm:ss
  peakTime: string; // HH:mm:ss
  peakDateIso: string; // YYYY-MM-DD (in case offset crosses midnight)
  peakOffsetMinutes: number;
  lagnaSign: string;
  lagnaDegreeFormatted: string;
  lagnaStarLord?: PlanetId;
  lagnaSubLord?: PlanetId;
  lagnaSubSubLord?: PlanetId;
  kpAuditSummary?: string;
  rankLabel?: string;
  bhavaSandhiCount?: number;
  exactContactHits?: number;
  shoolaHits?: number;
  bphsHits?: number;
  pindaSummary?: string;
  tithiPraveshaHits?: number;
  learnedWeightsApplied?: boolean;
  featureAuditSummary?: string;
  classicalDiagnostics?: BtrClassicalDiagnostics;
  d9Sign: string;
  d10Sign: string;
  d7Sign: string;
  d12Sign: string;
  trainingScore: number; // 0..100
  holdoutScore: number; // 0..100
  combinedScore: number; // 0..100
  componentAverages: {
    dasha: number;
    transit: number;
    vargas: number;
    kp: number;
    chara: number;
  };
  eventMatches: BtrEventMatchDetail[];
}

export interface BtrLooDropResult {
  droppedEventId: string;
  droppedEventLabel: string;
  originalTopOffsetMin: number;
  newTopOffsetMin: number;
  shiftMinutes: number;
  flippedWindow: boolean;
}

export interface BtrLooDiagnostic {
  isSensitive: boolean;
  flipsCount: number;
  summary: string;
  influentialEvents: BtrLooDropResult[];
}

export interface BtrScanResult {
  status: 'Candidate Window Identified' | 'Inconclusive';
  inconclusiveReasons: string[];
  lockStamp: {
    weights: BtrLockedWeights;
    weightHash: string;
    lockedAtIso: string;
  };
  searchWindow: {
    centerDateIso: string;
    centerTime: string;
    radiusMinutes: number;
    coarseStepMinutes: number;
    fineStepMinutes: number;
    totalCandidatesEvaluated: number;
  };
  eventCounts: {
    training: number;
    holdout: number;
    minRecommendedTraining: number;
    minRecommendedHoldout: number;
  };
  separationMarginPct: number;
  topWindows: BtrCandidateWindow[];
  scoreCurve: Array<{
    offsetMinutes: number;
    localTime: string;
    trainingScore: number;
    holdoutScore: number;
    lagnaSign: string;
    d9Sign: string;
  }>;
  leaveOneOut: BtrLooDiagnostic;
  learnedWeightsApplied?: boolean;
  kpAyanamsaVariant?: KpAyanamsaVariant;
  kpAyanamsaLabel?: string;
  kpFeatureSummary?: string;
  methodologyNote: string;
  citations: string[];
}

export type ResearchRuleTradition =
  | 'Parashari (BPHS)'
  | 'KP (Krishnamurti)'
  | 'Jaimini'
  | 'Nadi / Bhrigu'
  | 'Tajika'
  | 'Custom Research';

export type ResearchRuleDomain =
  | 'career_promotion'
  | 'marriage_partnership'
  | 'wealth_finance'
  | 'property_home'
  | 'foreign_travel'
  | 'education_exams'
  | 'children_progeny'
  | 'health_wellbeing';

export type ResearchRulePredicate =
  | { kind: 'planet_in_houses'; planet: PlanetId; houses: number[] }
  | { kind: 'house_lord_in_houses'; sourceHouse: number; targetHouses: number[] }
  | { kind: 'planet_dignity'; planet: PlanetId; dignities: DignityLevel[] }
  | { kind: 'aspect_on_house'; planet: PlanetId; targetHouse: number }
  | { kind: 'sav_house_min'; house: number; minBindus: number }
  | { kind: 'kp_cusp_sublord_signifies'; cuspHouse: number; targetHouses: number[] };

export interface ResearchRuleDefinition {
  id: string;
  title: string;
  tradition: ResearchRuleTradition;
  lineage: string;
  sourceCitation: string;
  domain: ResearchRuleDomain;
  enabled: boolean;
  isCustom: boolean;
  description: string;
  combinator: 'ALL' | 'ANY';
  predicates: ResearchRulePredicate[];
  createdAtIso: string;
  updatedAtIso: string;
}

export interface BacktestCohortCase {
  id: string;
  label: string;
  birthDate: string;
  birthTime: string;
  placeName: string;
  latitude: number;
  longitude: number;
  cohort: 'positive' | 'negative_control';
  domain: ResearchRuleDomain;
  notes: string;
  isBuiltIn?: boolean;
  split?: 'discovery' | 'holdout';
}

export interface BacktestCaseEvaluation {
  caseId: string;
  label: string;
  cohort: 'positive' | 'negative_control';
  split?: 'discovery' | 'holdout';
  birthYear?: number;
  lagnaSign: string;
  moonSign: string;
  fired: boolean;
  matchedPredicates: string[];
  failedPredicates: string[];
}

export interface BacktestHoldoutMetrics {
  totalCases: number;
  positiveCount: number;
  controlCount: number;
  positiveHitRate: number;
  controlFalsePositiveRate: number;
  liftRatio: number | null;
  fishersExactTwoTailedP: number;
  replicatedAtP05: boolean;
}

export interface BacktestRunResult {
  ruleId: string;
  ruleTitle: string;
  tradition: ResearchRuleTradition;
  lineage: string;
  sourceCitation: string;
  totalCases: number;
  positiveCount: number;
  controlCount: number;
  confusionMatrix: {
    tp: number;
    fn: number;
    fp: number;
    tn: number;
  };
  metrics: {
    positiveHitRate: number; // 0..1
    controlFalsePositiveRate: number; // 0..1
    sensitivity: number; // 0..1
    specificity: number; // 0..1
    precision: number; // 0..1
    liftRatio: number | null;
    oddsRatio: number | null;
    fishersExactTwoTailedP: number;
    bhFdrQValue?: number;
    rulesTestedCount?: number;
    significanceThreshold?: number;
    isSignificantAtFdr05?: boolean;
  };
  powerStatus?: 'Adequately Powered' | 'Underpowered (< 20 per arm)';
  powerWarning?: string | null;
  holdoutMetrics?: BacktestHoldoutMetrics | null;
  withinChartControlMetrics?: BacktestWithinChartControlMetrics | null;
  temporalHoldoutMetrics?: BacktestTemporalHoldoutMetrics | null;
  verdict:
    | 'Statistically Elevated Over Control (p < 0.05, FDR-adjusted)'
    | 'Statistically Elevated Over Control (Exploratory)'
    | 'No Clear Lift Over Negative Controls'
    | 'Underpowered Sample — Add More Charts';
  interpretation: string;
  cases: BacktestCaseEvaluation[];
  ranAtIso: string;
}

export interface BacktestWithinChartControlMetrics {
  chartsEvaluated: number;
  eventWindowHits: number;
  eventWindowsTotal: number;
  nonEventControlHits: number;
  nonEventControlsTotal: number;
  eventHitRate: number;
  nonEventFalsePositiveRate: number;
  withinChartLift: number | null;
  fishersExactP: number;
  note: string;
}

export interface BacktestTemporalHoldoutMetrics {
  cutoffYear: number;
  preCutoffCases: number;
  postCutoffCases: number;
  preCutoffHitRate: number | null;
  postCutoffHitRate: number | null;
  preCutoffControlFpr: number | null;
  postCutoffControlFpr: number | null;
  postCutoffPValue: number | null;
  holdsOutOfTime: boolean;
  note: string;
}

// =============================================================================
// FUTURE EVENT TIMING SCANNER (4-SYSTEM MASTER CONVERGENCE)
// =============================================================================

export type EventScannerDomainId =
  | 'career'
  | 'wealth'
  | 'marriage'
  | 'property'
  | 'children'
  | 'travel';

export type EventScannerHorizonYears = 1 | 3 | 5;

export type EventSystemGateStatus =
  | 'Confirmed'
  | 'Supportive'
  | 'Mixed / Friction'
  | 'Dormant';

export type EventWindowMasterVerdict =
  | 'Peak Convergence'
  | 'Strong Window'
  | 'Conditional / Friction'
  | 'Background / Prep';

export interface EventSystemVerdictCard {
  systemId: 'kp' | 'jaimini' | 'bphs' | 'bnn';
  systemName: string;
  status: EventSystemGateStatus;
  score: number; // 0..100
  shortSignal: string;
  technicalProof: string;
  frictionNote: string | null;
}

export interface ParashariSensitiveTransitHit {
  category:
    | 'Special Drekkana'
    | 'Special Navamsha'
    | 'Sensitive Point'
    | 'Special Nakshatra'
    | 'Gochara / BAV'
    | 'Tara Bala';
  planet: PlanetId;
  role: string; // e.g. 'MD', 'AD', 'PD', 'Slow Transit', 'Transit'
  label: string; // e.g. '88th Navamsha (Moon)', 'Sarpa Drekkana', '22nd Vainashika'
  tone: 'Supportive' | 'Turning Point' | 'Watchful';
  delta: number;
  note: string;
}

export interface EventSlowPlanetStation {
  planet: 'Jupiter' | 'Saturn';
  dateIso: string;
  stationType: 'Retrograde Station' | 'Direct Station';
  signName: string;
  degreeInSign: number;
  houseFromLagna?: number;
  isPersonalTrigger?: boolean;
  natalContactNote?: string;
  relevantDomains?: EventScannerDomainId[];
  note: string;
}

export interface EventEclipseWindow {
  dateIso: string;
  kind: 'Solar Eclipse Window' | 'Lunar Eclipse Window';
  signName: string;
  houseFromLagna: number;
  orbToNodeDeg: number;
  isPersonalTrigger?: boolean;
  natalContactNote?: string;
  relevantDomains?: EventScannerDomainId[];
  note: string;
}

export interface EventMoonTrigger {
  dateIso: string;
  signName: string;
  nakshatraName: string;
  reason: string;
}

export interface EventTimelineSamplePoint {
  dateIso: string;
  monthLabel: string;
  vimshottariChain: string;
  charaChain: string;
  convergenceScore: number; // 0..100 Signal Index
  systemsAgreeing: number; // 0..4
  verdict: EventWindowMasterVerdict;
  hasFriction: boolean;
  kpScore: number;
  jaiminiScore: number;
  bphsScore: number;
  bnnScore: number;
  jupiterSign: string;
  saturnSign: string;
  parashariSensitiveDelta?: number;
  parashariTransitHighlights?: string[];
  aspectMotionDelta?: number;
}

export interface ExactTransitContact {
  id: string;
  kind: 'Sign Ingress' | 'Retrograde Station' | 'Direct Station' | 'Nakshatra Crossing' | 'Exact Aspect' | 'Exact Conjunction';
  planet: PlanetId;
  timestampUtcIso: string;
  dateIso: string;
  targetLabel: string;
  targetLongitudeDeg?: number;
  transitLongitudeDeg: number;
  aspectAngleDeg?: number;
  signName: string;
  nakshatraName: string;
  motionState: 'Applying' | 'Exact' | 'Separating' | 'Stationary';
  speedDegPerDay: number;
  isRetrograde: boolean;
  passIndex?: number; // 1, 2, 3 for outer-planet triple passes
  totalPasses?: number;
  weight: number; // Applying > Separating
  note: string;
}

export interface TriplePassSummary {
  planet: PlanetId;
  targetLabel: string;
  aspectLabel: string;
  passes: Array<{
    passNumber: number;
    dateIso: string;
    timestampUtcIso: string;
    isRetrograde: boolean;
  }>;
  summary: string;
}

export interface DashaPatiGocharaTrigger {
  dashaLevel: 'MD' | 'AD' | 'PD';
  lord: PlanetId;
  triggerKind:
    | 'Own Natal Nakshatra'
    | 'Own Natal Sign'
    | 'Target Bhava Transit'
    | 'Target Bhava Aspect'
    | 'Slow Mover on Dasha Lord Nakshatra'
    | 'Slow Mover on Natal Moon Nakshatra';
  transitingPlanet: PlanetId;
  polarity: 'Supportive' | 'Intense' | 'Friction';
  note: string;
}

export interface DashaSandhiChidraFlag {
  isSandhiOrChidra: boolean;
  kind: 'MD Sandhi' | 'MD Chidra' | 'AD Sandhi' | 'AD Chidra' | null;
  daysToBoundary: number | null;
  note: string | null;
}

export interface PranaDayWindow {
  lord: PlanetId;
  startDateIso: string;
  endDateIso: string;
  durationHours: number;
  note: string;
}

export interface ThreeGateAudit {
  promisePassed: boolean;
  promiseScore: number; // 0..100
  promiseReason: string;
  activationPassed: boolean;
  activationScore: number; // 0..100
  activationReason: string;
  triggerPassed: boolean;
  triggerScore: number; // 0..100
  triggerReason: string;
  cappedByGate: 'None' | 'Natal Promise Gate' | 'Dasha/Yoga Activation Gate' | 'Dasha Sandhi/Chidra Variance Cap' | 'Birth-Time Boundary Cap';
  preCapScore: number;
  postCapScore: number;
}

export interface LookElsewhereNullSummary {
  permutationCount: number;
  expectedNullMaxScore: number;
  nullP95Score: number;
  observedMaxScore: number;
  globalEmpiricalPValue: number;
  significantWindowsCount: number;
  note: string;
}

export interface EventDetectedWindow {
  id: string;
  domainId: EventScannerDomainId;
  startDateIso: string;
  endDateIso: string;
  peakDateIso: string;
  refinedPeakTimestampIso?: string;
  peakPrecisionLabel?: string;
  durationLabel: string;
  verdict: EventWindowMasterVerdict;
  convergenceScore: number; // 0..100 Signal Index
  systemsAgreeing: number; // 0..4
  vimshottariChain: string;
  charaChain: string;
  headline: string;
  plainEnglishTakeaway: string;
  frictionFlags: string[];
  systemVerdicts: EventSystemVerdictCard[];
  jupiterSignAtPeak: string;
  saturnSignAtPeak: string;
  rahuSignAtPeak: string;
  parashariSensitiveDeltaAtPeak?: number;
  parashariSensitiveHitsAtPeak?: ParashariSensitiveTransitHit[];
  moonTriggers?: EventMoonTrigger[];
  stationsInWindow?: EventSlowPlanetStation[];
  eclipsesInWindow?: EventEclipseWindow[];
  exactContactsInWindow?: ExactTransitContact[];
  triplePassesInWindow?: TriplePassSummary[];
  dashaPatiTriggers?: DashaPatiGocharaTrigger[];
  dashaSandhiChidra?: DashaSandhiChidraFlag;
  pranaSubWindows?: PranaDayWindow[];
  gateAudit?: ThreeGateAudit;
  chartPercentileRank?: number; // 0..100 ("Top X% of windows in this chart")
  chartRankLabel?: string; // Plain-English label e.g. "Top 10% of windows"
  nullEmpiricalPValue?: number; // Empirical p-value vs circular-shift null model
  nullBhFdrQValue?: number; // Benjamini-Hochberg FDR q-value across windows
  boundaryAmbiguous?: boolean;
  boundaryAmbiguityReason?: string | null;
}

export interface EventDomainScanReport {
  domainId: EventScannerDomainId;
  label: string;
  shortLabel: string;
  primaryCusp: number;
  supportiveHouses: number[];
  counterHouses: number[];
  natalPromiseVerdict: 'Strong Natal Promise' | 'Moderate / Conditional' | 'Requires Effort / Mixed';
  natalPromiseNote: string;
  cslSummary: string;
  masterForecast: string; // 4-5 sentence plain-English synthesis
  peakWindows: EventDetectedWindow[];
  nextPeakWindow: EventDetectedWindow | null;
  peakConvergenceCount: number;
  strongWindowCount: number;
  frictionWindowCount: number;
  learnedWeightsUsed?: boolean;
  tithiPraveshaAlignment?: string;
  timelineSamples: EventTimelineSamplePoint[];
}

export interface FutureEventScanResult {
  startDateIso: string;
  endDateIso: string;
  horizonYears: EventScannerHorizonYears;
  sampleCount: number;
  sampleCadenceLabel: string;
  peakRefinementNote?: string;
  ayanamsaName: string;
  overallExecutiveSynthesis: string;
  birthTimeStability?: VerdictStabilityBadge;
  nullModelSummary?: LookElsewhereNullSummary;
  exactContacts?: ExactTransitContact[];
  triplePasses?: TriplePassSummary[];
  slowPlanetStations?: EventSlowPlanetStation[];
  eclipseWindows?: EventEclipseWindow[];
  domains: EventDomainScanReport[];
  classicalCitations: string[];
  computedAtIso: string;
}

export type BhavaSandhiBand = 'Deep Sandhi' | 'Sandhi' | 'Near Boundary' | 'Clear';

export interface BhavaSandhiRow {
  planet: PlanetId;
  houseNumber: number;
  distanceToBoundaryDeg: number;
  distanceToCuspCenterDeg: number;
  nearestBoundaryHouse: number;
  nearestBoundaryEdge: 'start' | 'end';
  band: BhavaSandhiBand;
  isSandhi: boolean;
  deliveryFactor: number; // 0.72..1.00
  penaltyPoints: number; // -8..0
  note: string;
}

export interface BhavaSandhiReport {
  rows: BhavaSandhiRow[];
  byPlanet: Record<PlanetId, BhavaSandhiRow>;
  affectedPlanets: PlanetId[];
  sandhiCount: number;
  thresholdDeg: number;
  summary: string;
  citation: string;
}

export type CompetingRiskCause = 'hit' | 'partial' | 'miss' | 'no_call';

export interface SurvivalCurvePoint {
  day: number;
  atRisk: number;
  survivalOverall: number;
  survivalCiLow: number;
  survivalCiHigh: number;
  cifHit: number;
  cifPartial: number;
  cifMiss: number;
  cifNoCall: number;
}

export interface LogRankTestResult {
  groupALabel: string;
  groupBLabel: string;
  groupAN: number;
  groupBN: number;
  groupAEvents: number;
  groupBEvents: number;
  chiSquare: number;
  pValue: number;
  note: string;
}

export interface CompetingRiskSummary {
  totalObservations: number;
  censoredCount: number;
  causeCounts: Record<CompetingRiskCause, number>;
  medianEventFreeDays: number | null;
  maxFollowUpDays: number;
  finalCifHit: number;
  finalCifPartial: number;
  finalCifMiss: number;
  finalCifNoCall: number;
  curve: SurvivalCurvePoint[];
  logRank: LogRankTestResult | null;
  summary: string;
}





