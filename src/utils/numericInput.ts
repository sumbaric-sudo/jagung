export interface NumericSanitizeOptions {
  allowDecimal?: boolean;
  allowNegative?: boolean;
}

/**
 * Sanitizes free-form numeric text input for desktop & mobile keyboards (including
 * Indonesian locale keyboards that use "," as the decimal separator).
 * Never forces an empty string back to "0" so users can erase and retype freely.
 */
export function sanitizeNumericInput(
  raw: string,
  options: NumericSanitizeOptions = {}
): string {
  const { allowDecimal = true, allowNegative = false } = options;
  if (!raw) return '';

  const trimmed = raw.trim();
  const isNeg = allowNegative && trimmed.startsWith('-');

  if (!allowDecimal) {
    const digitsOnly = trimmed.replace(/[^\d]/g, '');
    return isNeg ? (digitsOnly ? `-${digitsOnly}` : '-') : digitsOnly;
  }

  // Accept both Indonesian decimal comma "," and dot ".", keeping only the first separator as typed
  const cleanedChars = trimmed.replace(/[^0-9.,]/g, '');
  let cleaned = '';
  let hasDecimalSeparator = false;
  for (const ch of cleanedChars) {
    if (ch === '.' || ch === ',') {
      if (!hasDecimalSeparator) {
        cleaned += ch;
        hasDecimalSeparator = true;
      }
    } else {
      cleaned += ch;
    }
  }

  if (isNeg) {
    return cleaned ? `-${cleaned}` : '-';
  }
  return cleaned;
}

/**
 * Parses a numeric input string (supporting both "." and "," decimals) into a finite number,
 * returning NaN for empty or incomplete strings.
 */
export function parseNumericInput(raw: string): number {
  const trimmed = raw.trim().replace(/,/g, '.');
  if (!trimmed || trimmed === '.' || trimmed === '-' || trimmed === '-.') {
    return Number.NaN;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : Number.NaN;
}

/**
 * Parses a numeric input string with a safe fallback (for live calculators/previews).
 */
export function parseNumericOr(raw: string, fallback = 0): number {
  const parsed = parseNumericInput(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}
