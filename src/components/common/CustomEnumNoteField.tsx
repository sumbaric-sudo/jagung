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
    <div className="mt-2 rounded-xl border border-[#1C5D24]/25 dark:border-[#6EE07E]/25 bg-[#F4F3EE] dark:bg-[#131914] p-3 space-y-2">
      <div>
        <label
          htmlFor={`${idPrefix}-custom-text`}
          className="block text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E] mb-1"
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
          className="w-full min-h-[42px] px-3 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
        />
      </div>
      <div>
        <label
          htmlFor={`${idPrefix}-baseline-select`}
          className="block text-[10px] font-semibold text-[#57534E] dark:text-[#A4B2A6] mb-1"
        >
          Acuan Perhitungan Terdekat
        </label>
        <select
          id={`${idPrefix}-baseline-select`}
          value={baselineValue}
          onChange={(e) => onBaselineChange(e.target.value as T)}
          className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
        >
          {baselineOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      {hint && (
        <p className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] leading-snug">{hint}</p>
      )}
    </div>
  );
}
