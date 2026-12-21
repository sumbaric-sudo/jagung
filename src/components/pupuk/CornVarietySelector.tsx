import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sprout } from 'lucide-react';
import {
  CORN_VARIETY_CATALOG,
  getVarietyCatalogItem,
  VARIETY_CATEGORY_LABELS,
  type CornVarietyCatalogItem,
} from '../../data/fertilizerKnowledge';
import type { SeedVarietyType } from '../../types/agronomy';
import { CUSTOM_OPTION_VALUE } from '../../utils/customOptions';

interface CornVarietySelectorProps {
  idPrefix: string;
  varietyType: SeedVarietyType;
  varietyCode?: string;
  varietyName?: string;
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
  varietyName,
  onChange,
  compact = false,
  defaultShowDetails = false,
}) => {
  const isCustomVariety = varietyCode === 'CUSTOM';
  const activeVariety: CornVarietyCatalogItem = useMemo(
    () => getVarietyCatalogItem(isCustomVariety ? undefined : varietyCode, varietyType),
    [isCustomVariety, varietyCode, varietyType]
  );

  const [detailsOpen, setDetailsOpen] = useState(defaultShowDetails);

  const categoryItems = useMemo(
    () => CORN_VARIETY_CATALOG.filter((item) => item.category === varietyType),
    [varietyType]
  );

  const handleSelectCategory = (nextCat: SeedVarietyType) => {
    if (isCustomVariety) {
      onChange({
        varietyType: nextCat,
        varietyCode: 'CUSTOM',
        varietyName: varietyName || '',
      });
      return;
    }
    const firstInCat =
      CORN_VARIETY_CATALOG.find((item) => item.category === nextCat) ?? CORN_VARIETY_CATALOG[0];
    onChange({
      varietyType: nextCat,
      varietyCode: firstInCat.code,
      varietyName: firstInCat.name,
    });
  };

  const handleSelectVarietyCode = (code: string) => {
    if (code === CUSTOM_OPTION_VALUE) {
      onChange({
        varietyType,
        varietyCode: 'CUSTOM',
        varietyName: isCustomVariety ? varietyName || '' : '',
      });
      return;
    }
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
            className="block text-xs font-bold text-tp-ink"
          >
            Pilih Varietas Jagung Produksi Indonesia ({CORN_VARIETY_CATALOG.length} Varietas)
          </label>
          <span className="text-[11px] font-medium text-tp-muted">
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
                    ? 'bg-tp-primary border-tp-primary text-white'
                    : 'bg-tp-note border-tp-border text-tp-ink hover:bg-tp-note-hover'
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
          value={isCustomVariety ? CUSTOM_OPTION_VALUE : activeVariety.code}
          onChange={(e) => handleSelectVarietyCode(e.target.value)}
          className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink"
        >
          {categoryItems.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name} — {item.harvestDaysRange} ({item.potentialTonHa.toFixed(1)} t/ha)
            </option>
          ))}
          <option value={CUSTOM_OPTION_VALUE}>
            Lainnya (Input nama varietas / lokal manual)...
          </option>
        </select>

        {isCustomVariety && (
          <div className="mt-2 rounded-xl border border-tp-primary-border bg-tp-note p-3 space-y-1.5">
            <label
              htmlFor={`${idPrefix}-variety-custom-name`}
              className="block text-[11px] font-bold text-tp-primary-text"
            >
              Nama Varietas / Benih Lokal Aktual
            </label>
            <input
              id={`${idPrefix}-variety-custom-name`}
              type="text"
              maxLength={120}
              placeholder="Contoh: Jagung Lokal NTT / Pionir P-36 / Syngenta Baru"
              value={varietyName || ''}
              onChange={(e) =>
                onChange({
                  varietyType,
                  varietyCode: 'CUSTOM',
                  varietyName: e.target.value,
                })
              }
              className="w-full min-h-[44px] px-3 rounded-lg border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink"
            />
            <p className="text-[11px] text-tp-muted leading-snug">
              Nama varietas ini disimpan utuh pada data petak. Acuan dosis pupuk sementara mengikuti kelompok{' '}
              <strong>{VARIETY_CATEGORY_LABELS[varietyType]}</strong>.
            </p>
          </div>
        )}
      </div>

      {/* Researched Variety Agronomic Profile (Strengths & Weaknesses) */}
      <div className="rounded-xl border border-tp-border bg-tp-note p-3 sm:p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-tp-primary-text min-w-0">
            <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isCustomVariety
                ? varietyName?.trim() || 'Varietas Kustom (Input Manual)'
                : activeVariety.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            aria-expanded={detailsOpen}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note text-[11px] font-bold text-tp-primary-text inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            <span className="sm:hidden">{detailsOpen ? 'Tutup' : 'Detail'}</span>
            <span className="hidden sm:inline">
              {detailsOpen ? 'Tutup Karakteristik' : 'Keunggulan & Kelemahan'}
            </span>
            {detailsOpen ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 pt-2 border-t border-tp-border text-[11px] tabular-nums">
          <div className="min-w-0">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-tp-muted">
              Produsen
            </dt>
            <dd className="font-bold text-tp-ink truncate mt-0.5">
              {activeVariety.producer}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-tp-muted">
              Umur Panen
            </dt>
            <dd className="font-bold text-tp-ink truncate mt-0.5">
              {activeVariety.harvestDaysRange}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-tp-muted">
              Potensi (14% KA)
            </dt>
            <dd className="font-bold text-tp-primary-text truncate mt-0.5">
              {activeVariety.potentialTonHa.toFixed(1).replace('.', ',')} ton/ha
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-tp-muted">
              Jadwal Split
            </dt>
            <dd className="font-bold text-tp-ink truncate mt-0.5">
              {activeVariety.splitsRecommended}× aplikasi
            </dd>
          </div>
        </dl>

        {(detailsOpen || !compact) && detailsOpen && (
          <div className="pt-2 border-t border-tp-border space-y-2.5 text-xs">
            <div className="text-tp-muted">
              <strong className="text-tp-ink">Rekomendasi Lahan:</strong>{' '}
              {activeVariety.recommendedLand}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-tp-surface border border-tp-border p-3 space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-tp-primary-text">
                  Keunggulan Varietas
                </div>
                <ul className="list-disc list-inside space-y-1 text-tp-ink leading-relaxed">
                  {activeVariety.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-tp-surface border border-tp-border p-3 space-y-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-tp-accent-icon">
                  Kelemahan &amp; Catatan Lapangan
                </div>
                <ul className="list-disc list-inside space-y-1 text-tp-ink leading-relaxed">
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
