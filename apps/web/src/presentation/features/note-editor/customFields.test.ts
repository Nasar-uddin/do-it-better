import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  parseDuration,
  parseSelectOptions,
  sameCustomFields,
} from './customFields.ts';

describe('custom fields helpers', () => {
  it('formats duration minutes cleanly', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(90)).toBe('1h 30m');
    expect(formatDuration(1440)).toBe('1d');
    expect(formatDuration(1530)).toBe('1d 1h 30m');
    expect(formatDuration(-5)).toBe('');
  });

  it('parses flexible duration inputs into minutes', () => {
    expect(parseDuration('90')).toBe(90);
    expect(parseDuration('45m')).toBe(45);
    expect(parseDuration('1.5h')).toBe(90);
    expect(parseDuration('2h 30m')).toBe(150);
    expect(parseDuration('2h30m')).toBe(150);
    expect(parseDuration('1d 2h 15m')).toBe(1575);
    expect(parseDuration('')).toBeNull();
    expect(parseDuration('   ')).toBeNull();
    expect(parseDuration('abc')).toBeNull();
    expect(parseDuration('2h foo')).toBeNull();
  });

  it('deduplicates and trims select options', () => {
    expect(parseSelectOptions(' Small, Medium , small, Large, , Small ')).toEqual([
      'Small',
      'Medium',
      'small',
      'Large',
    ]);
  });

  it('compares custom field maps treating missing and null as equal', () => {
    expect(sameCustomFields(undefined, {})).toBe(true);
    expect(sameCustomFields({ a: null }, {})).toBe(true);
    expect(sameCustomFields({ a: 'x', b: 90 }, { a: 'x', b: 90 })).toBe(true);
    expect(sameCustomFields({ a: 'x' }, { a: 'y' })).toBe(false);
    expect(sameCustomFields({ a: false }, { a: true })).toBe(false);
  });
});
