import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Placeholder from '@tiptap/extension-placeholder';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import { mergeAttributes, Node } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import type { CalloutType } from './markdown.ts';

const lowlight = createLowlight(common);

export interface CalloutAttributes {
  type: CalloutType;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      toggleCallout: (type?: CalloutType) => ReturnType;
      setCalloutType: (type: CalloutType) => ReturnType;
    };
    backlink: {
      insertBacklink: (target: string, label?: string) => ReturnType;
    };
  }
}

export const CalloutNode = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      type: {
        default: 'note' as CalloutType,
        parseHTML: (element) =>
          (element.getAttribute('data-callout') ?? 'note') as CalloutType,
        renderHTML: (attributes) => ({
          'data-callout': String(attributes.type ?? 'note'),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-callout]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const type = String(HTMLAttributes['data-callout'] ?? 'note');
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        class: `note-callout note-callout-${type}`,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      toggleCallout:
        (type: CalloutType = 'note') =>
        ({ commands }) =>
          commands.toggleWrap(this.name, { type }),
      setCalloutType:
        (type: CalloutType) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { type }),
    };
  },
});

export interface BacklinkExtensionOptions {
  onBacklinkClick?: (target: string) => void;
}

export const BacklinkNode = Node.create<BacklinkExtensionOptions>({
  name: 'backlink',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return {
      onBacklinkClick: undefined,
    };
  },

  addAttributes() {
    return {
      target: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-backlink') ?? '',
        renderHTML: (attributes) => ({
          'data-backlink': String(attributes.target ?? ''),
        }),
      },
      label: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-label'),
        renderHTML: (attributes) =>
          attributes.label
            ? { 'data-label': String(attributes.label) }
            : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-backlink]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const target = String(node.attrs.target ?? '');
    const label = node.attrs.label ? String(node.attrs.label) : target;
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        class: 'note-backlink',
        role: 'link',
        tabindex: '0',
        title: `Open linked note: ${target}`,
      }),
      `[[${label}]]`,
    ];
  },

  addCommands() {
    return {
      insertBacklink:
        (target: string, label?: string) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: { target, label: label ?? null },
          }),
    };
  },
});

export function createNoteEditorExtensions(options?: {
  placeholder?: string;
  onBacklinkClick?: (target: string) => void;
}) {
  return [
    StarterKit.configure({
      codeBlock: false,
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: 'noopener noreferrer nofollow',
          target: '_blank',
        },
      },
    }),
    CodeBlockLowlight.configure({
      lowlight,
      defaultLanguage: 'typescript',
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    Placeholder.configure({
      placeholder:
        options?.placeholder ?? 'Start writing Markdown notes, or paste code…',
    }),
    CalloutNode,
    BacklinkNode.configure({
      onBacklinkClick: options?.onBacklinkClick,
    }),
  ];
}
