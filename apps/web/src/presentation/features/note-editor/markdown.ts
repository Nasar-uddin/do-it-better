import type { JSONContent } from '@tiptap/react';
import DOMPurify from 'dompurify';

export const CALLOUT_TYPES = [
  'note',
  'tip',
  'important',
  'warning',
  'caution',
] as const;

export type CalloutType = (typeof CALLOUT_TYPES)[number];

const CALLOUT_TYPE_SET = new Set<string>(CALLOUT_TYPES);

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function sanitizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol) ? trimmed : null;
  } catch {
    return null;
  }
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Sanitizes HTML output against XSS using DOMPurify in browser contexts.
 */
export function sanitizeRenderedHtml(html: string): string {
  if (typeof window !== 'undefined' && typeof DOMPurify.sanitize === 'function') {
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p',
        'br',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'strong',
        'em',
        's',
        'code',
        'pre',
        'blockquote',
        'ul',
        'ol',
        'li',
        'hr',
        'a',
        'div',
        'span',
        'input',
        'label',
      ],
      ALLOWED_ATTR: [
        'href',
        'target',
        'rel',
        'class',
        'type',
        'checked',
        'disabled',
        'data-type',
        'data-checked',
        'data-callout',
        'data-backlink',
        'data-label',
      ],
      ALLOW_DATA_ATTR: false,
    });
  }
  return escapeHtml(html);
}

/**
 * Extracts unique [[Note Title]] or [[Note Title|Alias]] targets from Markdown,
 * ignoring fenced code blocks and inline code spans.
 */
export function extractBacklinks(markdown: string): string[] {
  const results: string[] = [];
  const seen = new Set<string>();
  const lines = markdown.replaceAll('\r\n', '\n').split('\n');
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    // Strip inline code spans before scanning for [[...]].
    const stripped = line.replace(/`[^`]*`/g, '');
    const regex = /\[\[([^\]|]+?)(?:\|[^\]]+?)?\]\]/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(stripped)) !== null) {
      const target = match[1]?.trim();
      if (target && !seen.has(target)) {
        seen.add(target);
        results.push(target);
      }
    }
  }

  return results;
}

type InlineMark =
  | { type: 'bold' }
  | { type: 'italic' }
  | { type: 'strike' }
  | { type: 'code' }
  | { type: 'link'; attrs: { href: string; target?: string; rel?: string } };

function makeTextNode(text: string, marks: InlineMark[]): JSONContent {
  if (marks.length === 0) {
    return { type: 'text', text };
  }
  return { type: 'text', text, marks };
}

function parseInline(input: string, activeMarks: InlineMark[] = []): JSONContent[] {
  const nodes: JSONContent[] = [];
  let i = 0;
  let buffer = '';

  const flush = () => {
    if (buffer) {
      nodes.push(makeTextNode(buffer, activeMarks));
      buffer = '';
    }
  };

  while (i < input.length) {
    // Escaped character
    if (input[i] === '\\' && i + 1 < input.length) {
      buffer += input[i + 1];
      i += 2;
      continue;
    }

    // Inline code `...`
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end > i + 1) {
        flush();
        nodes.push(
          makeTextNode(input.slice(i + 1, end), [
            ...activeMarks,
            { type: 'code' },
          ]),
        );
        i = end + 1;
        continue;
      }
    }

    // Backlink [[Target]] or [[Target|Label]]
    if (input.startsWith('[[', i)) {
      const end = input.indexOf(']]', i + 2);
      if (end > i + 2) {
        const inner = input.slice(i + 2, end);
        const pipeIndex = inner.indexOf('|');
        const target = (pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner).trim();
        const label =
          pipeIndex >= 0 ? inner.slice(pipeIndex + 1).trim() : null;
        if (target) {
          flush();
          nodes.push({
            type: 'backlink',
            attrs: {
              target,
              label: label && label.length > 0 ? label : null,
            },
          });
          i = end + 2;
          continue;
        }
      }
    }

    // Link [text](url)
    if (input[i] === '[') {
      const closeBracket = input.indexOf(']', i + 1);
      if (closeBracket > i + 1 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          const linkText = input.slice(i + 1, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen);
          const safeUrl = sanitizeUrl(rawUrl);
          if (safeUrl) {
            flush();
            nodes.push(
              ...parseInline(linkText, [
                ...activeMarks,
                {
                  type: 'link',
                  attrs: {
                    href: safeUrl,
                    target: '_blank',
                    rel: 'noopener noreferrer nofollow',
                  },
                },
              ]),
            );
            i = closeParen + 1;
            continue;
          }
        }
      }
    }

    // Bold **...**
    if (input.startsWith('**', i)) {
      const end = input.indexOf('**', i + 2);
      if (end > i + 2) {
        flush();
        nodes.push(
          ...parseInline(input.slice(i + 2, end), [
            ...activeMarks,
            { type: 'bold' },
          ]),
        );
        i = end + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (input.startsWith('~~', i)) {
      const end = input.indexOf('~~', i + 2);
      if (end > i + 2) {
        flush();
        nodes.push(
          ...parseInline(input.slice(i + 2, end), [
            ...activeMarks,
            { type: 'strike' },
          ]),
        );
        i = end + 2;
        continue;
      }
    }

    // Italic *...*
    if (input[i] === '*' && input[i + 1] !== '*' && input[i + 1] !== ' ') {
      const end = input.indexOf('*', i + 1);
      if (end > i + 1 && input[end - 1] !== ' ') {
        flush();
        nodes.push(
          ...parseInline(input.slice(i + 1, end), [
            ...activeMarks,
            { type: 'italic' },
          ]),
        );
        i = end + 1;
        continue;
      }
    }

    buffer += input[i];
    i += 1;
  }

  flush();
  return nodes;
}

function paragraphNode(text: string): JSONContent {
  const content = parseInline(text);
  return content.length > 0
    ? { type: 'paragraph', content }
    : { type: 'paragraph' };
}

function parseBlockLines(lines: string[]): JSONContent[] {
  const blocks: JSONContent[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';

    // Blank line
    if (line.trim() === '') {
      i += 1;
      continue;
    }

    // Fenced code block ```lang
    const fenceMatch = /^```(\S*)\s*$/.exec(line);
    if (fenceMatch) {
      const language = fenceMatch[1] || null;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? '')) {
        codeLines.push(lines[i] ?? '');
        i += 1;
      }
      if (i < lines.length) {
        i += 1;
      }
      const codeText = codeLines.join('\n');
      blocks.push({
        type: 'codeBlock',
        attrs: { language },
        content: codeText ? [{ type: 'text', text: codeText }] : undefined,
      });
      continue;
    }

    // Horizontal rule
    if (/^(?:---|\*\*\*|___)\s*$/.test(line.trim())) {
      blocks.push({ type: 'horizontalRule' });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,6})\s+(.*)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1]?.length ?? 1;
      const text = headingMatch[2] ?? '';
      const content = parseInline(text);
      blocks.push({
        type: 'heading',
        attrs: { level },
        content: content.length > 0 ? content : undefined,
      });
      i += 1;
      continue;
    }

    // Blockquote / Callout (> [!NOTE])
    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? '')) {
        quoteLines.push((lines[i] ?? '').replace(/^>\s?/, ''));
        i += 1;
      }

      const firstQuoteLine = quoteLines[0] ?? '';
      const calloutMatch = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i.exec(
        firstQuoteLine.trim(),
      );
      if (calloutMatch) {
        const rawType = (calloutMatch[1] ?? 'note').toLowerCase();
        const calloutType: CalloutType = CALLOUT_TYPE_SET.has(rawType)
          ? (rawType as CalloutType)
          : 'note';
        const restFirst = calloutMatch[2]?.trim();
        const innerLines = restFirst
          ? [restFirst, ...quoteLines.slice(1)]
          : quoteLines.slice(1);
        const innerBlocks = parseBlockLines(innerLines);
        blocks.push({
          type: 'callout',
          attrs: { type: calloutType },
          content: innerBlocks.length > 0 ? innerBlocks : [{ type: 'paragraph' }],
        });
      } else {
        const innerBlocks = parseBlockLines(quoteLines);
        blocks.push({
          type: 'blockquote',
          content: innerBlocks.length > 0 ? innerBlocks : [{ type: 'paragraph' }],
        });
      }
      continue;
    }

    // Task list (- [ ] / - [x])
    if (/^\s*[-*+]\s+\[([ xX])\]\s+/.test(line)) {
      const items: JSONContent[] = [];
      while (i < lines.length && /^\s*[-*+]\s+\[([ xX])\]\s+/.test(lines[i] ?? '')) {
        const match = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(lines[i] ?? '');
        const checked = (match?.[1] ?? ' ').toLowerCase() === 'x';
        const text = match?.[2] ?? '';
        items.push({
          type: 'taskItem',
          attrs: { checked },
          content: [paragraphNode(text)],
        });
        i += 1;
      }
      blocks.push({ type: 'taskList', content: items });
      continue;
    }

    // Bullet list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: JSONContent[] = [];
      while (
        i < lines.length &&
        /^\s*[-*+]\s+/.test(lines[i] ?? '') &&
        !/^\s*[-*+]\s+\[([ xX])\]\s+/.test(lines[i] ?? '')
      ) {
        const text = (lines[i] ?? '').replace(/^\s*[-*+]\s+/, '');
        items.push({
          type: 'listItem',
          content: [paragraphNode(text)],
        });
        i += 1;
      }
      blocks.push({ type: 'bulletList', content: items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const startMatch = /^\s*(\d+)\.\s+/.exec(line);
      const start = startMatch ? Number.parseInt(startMatch[1] ?? '1', 10) : 1;
      const items: JSONContent[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? '')) {
        const text = (lines[i] ?? '').replace(/^\s*\d+\.\s+/, '');
        items.push({
          type: 'listItem',
          content: [paragraphNode(text)],
        });
        i += 1;
      }
      blocks.push({
        type: 'orderedList',
        attrs: start !== 1 ? { start } : undefined,
        content: items,
      });
      continue;
    }

    // Paragraph (consume contiguous plain lines until blank or new block)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const current = lines[i] ?? '';
      if (
        current.trim() === '' ||
        /^```/.test(current) ||
        /^#{1,6}\s+/.test(current) ||
        /^>\s?/.test(current) ||
        /^(?:---|\*\*\*|___)\s*$/.test(current.trim()) ||
        /^\s*[-*+]\s+/.test(current) ||
        /^\s*\d+\.\s+/.test(current)
      ) {
        break;
      }
      paraLines.push(current);
      i += 1;
    }
    const content: JSONContent[] = [];
    paraLines.forEach((pLine, index) => {
      if (index > 0) {
        content.push({ type: 'hardBreak' });
      }
      content.push(...parseInline(pLine));
    });
    blocks.push(
      content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' },
    );
  }

  return blocks;
}

/**
 * Parses Markdown directly into a TipTap JSONContent document.
 */
export function markdownToDoc(markdown: string): JSONContent {
  const normalized = markdown.replaceAll('\r\n', '\n');
  if (!normalized.trim()) {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }
  const content = parseBlockLines(normalized.split('\n'));
  return {
    type: 'doc',
    content: content.length > 0 ? content : [{ type: 'paragraph' }],
  };
}

function serializeInline(nodes: JSONContent[] | undefined): string {
  if (!nodes || nodes.length === 0) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '\n';
      if (node.type === 'backlink') {
        const target = String(node.attrs?.target ?? '').trim();
        const label = node.attrs?.label ? String(node.attrs.label).trim() : '';
        if (!target) return '';
        return label && label !== target
          ? `[[${target}|${label}]]`
          : `[[${target}]]`;
      }
      if (node.type !== 'text') return '';
      let text = node.text ?? '';
      const marks = node.marks ?? [];

      // Apply code mark innermost so other marks wrap cleanly around it.
      const hasCode = marks.some((m) => m.type === 'code');
      if (hasCode) {
        text = `\`${text}\``;
      }
      for (const mark of marks) {
        if (mark.type === 'bold') {
          text = `**${text}**`;
        } else if (mark.type === 'italic') {
          text = `*${text}*`;
        } else if (mark.type === 'strike') {
          text = `~~${text}~~`;
        } else if (mark.type === 'link') {
          const href = sanitizeUrl(String(mark.attrs?.href ?? ''));
          if (href) {
            text = `[${text}](${href})`;
          }
        }
      }
      return text;
    })
    .join('');
}

function serializeBlock(node: JSONContent): string {
  switch (node.type) {
    case 'paragraph':
      return serializeInline(node.content);
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level ?? 1), 1), 6);
      return `${'#'.repeat(level)} ${serializeInline(node.content)}`;
    }
    case 'horizontalRule':
      return '---';
    case 'codeBlock': {
      const lang = node.attrs?.language ? String(node.attrs.language) : '';
      const code = (node.content ?? []).map((c) => c.text ?? '').join('');
      return `\`\`\`${lang}\n${code}\n\`\`\``;
    }
    case 'blockquote': {
      const inner = (node.content ?? []).map(serializeBlock).join('\n\n');
      return inner
        .split('\n')
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n');
    }
    case 'callout': {
      const rawType = String(node.attrs?.type ?? 'note').toUpperCase();
      const inner = (node.content ?? []).map(serializeBlock).join('\n\n');
      const bodyLines = inner
        ? inner.split('\n').map((line) => (line ? `> ${line}` : '>'))
        : [];
      return [`> [!${rawType}]`, ...bodyLines].join('\n');
    }
    case 'bulletList':
      return (node.content ?? [])
        .map((item) => serializeListItem(item, '- '))
        .join('\n');
    case 'orderedList': {
      const start = Number(node.attrs?.start ?? 1);
      return (node.content ?? [])
        .map((item, idx) => serializeListItem(item, `${start + idx}. `))
        .join('\n');
    }
    case 'taskList':
      return (node.content ?? [])
        .map((item) => {
          const checked = Boolean(item.attrs?.checked);
          return serializeListItem(item, checked ? '- [x] ' : '- [ ] ');
        })
        .join('\n');
    default:
      return serializeInline(node.content);
  }
}

function serializeListItem(item: JSONContent, prefix: string): string {
  const children = item.content ?? [];
  if (children.length === 0) return prefix.trimEnd();
  const [first, ...rest] = children;
  const firstText = first ? serializeBlock(first) : '';
  if (rest.length === 0) {
    return `${prefix}${firstText}`;
  }
  const restText = rest
    .map((child) =>
      serializeBlock(child)
        .split('\n')
        .map((line) => `  ${line}`)
        .join('\n'),
    )
    .join('\n');
  return `${prefix}${firstText}\n${restText}`;
}

/**
 * Serializes a TipTap JSONContent document back to lossless Markdown.
 */
export function docToMarkdown(doc: JSONContent): string {
  const blocks = (doc.content ?? []).map(serializeBlock);
  // Trim trailing empty single paragraph from empty editor.
  while (blocks.length > 0 && blocks[blocks.length - 1] === '') {
    blocks.pop();
  }
  return blocks.join('\n\n');
}

function renderInlineHtml(nodes: JSONContent[] | undefined): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '<br />';
      if (node.type === 'backlink') {
        const target = String(node.attrs?.target ?? '');
        const label = String(node.attrs?.label ?? target);
        return `<span data-backlink="${escapeHtml(target)}" class="note-backlink">${escapeHtml(label)}</span>`;
      }
      if (node.type !== 'text') return '';
      let html = escapeHtml(node.text ?? '');
      for (const mark of node.marks ?? []) {
        if (mark.type === 'code') html = `<code>${html}</code>`;
        else if (mark.type === 'bold') html = `<strong>${html}</strong>`;
        else if (mark.type === 'italic') html = `<em>${html}</em>`;
        else if (mark.type === 'strike') html = `<s>${html}</s>`;
        else if (mark.type === 'link') {
          const href = sanitizeUrl(String(mark.attrs?.href ?? ''));
          if (href) {
            html = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow">${html}</a>`;
          }
        }
      }
      return html;
    })
    .join('');
}

function renderBlockHtml(node: JSONContent): string {
  switch (node.type) {
    case 'paragraph':
      return `<p>${renderInlineHtml(node.content)}</p>`;
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level ?? 1), 1), 6);
      return `<h${level}>${renderInlineHtml(node.content)}</h${level}>`;
    }
    case 'horizontalRule':
      return '<hr />';
    case 'codeBlock': {
      const lang = node.attrs?.language ? String(node.attrs.language) : '';
      const code = escapeHtml(
        (node.content ?? []).map((c) => c.text ?? '').join(''),
      );
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      return `<pre><code${cls}>${code}</code></pre>`;
    }
    case 'blockquote':
      return `<blockquote>${(node.content ?? []).map(renderBlockHtml).join('')}</blockquote>`;
    case 'callout': {
      const type = escapeHtml(String(node.attrs?.type ?? 'note'));
      return `<div data-callout="${type}">${(node.content ?? []).map(renderBlockHtml).join('')}</div>`;
    }
    case 'bulletList':
      return `<ul>${(node.content ?? []).map((item) => `<li>${(item.content ?? []).map(renderBlockHtml).join('')}</li>`).join('')}</ul>`;
    case 'orderedList':
      return `<ol>${(node.content ?? []).map((item) => `<li>${(item.content ?? []).map(renderBlockHtml).join('')}</li>`).join('')}</ol>`;
    case 'taskList':
      return `<ul data-type="taskList">${(node.content ?? [])
        .map((item) => {
          const checked = item.attrs?.checked ? 'true' : 'false';
          return `<li data-type="taskItem" data-checked="${checked}">${(item.content ?? []).map(renderBlockHtml).join('')}</li>`;
        })
        .join('')}</ul>`;
    default:
      return `<p>${renderInlineHtml(node.content)}</p>`;
  }
}

/**
 * Converts Markdown to sanitized HTML safe for rendering.
 */
export function markdownToSafeHtml(markdown: string): string {
  const doc = markdownToDoc(markdown);
  const rawHtml = (doc.content ?? []).map(renderBlockHtml).join('');
  return sanitizeRenderedHtml(rawHtml);
}
