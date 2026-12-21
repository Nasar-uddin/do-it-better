import { describe, expect, it } from 'vitest';
import {
  docToMarkdown,
  extractBacklinks,
  markdownToDoc,
  markdownToSafeHtml,
  sanitizeUrl,
} from './markdown.ts';

describe('note-editor markdown codec', () => {
  it('round-trips headings, inline formatting, lists, tasks, callouts, code blocks, and backlinks', () => {
    const source = [
      '# Project Spec',
      '',
      'Summary with **bold**, *italic*, ~~old~~, `code`, and [[Architecture|Arch Doc]].',
      '',
      '- [x] Set up schema',
      '- [ ] Add editor',
      '',
      '- Bullet one',
      '- Bullet two',
      '',
      '1. Step one',
      '2. Step two',
      '',
      '> [!WARNING]',
      '> Check version conflict handling.',
      '',
      '> Plain quote line.',
      '',
      '```ts',
      'const version = 1;',
      'console.log(version);',
      '```',
      '',
      '---',
      '',
      'See [docs](https://example.com/docs) for details.',
    ].join('\n');

    const doc = markdownToDoc(source);
    const roundTripped = docToMarkdown(doc);
    expect(roundTripped).toBe(source);
  });

  it('handles empty and whitespace-only markdown', () => {
    expect(docToMarkdown(markdownToDoc(''))).toBe('');
    expect(docToMarkdown(markdownToDoc('   \n\n  '))).toBe('');
  });

  it('extracts deduplicated [[Note]] backlinks outside code blocks and inline code', () => {
    const md = [
      'Link to [[Alpha]] and [[Beta|Second]] and [[Alpha]].',
      'Ignore `[[InlineCode]]` inside inline code.',
      '```md',
      'Ignore [[FencedCode]] inside fenced block.',
      '```',
      'And keep [[Gamma]].',
    ].join('\n');

    expect(extractBacklinks(md)).toEqual(['Alpha', 'Beta', 'Gamma']);
  });

  it('rejects unsafe URL protocols and allows safe ones', () => {
    expect(sanitizeUrl('https://example.com')).toBe('https://example.com');
    expect(sanitizeUrl('http://localhost:3000')).toBe('http://localhost:3000');
    expect(sanitizeUrl('mailto:dev@example.com')).toBe('mailto:dev@example.com');
    expect(sanitizeUrl('/notes/1')).toBe('/notes/1');
    expect(sanitizeUrl('#section')).toBe('#section');

    expect(sanitizeUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeUrl('JAVASCRIPT:alert(1)')).toBeNull();
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeUrl('vbscript:msgbox(1)')).toBeNull();
  });

  it('escapes raw HTML script payloads and blocks unsafe link hrefs during markdownToSafeHtml', () => {
    const xss =
      'Hello <script>alert("xss")</script> [click](javascript:alert(1))';
    const html = markdownToSafeHtml(xss);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('href=');
  });
});
