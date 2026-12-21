import React from 'react';

export interface EnumOptionItem<T extends string> {
  value: T;
  label: string;
}

interface CustomEnumNoteFieldProps<T extends string> {
  idPrefix: string;
  label: string;
  placeholder: string;
  customText: string;
  onCustomTextChange: (value: string) => void;
  baselineValue: T;
  onBaselineChange: (value: T) => void;
  baselineOptions: Array<EnumOptionItem<T>>;
  hint?: string;
}

/**
 * Allows farmers to describe a real-world field condition outside preset options
 * while mapping calculations/storage to the closest valid agronomic baseline enum.
 */
export function CustomEnumNoteField<T extends string>({
  idPrefix,
  label,
  placeholder,
  customText,
  onCustomTextChange,
  baselineValue,
  onBaselineChange,
  baselineOptions,
  hint,
}: CustomEnumNoteFieldProps<T>) {
  return (
    <div className="mt-2 rounded-xl border border-tp-primary-border bg-tp-note p-3 space-y-2">
      <div>
        <label
          htmlFor={`${idPrefix}-custom-text`}
          className="block text-[11px] font-bold text-tp-primary-text mb-1"
        >
          {label}
        </label>
        <input
          id={`${idPrefix}-custom-text`}
          type="text"
          maxLength={120}
          placeholder={placeholder}
          value={customText}
          onChange={(e) => onCustomTextChange(e.target.value)}
          className="w-full min-h-[42px] px-3 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
        />
      </div>
      <div>
        <label
          htmlFor={`${idPrefix}-baseline-select`}
          className="block text-[10px] font-semibold text-tp-muted mb-1"
        >
          Acuan Perhitungan Terdekat
        </label>
        <select
          id={`${idPrefix}-baseline-select`}
          value={baselineValue}
          onChange={(e) => onBaselineChange(e.target.value as T)}
          className="w-full min-h-[40px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
        >
          {baselineOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {hint && (
        <p className="text-[11px] text-tp-muted leading-snug">{hint}</p>
      )}
    </div>
  );
}
