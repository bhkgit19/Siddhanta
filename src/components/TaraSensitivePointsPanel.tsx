import React, { useMemo } from 'react';
import type { CalculationResult, PlanetId, VargaId } from '../shared/types';
import { resolveSensitivePointsFromCalc } from '../engine/sensitivePoints';
import { TaraChakraSection } from './chart/TaraChakraSection';
import { SensitiveDivisionalPointsSection } from './chart/SensitiveDivisionalPointsSection';
import { FixedZodiacDegreesSection } from './chart/FixedZodiacDegreesSection';
import { SpecialNakshatrasSection } from './chart/SpecialNakshatrasSection';
import { SphutasDrekkanasSection } from './chart/SphutasDrekkanasSection';

interface TaraSensitivePointsPanelProps {
  calcResult: CalculationResult;
  selectedPlanet: PlanetId | null;
  onSelectPlanet: (planet: PlanetId | null) => void;
  onSelectVarga: (vargaId: VargaId) => void;
}

export const TaraSensitivePointsPanel: React.FC<TaraSensitivePointsPanelProps> = ({
  calcResult,
  selectedPlanet,
  onSelectPlanet,
  onSelectVarga,
}) => {
  const sp = useMemo(() => resolveSensitivePointsFromCalc(calcResult), [calcResult]);
  const zsp = sp.zodiacSpecialPoints;

  const renderTargetLink = (target: PlanetId | 'Lagna') => {
    if (target === 'Lagna') {
      return <span className="font-semibold text-[var(--tone-danger)]">Lagna</span>;
    }
    const active = selectedPlanet === target;
    return (
      <button
        type="button"
        onClick={() => onSelectPlanet(active ? null : target)}
        className={`font-semibold underline-offset-2 hover:underline ${
          active ? 'text-[var(--tone-danger)]' : 'text-[var(--accent-primary)]'
        }`}
      >
        {target}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <TaraChakraSection
        sp={sp}
        selectedPlanet={selectedPlanet}
        onSelectPlanet={onSelectPlanet}
      />

      <SensitiveDivisionalPointsSection
        sp={sp}
        selectedPlanet={selectedPlanet}
        onSelectPlanet={onSelectPlanet}
        onSelectVarga={onSelectVarga}
      />

      {zsp && (
        <FixedZodiacDegreesSection zsp={zsp} renderTargetLink={renderTargetLink} />
      )}

      {zsp && (
        <SpecialNakshatrasSection
          zsp={zsp}
          janmaNakshatraName={sp.janmaNakshatraName}
          renderTargetLink={renderTargetLink}
        />
      )}

      {zsp && (
        <SphutasDrekkanasSection
          calcResult={calcResult}
          zsp={zsp}
          renderTargetLink={renderTargetLink}
        />
      )}
    </div>
  );
};
