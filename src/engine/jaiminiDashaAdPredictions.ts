import type {
  AscendantInfo,
  JaiminiResult,
  PlanetId,
  PlanetPosition,
} from '../shared/types.ts';
import { SIGNS, getWholeSignHouse } from './parashari.ts';
import {
  computeArgalaForSign,
  getJaiminiRashiAspectTargets,
  getPlanetArgalaWeight,
  resolveJaiminiSignLord,
} from './jaimini.ts';
import type { JaiminiClassicalExtrasBundle } from './jaiminiClassicalExtras.ts';
import {
  applyClassicalExtrasToPredictions,
  type JaiminiAspectTone,
  type JaiminiAspectVerdict,
  type JaiminiLifeAspectId,
  type JaiminiLifeAspectPrediction,
} from './jaiminiLifePredictions.ts';

const NATURAL_BENEFICS = new Set<PlanetId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const NATURAL_MALEFICS = new Set<PlanetId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

interface AspectSpec {
  id: JaiminiLifeAspectId;
  title: string;
  domainTag: string;
  houses: number[];
  karakas: string[];
  arudhas: string[];
  favoredSystems: RegExp;
  actionHint: string;
  watchHint: string;
}

const ASPECT_SPECS: AspectSpec[] = [
  {
    id: 'career',
    title: 'Career, Status & Leadership',
    domainTag: 'H10 · AmK · A10',
    houses: [10, 1, 6, 11],
    karakas: ['AmK', 'AK'],
    arudhas: ['A10', 'AL'],
    favoredSystems: /chara|varnada|pada|kendraadi|lagnamsaka/i,
    actionHint: 'Step forward into visible ownership, formal leadership, or long-horizon projects tied to the active Antardasha sign.',
    watchHint: 'Avoid over-committing politically or forcing promotions; build durable competence and document achievements.',
  },
  {
    id: 'wealth',
    title: 'Wealth, Income & Resources',
    domainTag: 'H2 · H11 · AL · SL',
    houses: [2, 11, 5, 9],
    karakas: ['AmK', 'AK'],
    arudhas: ['AL', 'A2', 'A11'],
    favoredSystems: /sudasa|chara|pada|narayana/i,
    actionHint: 'Consolidate recurring cash flow, negotiate fair value, and prioritize disciplined compounding over speculation.',
    watchHint: 'Keep extra liquidity buffers and scrutinize variable expenses, commitments, and informal lending.',
  },
  {
    id: 'marriage',
    title: 'Marriage & Partnerships',
    domainTag: 'H7 · DK · UL',
    houses: [7, 2, 11, 12],
    karakas: ['DK'],
    arudhas: ['UL', 'A7'],
    favoredSystems: /navamsha|chara|narayana|yogardha/i,
    actionHint: 'Invest in honest, shared planning and rituals of trust; constructive dialogue deepens long-term alignment.',
    watchHint: 'Slow down during reactive moments; clarity on expectations and practical fairness prevents recurring friction.',
  },
  {
    id: 'children_education',
    title: 'Children, Creativity & Education',
    domainTag: 'H5 · PK · A5',
    houses: [5, 4, 9],
    karakas: ['PK'],
    arudhas: ['A5'],
    favoredSystems: /chara|trikona|navamsha|lagnamsaka/i,
    actionHint: 'Channel curiosity into structured study, teaching, creative output, or attentive mentorship.',
    watchHint: 'Prevent scatter by finishing one high-value milestone before launching the next.',
  },
  {
    id: 'home_property',
    title: 'Home, Property & Inner Comfort',
    domainTag: 'H4 · MK · A4',
    houses: [4, 2, 12],
    karakas: ['MK'],
    arudhas: ['A4'],
    favoredSystems: /narayana|mandooka|chara|kendraadi/i,
    actionHint: 'Favor grounding upgrades, calm domestic routines, and carefully vetted real-estate or relocation moves.',
    watchHint: 'Build realistic timelines and inspection buffers for repairs, leases, or property paperwork.',
  },
  {
    id: 'health_obstacles',
    title: 'Health, Vitality & Obstacles',
    domainTag: 'H1 · H6 · H8 · GK',
    houses: [1, 6, 8, 12],
    karakas: ['GK'],
    arudhas: ['A6', 'A8'],
    favoredSystems: /shoola|niryana|sthira/i,
    actionHint: 'Maintain steady sleep, hydration, preventive checkups, and measured exertion to convert effort into resilience.',
    watchHint: 'Respect fatigue early—especially during 6/8/12 sign links—and treat obstacles as pacing cues, not alarms.',
  },
  {
    id: 'fortune_travel',
    title: 'Fortune, Mentors & Long Travel',
    domainTag: 'H9 · H12 · BK · A9',
    houses: [9, 12, 3],
    karakas: ['BK', 'AK'],
    arudhas: ['A9', 'A3'],
    favoredSystems: /trikona|mandooka|narayana|drig/i,
    actionHint: 'Stay open to mentors, cross-cultural horizons, publishing, and purpose-driven travel that stretches perspective.',
    watchHint: 'Double-check logistics, visas, and advisor credibility before committing major resources abroad.',
  },
  {
    id: 'spirituality',
    title: 'Spirituality, Purpose & Inner Growth',
    domainTag: 'H9 · H12 · AK · KL',
    houses: [12, 9, 5, 8],
    karakas: ['AK'],
    arudhas: ['A9'],
    favoredSystems: /drig|navamsha|lagnamsaka|sthira/i,
    actionHint: 'Carve quiet daily space for contemplation, service, and aligning external ambitions with deeper personal values.',
    watchHint: 'Balance solitude with grounded responsibility so inner reflection fuels clarity rather than withdrawal.',
  },
];

function scoreToMeta(score: number): { verdict: JaiminiAspectVerdict; tone: JaiminiAspectTone } {
  if (score >= 76) return { verdict: 'Strong Momentum', tone: 'positive' };
  if (score >= 63) return { verdict: 'Supportive', tone: 'supportive' };
  if (score >= 50) return { verdict: 'Steady Foundation', tone: 'neutral' };
  if (score >= 38) return { verdict: 'Mixed / Watchful', tone: 'warning' };
  return { verdict: 'Requires Vigilance', tone: 'caution' };
}

function clamp(n: number): number {
  return Math.max(18, Math.min(95, Math.round(n)));
}

function signRelationLabel(offset: number): { label: string; delta: number } {
  if (offset === 1) return { label: 'Same Sign (1/1 — Concentrated Focus)', delta: 8 };
  if (offset === 5 || offset === 9) return { label: `Trinal (${offset}/9 — Harmonious Flow)`, delta: 9 };
  if (offset === 4 || offset === 10) return { label: `Kendra (${offset} — Active Execution)`, delta: 6 };
  if (offset === 7) return { label: 'Opposite Axis (7/7 — Mutual Visibility)', delta: 5 };
  if (offset === 2 || offset === 11) return { label: `2/11 Axis (${offset} — Steady Growth)`, delta: 4 };
  if (offset === 3) return { label: '3rd from MD (Initiative & Effort)', delta: 2 };
  if (offset === 6 || offset === 8 || offset === 12) return { label: `Dusthana (${offset} — Pivot / Adjustment)`, delta: -6 };
  return { label: `House ${offset}`, delta: 0 };
}

export function buildJaiminiDashaAdLifePredictions(params: {
  systemName: string;
  mdSignName: string | null;
  adSignName: string | null;
  periodRange?: string | null;
  ascendant: AscendantInfo;
  planets: PlanetPosition[];
  jaimini: JaiminiResult;
  transitPlanets?: Array<{ id: PlanetId; signIndex: number }>;
  extras?: JaiminiClassicalExtrasBundle | null;
}): JaiminiLifeAspectPrediction[] {
  const {
    systemName,
    mdSignName,
    adSignName,
    periodRange = null,
    ascendant,
    planets,
    jaimini,
    transitPlanets = [],
    extras = null,
  } = params;

  const resolvedMdIdx = mdSignName
    ? SIGNS.findIndex((s) => s.english.toLowerCase() === mdSignName.toLowerCase())
    : -1;
  const mdIdx = resolvedMdIdx >= 0 ? resolvedMdIdx : ascendant.signIndex;
  const resolvedAdIdx = adSignName
    ? SIGNS.findIndex((s) => s.english.toLowerCase() === adSignName.toLowerCase())
    : -1;
  const adIdx = resolvedAdIdx >= 0 ? resolvedAdIdx : mdIdx;

  const mdSign = SIGNS[mdIdx].english;
  const adSign = SIGNS[adIdx].english;
  const mdHouse = getWholeSignHouse(mdIdx, ascendant.signIndex);
  const adHouse = getWholeSignHouse(adIdx, ascendant.signIndex);
  const adFromMd = getWholeSignHouse(adIdx, mdIdx);
  const rel = signRelationLabel(adFromMd);

  const mdLordRes = resolveJaiminiSignLord(mdIdx, planets);
  const adLordRes = resolveJaiminiSignLord(adIdx, planets);
  const mdLordPos = planets.find((p) => p.id === mdLordRes.lord);
  const adLordPos = planets.find((p) => p.id === adLordRes.lord);
  const mdLordHouse = mdLordPos ? getWholeSignHouse(mdLordPos.signIndex, ascendant.signIndex) : mdHouse;
  const adLordHouse = adLordPos ? getWholeSignHouse(adLordPos.signIndex, ascendant.signIndex) : adHouse;

  const mdLordWeight = mdLordPos
    ? getPlanetArgalaWeight({ id: mdLordPos.id, signIndex: mdLordPos.signIndex })
    : { weight: 1, dignityTag: 'neutral', isBenefic: false };
  const adLordWeight = adLordPos
    ? getPlanetArgalaWeight({ id: adLordPos.id, signIndex: adLordPos.signIndex })
    : { weight: 1, dignityTag: 'neutral', isBenefic: false };

  const mdOccupants = planets.filter((p) => p.signIndex === mdIdx).map((p) => p.id);
  const adOccupants = planets.filter((p) => p.signIndex === adIdx).map((p) => p.id);
  const mdAspects = new Set(getJaiminiRashiAspectTargets(mdIdx));
  const mutualRashiDrishti = mdIdx === adIdx || mdAspects.has(adIdx);

  const natalSimple = planets.map((p) => ({ id: p.id, signIndex: p.signIndex }));
  const mdArgala = computeArgalaForSign(mdIdx, natalSimple);
  const adArgala = computeArgalaForSign(adIdx, natalSimple);
  const mdArgalaNet = Number(mdArgala.reduce((s, e) => s + (e.netWeight ?? 0), 0).toFixed(2));
  const adArgalaNet = Number(adArgala.reduce((s, e) => s + (e.netWeight ?? 0), 0).toFixed(2));

  const mdActiveShubha = mdArgala.some((e) => e.status === 'Net Active' && e.argalaNature === 'Shubha');
  const adActiveShubha = adArgala.some((e) => e.status === 'Net Active' && e.argalaNature === 'Shubha');

  const mdTransitOcc = transitPlanets.filter((tp) => tp.signIndex === mdIdx).map((tp) => tp.id);
  const adTransitOcc = transitPlanets.filter((tp) => tp.signIndex === adIdx).map((tp) => tp.id);

  const karakaByPlanet = new Map<PlanetId, string[]>();
  for (const ck of jaimini.charaKarakas) {
    const arr = karakaByPlanet.get(ck.planet) ?? [];
    arr.push(ck.code);
    karakaByPlanet.set(ck.planet, arr);
  }

  const basePredictions: JaiminiLifeAspectPrediction[] = ASPECT_SPECS.map((spec) => {
    let score = 52;
    const keyFactors: Array<{ label: string; detail: string }> = [
      {
        label: `${mdSign} / ${adSign} Axis`,
        detail: `H${mdHouse} / H${adHouse} · ${rel.label}`,
      },
      {
        label: 'MD & AD Lords',
        detail: `${mdLordRes.lord} (H${mdLordHouse}, ${mdLordWeight.dignityTag}) · ${adLordRes.lord} (H${adLordHouse}, ${adLordWeight.dignityTag})`,
      },
    ];

    // 1. MD / AD sign & lord placement against aspect target houses
    const mdDirect = spec.houses.includes(mdHouse);
    const adDirect = spec.houses.includes(adHouse);
    const mdLordHit = spec.houses.includes(mdLordHouse);
    const adLordHit = spec.houses.includes(adLordHouse);

    if (mdDirect) score += 8;
    if (adDirect) score += 8;
    if (mdLordHit) score += 5;
    if (adLordHit) score += 5;

    // 2. AD-from-MD relationship & mutual Rashi Drishti
    score += rel.delta;
    if (mutualRashiDrishti && adIdx !== mdIdx) {
      score += 5;
      keyFactors.push({
        label: 'Mutual Rashi Drishti',
        detail: `${mdSign} ↔ ${adSign} reinforce each other directly`,
      });
    }

    // 3. Domain Chara Karaka occupation or lordship
    const activeKarakaHits: string[] = [];
    for (const kCode of spec.karakas) {
      const ck = jaimini.charaKarakas.find((c) => c.code === kCode);
      if (!ck) continue;
      if (ck.signIndex === mdIdx || ck.signIndex === adIdx) {
        score += 6;
        activeKarakaHits.push(`${ck.code} (${ck.planet}) in ${ck.signIndex === mdIdx ? mdSign : adSign}`);
      } else if (mdAspects.has(ck.signIndex)) {
        score += 3;
        activeKarakaHits.push(`${ck.code} (${ck.planet}) aspected by MD`);
      }
      if (ck.planet === mdLordRes.lord || ck.planet === adLordRes.lord) {
        score += 4;
        activeKarakaHits.push(`${ck.code} rules active MD/AD`);
      }
    }
    if (activeKarakaHits.length > 0) {
      keyFactors.push({
        label: 'Karaka Activation',
        detail: Array.from(new Set(activeKarakaHits)).slice(0, 2).join(' · '),
      });
    }

    // 4. Relevant Arudha Pada linkage
    const arudhaHits: string[] = [];
    for (const code of spec.arudhas) {
      const pada = jaimini.arudhaPadas.find((a) => a.code === code);
      if (!pada) continue;
      if (pada.padaSignIndex === mdIdx || pada.padaSignIndex === adIdx) {
        score += 5;
        arudhaHits.push(`${pada.code} in ${pada.padaSignName}`);
      } else if (getJaiminiRashiAspectTargets(mdIdx).includes(pada.padaSignIndex) || getJaiminiRashiAspectTargets(adIdx).includes(pada.padaSignIndex)) {
        score += 2;
        arudhaHits.push(`${pada.code} (${pada.padaSignName}) aspected`);
      }
    }
    if (arudhaHits.length > 0) {
      keyFactors.push({
        label: 'Arudha Link',
        detail: arudhaHits.slice(0, 2).join(' · '),
      });
    }

    // 5. Dignity & benefic/malefic balance of MD/AD lords + occupants
    const lordAvgWt = (mdLordWeight.weight + adLordWeight.weight) / 2;
    if (lordAvgWt >= 1.35) score += 4;
    else if (lordAvgWt <= 0.7) score -= 4;

    const allOcc = Array.from(new Set([...mdOccupants, ...adOccupants]));
    const benOcc = allOcc.filter((p) => NATURAL_BENEFICS.has(p)).length;
    const malOcc = allOcc.filter((p) => NATURAL_MALEFICS.has(p)).length;
    if (spec.id === 'health_obstacles') {
      if (malOcc > benOcc && (mdHouse === 6 || mdHouse === 8 || adHouse === 6 || adHouse === 8)) {
        score -= 8;
      } else if (benOcc > 0) {
        score += 4;
      }
    } else {
      score += Math.min(6, benOcc * 2) - Math.min(5, malOcc * 1.5);
    }

    // 6. Weighted Argala on MD/AD
    if (mdActiveShubha || adActiveShubha) score += 3;
    if (mdArgalaNet + adArgalaNet < -1) score -= 3;
    keyFactors.push({
      label: 'Weighted Argala',
      detail: `MD ${mdArgalaNet >= 0 ? '+' : ''}${mdArgalaNet} · AD ${adArgalaNet >= 0 ? '+' : ''}${adArgalaNet}`,
    });

    // 7. System-specific emphasis bonus
    if (spec.favoredSystems.test(systemName)) {
      keyFactors.push({
        label: 'System Lens',
        detail: `${systemName} directly prioritizes this domain`,
      });
      if (spec.id !== 'health_obstacles') score += 3;
    }

    // 8. Live transit presence inside MD/AD signs
    if (mdTransitOcc.length > 0 || adTransitOcc.length > 0) {
      keyFactors.push({
        label: 'Live Transits',
        detail: `${mdTransitOcc.length ? `MD: ${mdTransitOcc.join('/')}` : ''}${mdTransitOcc.length && adTransitOcc.length ? ' · ' : ''}${adTransitOcc.length ? `AD: ${adTransitOcc.join('/')}` : ''}`,
      });
    }

    const finalScore = clamp(score);
    const meta = scoreToMeta(finalScore);

    const occNote =
      allOcc.length > 0
        ? `Planets occupying these signs (${allOcc.map((p) => `${p}${karakaByPlanet.get(p)?.length ? `[${karakaByPlanet.get(p)!.join('/')}]` : ''}`).join(', ')}) add tangible texture.`
        : 'Both signs are unoccupied, shifting emphasis directly to their lords and Rashi Drishti links.';

    const mdAdHeadline =
      mdDirect && adDirect
        ? `Direct double activation of ${spec.title.toLowerCase()} during ${mdSign}–${adSign}.`
        : mdDirect || adDirect
          ? `${mdDirect ? mdSign : adSign} directly engages ${spec.title.toLowerCase()} while ${adFromMd === 6 || adFromMd === 8 || adFromMd === 12 ? 'demanding steady adjustments' : 'supporting measured follow-through'}.`
          : adFromMd === 6 || adFromMd === 8 || adFromMd === 12
            ? `Indirect ${adFromMd}th-house friction between ${mdSign} and ${adSign} calls for pacing.`
            : `${mdSign}–${adSign} works indirectly on ${spec.title.toLowerCase()} with ${rel.delta >= 5 ? 'constructive rhythm' : 'steady background movement'}.`;

    const detailedReading =
      `Under ${systemName} (${mdSign} MD / ${adSign} AD${periodRange ? `, ${periodRange}` : ''}), ` +
      `${mdSign} activates house H${mdHouse} (lord ${mdLordRes.lord} in H${mdLordHouse}, ${mdLordWeight.dignityTag}) and ` +
      `${adSign} activates H${adHouse} (lord ${adLordRes.lord} in H${adLordHouse}, ${adLordWeight.dignityTag}). ` +
      `From MD to AD is a ${rel.label.toLowerCase()}${mutualRashiDrishti && adIdx !== mdIdx ? ' with mutual Rashi Drishti linking both signs' : ''}. ` +
      `${occNote} Weighted natal Argala sits at ${mdArgalaNet >= 0 ? '+' : ''}${mdArgalaNet} on ${mdSign} and ${adArgalaNet >= 0 ? '+' : ''}${adArgalaNet} on ${adSign}.` +
      `${activeKarakaHits.length > 0 ? ` Key Karaka trigger: ${activeKarakaHits[0]}.` : ''}`;

    return {
      id: spec.id,
      title: spec.title,
      domainTag: spec.domainTag,
      verdict: meta.verdict,
      tone: meta.tone,
      score: finalScore,
      headline: mdAdHeadline,
      detailedReading,
      keyFactors: keyFactors.slice(0, 8),
      practicalGuidance: finalScore >= 60 ? spec.actionHint : spec.watchHint,
      classicalBasis: `${systemName} · ${mdSign} (${mdLordRes.lord}) / ${adSign} (${adLordRes.lord}) · Rashi Drishti, Karakas, Arudhas, Weighted Argala, Special Lagnas, KL, Devatas & Divisional Layers`,
    };
  });

  return applyClassicalExtrasToPredictions(basePredictions, extras);
}
