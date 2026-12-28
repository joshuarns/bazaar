import { Node, mergeAttributes } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { mountVideo, parseVideo } from '../../shared/articleVideo';

/** Bloque de video del editor: se inserta con el botón o pegando el enlace en una línea vacía. */
export const Video = Node.create({
    name: 'video',
    group: 'block',
    atom: true,
    draggable: true,

    addAttributes() {
        return {
            src: {
                default: null,
                parseHTML: el => parseVideo(el.getAttribute('data-video'))?.src || null,
                renderHTML: attrs => ({ 'data-video': attrs.src }),
            },
            vertical: {
                default: false,
                parseHTML: el => el.getAttribute('data-vertical') === '1',
                renderHTML: attrs => (attrs.vertical ? { 'data-vertical': '1' } : {}),
            },
        };
    },

    parseHTML() {
        return [{ tag: 'div[data-video]', getAttrs: el => (parseVideo(el.getAttribute('data-video')) ? null : false) }];
    },

    renderHTML({ HTMLAttributes }) {
        return ['div', mergeAttributes(HTMLAttributes)];
    },

    addCommands() {
        return {
            setVideo: (input, vertical) => ({ commands }) => {
                const video = parseVideo(input);
                return video
                    ? commands.insertContent([{ type: this.name, attrs: { src: video.src, vertical: vertical ?? video.vertical } }, { type: 'paragraph' }])
                    : false;
            },
        };
    },

    addNodeView() {
        return ({ node }) => {
            const dom = document.createElement('div');
            dom.className = 'hb-article-video hb-article-video--editor';
            const unmount = mountVideo(dom, node.attrs.src, node.attrs.vertical);
            return { dom, ignoreMutation: () => true, destroy: unmount };
        };
    },

    addProseMirrorPlugins() {
        const { editor } = this;
        return [new Plugin({
            props: {
                handlePaste: (view, event) => {
                    const text = event.clipboardData?.getData('text/plain')?.trim() || '';
                    const isEmbedCode = /^<iframe[\s\S]*<\/iframe>$/i.test(text);
                    const isOnlyLink = /^https?:\/\/\S+$/.test(text);
                    const inEmptyLine = view.state.selection.empty && view.state.selection.$from.parent.content.size === 0;
                    if (!(isEmbedCode || (isOnlyLink && inEmptyLine)) || !parseVideo(text)) return false;
                    return editor.commands.setVideo(text);
                },
            },
        })];
    },
});
