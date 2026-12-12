import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sprout } from 'lucide-react';
import {
  CORN_VARIETY_CATALOG,
  getVarietyCatalogItem,
  VARIETY_CATEGORY_LABELS,
  type CornVarietyCatalogItem,
} from '../../data/fertilizerKnowledge';
import type { SeedVarietyType } from '../../types/agronomy';

interface CornVarietySelectorProps {
  idPrefix: string;
  varietyType: SeedVarietyType;
  varietyCode?: string;
  onChange: (next: {
    varietyType: SeedVarietyType;
    varietyCode: string;
    varietyName: string;
  }) => void;
  compact?: boolean;
  defaultShowDetails?: boolean;
}

const CATEGORY_ORDER: Array<{ id: SeedVarietyType; shortLabel: string }> = [
  { id: 'hibrida', shortLabel: 'Hibrida' },
  { id: 'komposit', shortLabel: 'Komposit / OPV' },
  { id: 'jagung_manis', shortLabel: 'Jagung Manis' },
  { id: 'jagung_pulut', shortLabel: 'Jagung Pulut' },
];

export const CornVarietySelector: React.FC<CornVarietySelectorProps> = ({
  idPrefix,
  varietyType,
  varietyCode,
  onChange,
  compact = false,
  defaultShowDetails = false,
}) => {
  const activeVariety: CornVarietyCatalogItem = useMemo(
    () => getVarietyCatalogItem(varietyCode, varietyType),
    [varietyCode, varietyType]
  );

  const [detailsOpen, setDetailsOpen] = useState(defaultShowDetails);

  const categoryItems = useMemo(
    () => CORN_VARIETY_CATALOG.filter((item) => item.category === varietyType),
    [varietyType]
  );

  const handleSelectCategory = (nextCat: SeedVarietyType) => {
    const firstInCat =
      CORN_VARIETY_CATALOG.find((item) => item.category === nextCat) ?? CORN_VARIETY_CATALOG[0];
    onChange({
      varietyType: nextCat,
      varietyCode: firstInCat.code,
      varietyName: firstInCat.name,
    });
  };

  const handleSelectVarietyCode = (code: string) => {
    const found = CORN_VARIETY_CATALOG.find((item) => item.code === code);
    if (!found) return;
    onChange({
      varietyType: found.category,
      varietyCode: found.code,
      varietyName: found.name,
    });
  };

  return (
    <div className="space-y-2.5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor={`${idPrefix}-variety-select`}
            className="block text-xs font-bold text-[#141815]"
          >
            Pilih Varietas Jagung Produksi Indonesia ({CORN_VARIETY_CATALOG.length} Varietas)
          </label>
          <span className="text-[11px] font-medium text-[#57534E]">
            {VARIETY_CATEGORY_LABELS[varietyType]}
          </span>
        </div>

        {/* Category Segmented Buttons */}
        <div
          role="group"
          aria-label="Filter Kelompok Varietas Jagung"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2"
        >
          {CATEGORY_ORDER.map((cat) => {
            const active = varietyType === cat.id;
            const count = CORN_VARIETY_CATALOG.filter((i) => i.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectCategory(cat.id)}
                className={`min-h-[42px] min-w-0 px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1 transition-colors ${
                  active
                    ? 'bg-[#1C5D24] border-[#1C5D24] text-white'
                    : 'bg-[#F4F3EE] border-[#E5E2D9] text-[#141815] hover:bg-[#EAE7DE]'
                }`}
              >
                <span className="truncate">{cat.shortLabel}</span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums shrink-0">{count}</span>
              </button>
            );
          })}
        </div>

        <select
          id={`${idPrefix}-variety-select`}
          value={activeVariety.code}
          onChange={(e) => handleSelectVarietyCode(e.target.value)}
          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
        >
          {categoryItems.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name} — {item.harvestDaysRange} ({item.potentialTonHa.toFixed(1)} t/ha)
            </option>
          ))}
        </select>
      </div>

      {/* Researched Variety Agronomic Profile (Strengths & Weaknesses) */}
      <div className="rounded-xl border border-[#E5E2D9] bg-[#F4F3EE] p-3.5 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C5D24]">
              <Sprout className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="break-words">{activeVariety.name}</span>
            </div>
            <div className="text-[11px] text-[#57534E] tabular-nums break-words">
              {activeVariety.producer} · Panen {activeVariety.harvestDaysRange} ·{' '}
              {activeVariety.potentialLabel} · Split {activeVariety.splitsRecommended}×
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            aria-expanded={detailsOpen}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#D6D2C5] bg-white hover:bg-[#FAFAF7] text-[11px] font-bold text-[#1C5D24] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>{detailsOpen ? 'Tutup Karakteristik' : 'Keunggulan & Kelemahan'}</span>
            {detailsOpen ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {(detailsOpen || !compact) && detailsOpen && (
          <div className="pt-2 border-t border-[#E5E2D9] space-y-2.5 text-xs">
            <div className="text-[#57534E]">
              <strong className="text-[#141815]">Rekomendasi Lahan:</strong>{' '}
              {activeVariety.recommendedLand}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-white border border-[#E5E2D9] p-3 space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#1C5D24]">
                  Keunggulan Varietas
                </div>
                <ul className="list-disc list-inside space-y-1 text-[#141815] leading-relaxed">
                  {activeVariety.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-white border border-[#E5E2D9] p-3 space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#B45309]">
                  Kelemahan &amp; Catatan Lapangan
                </div>
                <ul className="list-disc list-inside space-y-1 text-[#141815] leading-relaxed">
                  {activeVariety.weaknesses.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
