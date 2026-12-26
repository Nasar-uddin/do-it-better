import type {
  CustomFieldDefinition,
  CustomFieldsMap,
  CustomFieldType,
} from '../../../domain/index.ts';

export const CUSTOM_FIELD_TYPE_OPTIONS: {
  value: CustomFieldType;
  label: string;
}[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'select', label: 'Select' },
  { value: 'url', label: 'URL' },
  { value: 'duration', label: 'Duration' },
];

/**
 * Formats a non-negative duration in minutes as e.g. "1d 2h 30m", "1h 30m", or "45m".
 */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return '';
  const total = Math.round(minutes);
  if (total === 0) return '0m';

  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  return parts.join(' ');
}

/**
 * Parses human-friendly duration input into integer minutes.
 * Supports: "90" (minutes), "45m", "1.5h", "2h 30m", "1d 2h 15m".
 * Returns null when empty or invalid.
 */
export function parseDuration(input: string): number | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  // Bare number treated as minutes.
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const num = Number.parseFloat(trimmed);
    return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
  }

  const tokenRegex = /(\d+(?:\.\d+)?)\s*(d|h|m)/g;
  let totalMinutes = 0;
  let matchedLength = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(trimmed)) !== null) {
    const amount = Number.parseFloat(match[1] ?? '');
    const unit = match[2];
    if (!Number.isFinite(amount) || amount < 0) return null;
    if (unit === 'd') totalMinutes += amount * 1440;
    else if (unit === 'h') totalMinutes += amount * 60;
    else if (unit === 'm') totalMinutes += amount;
    matchedLength += match[0].length;
  }

  // Ensure no unrecognized trailing/extra characters remain.
  const strippedSpaces = trimmed.replace(/\s+/g, '');
  const matchedNoSpaces = trimmed
    .match(/(\d+(?:\.\d+)?)\s*(d|h|m)/g)
    ?.join('')
    .replace(/\s+/g, '');

  if (matchedLength === 0 || matchedNoSpaces !== strippedSpaces) {
    return null;
  }

  return Math.round(totalMinutes);
}

export function sameCustomFields(
  a: CustomFieldsMap | undefined,
  b: CustomFieldsMap | undefined,
): boolean {
  const mapA = a ?? {};
  const mapB = b ?? {};
  const keys = new Set([...Object.keys(mapA), ...Object.keys(mapB)]);
  for (const key of keys) {
    const valA = mapA[key] ?? null;
    const valB = mapB[key] ?? null;
    if (valA !== valB) return false;
  }
  return true;
}

export function createCustomFieldId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  return `cf-${slug || 'field'}-${Date.now().toString(36)}`;
}

export function parseSelectOptions(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

export function sanitizeFieldValueForDefinition(
  def: CustomFieldDefinition,
  raw: string | number | boolean | null | undefined,
): string | number | boolean | null {
  if (raw === undefined || raw === null) return null;
  if (def.type === 'checkbox') return Boolean(raw);
  if (def.type === 'number' || def.type === 'duration') {
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
  }
  return typeof raw === 'string' ? raw : String(raw);
}

export function buildDefaultCustomFields(
  definitions: CustomFieldDefinition[] | undefined,
): CustomFieldsMap {
  const result: CustomFieldsMap = {};
  if (!definitions) return result;
  for (const def of definitions) {
    if (def.defaultValue === undefined || def.defaultValue === null) continue;
    const sanitized = sanitizeFieldValueForDefinition(def, def.defaultValue);
    if (sanitized !== null && sanitized !== '') {
      result[def.id] = sanitized;
    }
  }
  return result;
}

export function formatDefaultValueSummary(
  def: CustomFieldDefinition,
): string | null {
  const { defaultValue } = def;
  if (defaultValue === undefined || defaultValue === null || defaultValue === '') {
    return null;
  }
  if (def.type === 'checkbox') {
    return defaultValue ? 'Yes' : 'No';
  }
  if (def.type === 'duration') {
    return typeof defaultValue === 'number' ? formatDuration(defaultValue) : null;
  }
  return String(defaultValue);
}
