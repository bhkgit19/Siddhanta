import React, { useId, useState } from 'react';
import { HelpCircle } from 'lucide-react';

export interface GlossaryEntry {
  title: string;
  plain: string;
  citation?: string;
}

export const GLOSSARY: Record<string, GlossaryEntry> = {
  shadbala: {
    title: 'Shadbala (Six-Fold Planetary Strength)',
    plain:
      'Measures a planet’s raw capacity to deliver results across six factors: position, direction, time, motion, natural brightness, and aspects.',
    citation: 'BPHS Ch. 27',
  },
  argala: {
    title: 'Argala (Planetary Intervention)',
    plain:
      'Planets in the 2nd, 4th, and 11th houses from a house or planet actively support or intervene in its outcomes unless obstructed by Virodha Argala.',
    citation: 'Jaimini Upadesha Sutras',
  },
  bhava_chalit: {
    title: 'Bhava Chalit (Cuspal House Chart)',
    plain:
      'Shows which actual house a planet operates in based on exact degree cusps, which can differ from its Whole Sign (Rashi) placement.',
  },
  ayanamsa: {
    title: 'Ayanamsa (Sidereal Offset)',
    plain:
      'The angular shift between the tropical (seasonal) zodiac and the sidereal (fixed-star) zodiac. Lahiri is standard for Parashari; KP uses the Krishnamurti offset.',
  },
  sub_lord: {
    title: 'KP Sub-Lord',
    plain:
      'In Krishnamurti Paddhati, each star division is split into 9 unequal Vimshottari sub-parts. The cusp Sub-Lord decides whether a life promise manifests.',
  },
  ashtakavarga: {
    title: 'Ashtakavarga (Bindu Grid)',
    plain:
      'A 0–8 (individual) and 0–56 (Sarvashtakavarga) point system showing which zodiac signs are naturally supportive when planets transit through them.',
    citation: 'BPHS Ch. 66–72',
  },
  vargottama: {
    title: 'Vargottama',
    plain:
      'A planet occupying the exact same zodiac sign in both the main birth chart (D-1) and the Navamsha chart (D-9), indicating steady, reliable strength.',
  },
  vimshottari: {
    title: 'Vimshottari Dasha',
    plain:
      'A 120-year planetary timeline anchored to the Moon’s birth Nakshatra, divided into Mahadasha (major), Antardasha (sub), and Pratyantardasha (micro) periods.',
    citation: 'BPHS Ch. 46',
  },
  chara_dasha: {
    title: 'Jaimini Chara Dasha',
    plain:
      'A sign-based timing system whose durations depend on how far each sign’s lord sits from its sign, paired with movable significators (Chara Karakas).',
  },
  brier_score: {
    title: 'Brier Score',
    plain:
      'Measures probability forecast accuracy from 0.00 (perfect) to 1.00 (worst). A random 50/50 coin flip scores 0.25; lower is better.',
  },
  wilson_ci: {
    title: 'Wilson 95% Confidence Interval',
    plain:
      'Shows the plausible range for your true hit rate given the number of resolved predictions so far. Wider bands mean more logged outcomes are needed.',
  },
  platt_calibration: {
    title: 'Platt Logistic Calibration',
    plain:
      'Maps raw heuristic Signal Index scores (0–100) into empirical outcome probabilities once enough resolved predictions have been recorded in your journal.',
  },
  sensitive_navamsha: {
    title: 'Sensitive Navamsha & Drekkana Points',
    plain:
      'Specific karmic stress degrees (22nd Drekkana; 55th, 64th, 73rd, 88th, and 108th Navamshas) that flag periods requiring extra care or major turning points.',
  },
  sodhya_pinda: {
    title: 'Shodhya Pinda (Reduced Potency)',
    plain:
      'After Trikona and Ekadhipatya reductions, remaining bindus are multiplied by Rashi and Graha Gunakaras and summed to yield each planet’s classical potency and timing trigger base.',
    citation: 'BPHS Ch. 71',
  },
  kakshya: {
    title: 'Kakshya (3°45′ Micro-Segment)',
    plain:
      'Each 30° sign is divided into eight 3°45′ segments ruled by Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, and Lagna. Transits deliver strongly when the ruling contributor gave a bindu (1).',
    citation: 'BPHS Ch. 66',
  },
  vedha: {
    title: 'Gochara Vedha (Transit Obstruction)',
    plain:
      'An otherwise favorable transit from the Moon can be temporarily blocked if another planet sits in its paired Vedha house. Very strong BAV (5+) in a 30+ SAV sign resists minor Vedha.',
    citation: 'Phaladeepika Ch. 26',
  },
  chhidra_poorna: {
    title: 'Chhidra (0) & Poorna (8) Signs',
    plain:
      'A 0-bindu sign (Chhidra) is a thin, vulnerable link requiring pacing; an 8-bindu sign (Poorna) holds maximum saturation, which paradoxically can feel intense or over-demanding.',
  },
  muntha: {
    title: 'Muntha (Annual Progression)',
    plain:
      'In Tajika Varshaphala, the natal Ascendant advances one sign per completed year of life. Overlaying natal BAV/SAV onto the Muntha sign grades how smoothly the solar year unfolds.',
  },
  paka_lagna: {
    title: 'Paka Lagna (Lagna Lord Transit)',
    plain:
      'Tracking your Ascendant lord as it transits each sign’s SAV score. Months through 30+ SAV signs lift vitality and momentum; months under 25 call for steady pacing.',
  },
};

export type GlossaryKey = keyof typeof GLOSSARY;

interface GlossaryTermProps {
  termKey: GlossaryKey;
  label?: string;
  className?: string;
}

export const GlossaryTerm: React.FC<GlossaryTermProps> = ({ termKey, label, className = '' }) => {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  const entry = GLOSSARY[termKey];
  if (!entry) return <span>{label ?? termKey}</span>;

  return (
    <span className={`relative inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        className="inline-flex items-center gap-1 text-left border-b border-dotted border-[var(--border-strong)] hover:text-[var(--accent-primary)] hover:border-[var(--accent-primary)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-sm"
      >
        <span>{label ?? entry.title}</span>
        <HelpCircle className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute left-0 top-full mt-2 z-40 w-72 max-w-[80vw] rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] p-3 text-xs text-[var(--text-primary)] shadow-xl text-left font-normal leading-relaxed"
        >
          <span className="block font-semibold text-[var(--text-primary)] mb-1">{entry.title}</span>
          <span className="block text-[var(--text-secondary)]">{entry.plain}</span>
          {entry.citation && (
            <span className="block mt-1.5 text-[11px] font-mono text-[var(--text-muted)]">
              Ref: {entry.citation}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
