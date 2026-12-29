import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, FlaskConical } from 'lucide-react';
import type { BlockProfile, LabCorrection } from '../../types/agronomy';
import { parseNumericInput, sanitizeNumericInput } from '../../utils/numericInput';

interface LabCalibrationSectionProps {
  block: BlockProfile;
  antagonismAlerts: string[];
  labAdjustmentNotes: string[];
  onUpdateLab: (blockId: string, lab: LabCorrection) => void;
}

export const LabCalibrationSection: React.FC<LabCalibrationSectionProps> = ({
  block,
  antagonismAlerts,
  labAdjustmentNotes,
  onUpdateLab,
}) => {
  const [showLabCalibration, setShowLabCalibration] = useState(false);
  const [labBwd, setLabBwd] = useState(String(block.lab_correction?.bwdScore ?? 3.8));
  const [labPh, setLabPh] = useState(String(block.lab_correction?.soilPh ?? 5.6));
  const [labN, setLabN] = useState(String(block.lab_correction?.earLeafNPercent ?? 3.0));
  const [labP, setLabP] = useState(String(block.lab_correction?.earLeafPPercent ?? 0.3));
  const [labK, setLabK] = useState(String(block.lab_correction?.earLeafKPercent ?? 2.0));
  const [labMg, setLabMg] = useState(String(block.lab_correction?.earLeafMgPercent ?? 0.25));
  const [labSavedNotice, setLabSavedNotice] = useState(false);
  const [labError, setLabError] = useState('');

  useEffect(() => {
    setLabBwd(String(block.lab_correction?.bwdScore ?? 3.8));
    setLabPh(String(block.lab_correction?.soilPh ?? 5.6));
    setLabN(String(block.lab_correction?.earLeafNPercent ?? 3.0));
    setLabP(String(block.lab_correction?.earLeafPPercent ?? 0.3));
    setLabK(String(block.lab_correction?.earLeafKPercent ?? 2.0));
    setLabMg(String(block.lab_correction?.earLeafMgPercent ?? 0.25));
    setLabSavedNotice(false);
    setLabError('');
  }, [block.id, block.lab_correction]);

  const handleSaveLab = (e: React.FormEvent) => {
    e.preventDefault();
    const parseLabField = (raw: string, min: number, max: number, label: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return { valid: true as const, value: undefined };
      const num = parseNumericInput(trimmed);
      if (!Number.isFinite(num) || num < min || num > max) {
        return {
          valid: false as const,
          error: `Nilai ${label} harus berada pada rentang ${min}–${max}.`,
        };
      }
      return { valid: true as const, value: num };
    };

    const rBwd = parseLabField(labBwd, 1, 6, 'Skor BWD');
    const rPh = parseLabField(labPh, 3, 9, 'PUTK pH Tanah');
    const rN = parseLabField(labN, 0, 10, 'Daun Tongkol N (%)');
    const rP = parseLabField(labP, 0, 5, 'Daun Tongkol P (%)');
    const rK = parseLabField(labK, 0, 10, 'Daun Tongkol K (%)');
    const rMg = parseLabField(labMg, 0, 5, 'Daun Tongkol Mg (%)');

    const firstInvalid = [rBwd, rPh, rN, rP, rK, rMg].find((r) => !r.valid);
    if (firstInvalid && !firstInvalid.valid) {
      setLabError(firstInvalid.error);
      setLabSavedNotice(false);
      return;
    }

    setLabError('');
    onUpdateLab(block.id, {
      bwdScore: rBwd.valid ? rBwd.value : undefined,
      soilPh: rPh.valid ? rPh.value : undefined,
      earLeafNPercent: rN.valid ? rN.value : undefined,
      earLeafPPercent: rP.valid ? rP.value : undefined,
      earLeafKPercent: rK.valid ? rK.value : undefined,
      earLeafMgPercent: rMg.valid ? rMg.value : undefined,
    });
    setLabSavedNotice(true);
  };

  return (
    <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
      <button
        type="button"
        onClick={() => setShowLabCalibration((v) => !v)}
        aria-expanded={showLabCalibration}
        className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 bg-tp-note hover:bg-tp-note text-left transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <FlaskConical className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-tp-ink truncate">
              Kalibrasi BWD, PUTK &amp; Daun Tongkol (Mode Pakar)
            </h2>
            <p className="text-[11px] text-tp-muted tabular-nums truncate">
              BWD: {labBwd || '—'} · pH PUTK: {labPh || '—'} · N:{labN || '—'}% P:{labP || '—'}% K:{labK || '—'}%
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-tp-primary-text shrink-0">
          <span className="hidden sm:inline">{showLabCalibration ? 'Tutup' : 'Ubah'}</span>
          {showLabCalibration ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {showLabCalibration && (
        <div className="p-4 sm:p-5 border-t border-tp-border space-y-4">
          <form onSubmit={handleSaveLab} noValidate className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
            <div>
              <label htmlFor="lab-bwd" className="block text-xs font-bold text-tp-ink mb-1">
                Skor BWD
              </label>
              <input
                id="lab-bwd"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labBwd}
                onChange={(e) => setLabBwd(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-ph" className="block text-xs font-bold text-tp-ink mb-1">
                PUTK pH Tanah
              </label>
              <input
                id="lab-ph"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labPh}
                onChange={(e) => setLabPh(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-n" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf N (%)
              </label>
              <input
                id="lab-n"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labN}
                onChange={(e) => setLabN(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-p" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf P (%)
              </label>
              <input
                id="lab-p"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labP}
                onChange={(e) => setLabP(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-k" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf K (%)
              </label>
              <input
                id="lab-k"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labK}
                onChange={(e) => setLabK(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-mg" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf Mg (%)
              </label>
              <input
                id="lab-mg"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labMg}
                onChange={(e) => setLabMg(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="col-span-2 sm:col-span-2 lg:col-span-1 min-h-[44px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold transition-colors"
            >
              Terapkan Kalibrasi
            </button>
          </form>

          {labError && (
            <div role="alert" className="p-3 rounded-xl bg-tp-danger-soft text-tp-danger-text text-xs font-semibold">
              {labError}
            </div>
          )}

          {labSavedNotice && (
            <div className="text-xs font-bold text-tp-primary-text">
              Data BWD, PUTK, dan Daun Tongkol tersimpan; matriks dosis telah dikalibrasi ulang.
            </div>
          )}

          {antagonismAlerts.map((alert, i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-sm font-semibold text-tp-danger-text"
            >
              {alert}
            </div>
          ))}

          {labAdjustmentNotes.length > 0 && (
            <ul className="space-y-1 text-xs text-tp-muted list-disc list-inside">
              {labAdjustmentNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};
