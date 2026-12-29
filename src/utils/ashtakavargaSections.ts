export interface DeepSectionLink {
  id: string;
  /** Short label used for the deep-section chip strip and breadcrumbs. */
  label: string;
  /** Descriptive title used by search / recents. */
  title: string;
  blurb: string;
  keywords: string;
}

/**
 * Single registry for the 14 Ashtakavarga deep-dive sections. Drives:
 * - the in-page jump chips (`AshtakavargaPredictionPanel`)
 * - route aliases + search catalog entries (generated, not hand-maintained)
 * - breadcrumb labels
 */
export const DEEP_SECTION_LINKS: DeepSectionLink[] = [
  {
    id: 'av-paired-bhavas',
    label: 'Paired Bhavas',
    title: 'Paired Bhavas (Ashtakavarga)',
    blurb: 'Arudha-style paired house bindus and life-area cross-readings',
    keywords: 'paired bhavas houses arudha cross reading ashtakavarga',
  },
  {
    id: 'av-graha-bindu-phala',
    label: 'Graha Bindu Phala',
    title: 'Graha Bindu Phala',
    blurb: 'Planet-wise bindu fruition and transit activation notes',
    keywords: 'graha bindu phala planet fruit results ashtakavarga',
  },
  {
    id: 'av-pinda-triggers',
    label: 'Pinda Triggers',
    title: 'Shodhya Pinda Transit Triggers',
    blurb: 'Rashi/Nakshatra multiplication rules for Jupiter & Saturn triggers',
    keywords: 'shodhya pinda trigger nakshatra rashi gunakara yoga pinda kakshya pinda',
  },
  {
    id: 'av-sade-sati',
    label: 'Sade Sati',
    title: 'Sade Sati & Saturn Transits (Ashtakavarga)',
    blurb: 'Saturn transit phases over the Moon with bindu support',
    keywords: 'sade sati saturn transit moon ashtakavarga',
  },
  {
    id: 'av-samudaya',
    label: 'Samudaya',
    title: 'Samudaya Ashtakavarga (Collective Groups)',
    blurb: 'Collective planetary groups and shared bindu strengths',
    keywords: 'samudaya ashtakavarga collective group sum bindus',
  },
  {
    id: 'av-lagna-bav',
    label: 'Lagna BAV',
    title: 'Lagna Ashtakavarga (49 Bindus · BPHS Ch. 66)',
    blurb: 'Ascendant 8×12 benefic table (49 bindus), vitality & self-initiative',
    keywords: 'lagna ashtakavarga ascendant bav 49 bindus vitality bphs 66 constitution',
  },
  {
    id: 'av-chhidra-poorna',
    label: 'Chhidra & Poorna',
    title: 'Chhidra (0-Bindu) & Poorna (8-Bindu) Signs',
    blurb: 'Weak links and saturation signs in planetary BAV tables',
    keywords: 'chhidra poorna zero bindu hole void full 8 bindu ashtakavarga',
  },
  {
    id: 'av-gunakaras',
    label: 'Gunakaras',
    title: 'Gunakara Multiplication Factors',
    blurb: 'Rashi and Nakshatra gunakara factors used in Pinda calculations',
    keywords: 'gunakara multiplication factor rashi nakshatra pinda ashtakavarga',
  },
  {
    id: 'av-kakshya-yoga-pinda',
    label: 'Kakshya & Yoga Pinda',
    title: 'Kakshya & Yoga Pinda',
    blurb: 'Micro-kakshya transit grid and Yoga Pinda timing',
    keywords: 'kakshya yoga pinda micro grid transit ashtakavarga',
  },
  {
    id: 'av-vayavya',
    label: 'Vayavya',
    title: 'Vayavya Ashtakavarga',
    blurb: 'Age-span house groups and momentum phases',
    keywords: 'vayavya age span house group ashtakavarga',
  },
  {
    id: 'av-prasna',
    label: 'Prasna',
    title: 'Prasna Ashtakavarga',
    blurb: 'Horary bindu evaluation for question charts',
    keywords: 'prasna horary question ashtakavarga bindu',
  },
  {
    id: 'av-varshaphala',
    label: 'Varshaphala',
    title: 'Varshaphala Ashtakavarga',
    blurb: 'Annual solar-return bindu support for the year ahead',
    keywords: 'varshaphala annual solar return year ashtakavarga',
  },
  {
    id: 'av-rare-concepts',
    label: 'Rare Concepts',
    title: 'Rare Ashtakavarga Concepts',
    blurb: 'Classical edge rules, exceptions and rarely used techniques',
    keywords: 'rare concepts classical edge rules exceptions ashtakavarga',
  },
  {
    id: 'av-specialized',
    label: 'Specialized',
    title: 'Specialized Ashtakavarga Techniques',
    blurb: 'Navamsha D-9 AV, Shodhana variants, Medini lens & micro kakshyas',
    keywords: 'specialized d9 navamsha shodhana medini kakshya ashtakavarga advanced',
  },
];

export const DEEP_SECTION_ID_SET = new Set(DEEP_SECTION_LINKS.map((s) => s.id));

export function getDeepSectionLink(id: string): DeepSectionLink | undefined {
  return DEEP_SECTION_LINKS.find((s) => s.id === id);
}
