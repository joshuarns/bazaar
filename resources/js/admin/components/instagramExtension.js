import { Node, mergeAttributes } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { mountInstagram, parseInstagram } from '../../shared/instagram';

/** Bloque de Instagram del editor: se inserta con el botón o pegando el enlace en una línea vacía. */
export const Instagram = Node.create({
    name: 'instagram',
    group: 'block',
    atom: true,
    draggable: true,

    addAttributes() {
        return {
            url: {
                default: null,
                parseHTML: el => parseInstagram(el.getAttribute('data-instagram')),
                renderHTML: attrs => ({ 'data-instagram': attrs.url }),
            },
        };
    },

    parseHTML() {
        return [{ tag: 'div[data-instagram]', getAttrs: el => (parseInstagram(el.getAttribute('data-instagram')) ? null : false) }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes)];
    },

    addCommands() {
        return {
            setInstagram: input => ({ commands }) => {
                const url = parseInstagram(input);
                return url ? commands.insertContent([{ type: this.name, attrs: { url } }, { type: 'paragraph' }]) : false;
            },
        };
    },

    addNodeView() {
        return ({ node }) => {
            const dom = document.createElement('div');
            dom.className = 'hb-instagram hb-instagram--editor';
            const unmount = mountInstagram(dom, node.attrs.url);
            return { dom, ignoreMutation: () => true, destroy: unmount };
        };
    },

    addProseMirrorPlugins() {
        const { editor } = this;
        return [new Plugin({
            props: {
                handlePaste: (view, event) => {
                    const text = event.clipboardData?.getData('text/plain')?.trim() || '';
                    const isEmbedCode = text.startsWith('<blockquote') && text.includes('instagram-media');
                    const isOnlyLink = /^https?:\/\/\S+$/.test(text);
                    const inEmptyLine = view.state.selection.empty && view.state.selection.$from.parent.content.size === 0;
                    if (!(isEmbedCode || (isOnlyLink && inEmptyLine)) || !parseInstagram(text)) return false;
                    return editor.commands.setInstagram(text);
                },
            },
        })];
    },
});
