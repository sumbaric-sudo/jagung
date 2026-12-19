import React from 'react';
import { calculateCustomSpacingPopulation } from '../../utils/customOptions';
import { parseNumericInput, sanitizeNumericInput } from '../../utils/numericInput';

interface CustomSpacingFieldsProps {
  idPrefix: string;
  areaHa: number;
  rowCm: string;
  colCm: string;
  seedsPerHole: string;
  onRowCmChange: (value: string) => void;
  onColCmChange: (value: string) => void;
  onSeedsPerHoleChange: (value: string) => void;
  showPopulationSummary?: boolean;
}

/**
 * Reusable inputs for custom corn planting spacing (cm × cm + seeds per hole)
 * so farmers can enter real field geometry when presets do not match.
 */
export const CustomSpacingFields: React.FC<CustomSpacingFieldsProps> = ({
  idPrefix,
  areaHa,
  rowCm,
  colCm,
  seedsPerHole,
  onRowCmChange,
  onColCmChange,
  onSeedsPerHoleChange,
  showPopulationSummary = true,
}) => {
  const rowNum = parseNumericInput(rowCm);
  const colNum = parseNumericInput(colCm);
  const seedsNum = Math.round(parseNumericInput(seedsPerHole)) || 1;
  const result = calculateCustomSpacingPopulation(
    areaHa > 0 ? areaHa : 1,
    rowNum,
    colNum,
    seedsNum
  );

  const cls =
    'w-full min-h-[44px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]';

  return (
    <div className="mt-2 rounded-xl border border-[#1C5D24]/25 dark:border-[#6EE07E]/25 bg-[#F4F3EE] dark:bg-[#131914] p-3 space-y-2">
      <div className="text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E]">
        Input Jarak Tanam Aktual
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label
            htmlFor={`${idPrefix}-custom-row`}
            className="block text-[10px] font-semibold text-[#57534E] dark:text-[#A4B2A6] mb-1"
          >
            Antar baris (cm)
          </label>
          <input
            id={`${idPrefix}-custom-row`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="80"
            value={rowCm}
            onChange={(e) => onRowCmChange(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
            className={cls}
          />
        </div>
        <div>
          <label
            htmlFor={`${idPrefix}-custom-col`}
            className="block text-[10px] font-semibold text-[#57534E] dark:text-[#A4B2A6] mb-1"
          >
            Dalam baris (cm)
          </label>
          <input
            id={`${idPrefix}-custom-col`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="20"
            value={colCm}
            onChange={(e) => onColCmChange(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
            className={cls}
          />
        </div>
        <div>
          <label
            htmlFor={`${idPrefix}-custom-seeds`}
            className="block text-[10px] font-semibold text-[#57534E] dark:text-[#A4B2A6] mb-1"
          >
            Biji / lubang
          </label>
          <input
            id={`${idPrefix}-custom-seeds`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="1"
            value={seedsPerHole}
            onChange={(e) => onSeedsPerHoleChange(sanitizeNumericInput(e.target.value, { allowDecimal: false }))}
            className={cls}
          />
        </div>
      </div>
      {showPopulationSummary && (
        <p className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] tabular-nums leading-snug">
          {result ? (
            <>
              Estimasi: <strong className="text-[#141815] dark:text-[#F1F5F1]">{result.plantsPerHa.toLocaleString('id-ID')} tan/ha</strong>
              {areaHa > 0 && (
                <>
                  {' '}· total petak{' '}
                  <strong className="text-[#1C5D24] dark:text-[#6EE07E]">
                    {result.totalPlants.toLocaleString('id-ID')} tanaman
                  </strong>
                </>
              )}
              . Acuan dosis terdekat: <strong>{result.nearestEnum}</strong>.
            </>
          ) : (
            'Isi antar baris (10–300 cm) dan dalam baris (5–200 cm) untuk menghitung populasi otomatis.'
          )}
        </p>
      )}
    </div>
  );
};
