import { Node } from '@tiptap/core';

export const MAX_GALLERY = 3;

/**
 * Imágenes en paralelo: de 2 a 3 imágenes (con su pie y crédito) en una fila.
 * Se guarda como <div data-gallery="N"><figure>…</figure>…</div>; cada imagen
 * se selecciona y edita como una imagen normal.
 */
export const Gallery = Node.create({
    name: 'gallery',
    group: 'block',
    content: `figure{1,${MAX_GALLERY}}`,
    draggable: true,
    isolating: true,

    parseHTML() {
        return [{ tag: 'div[data-gallery]' }];
    },

    renderHTML({ node }) {
        return ['div', { 'data-gallery': String(Math.max(1, node.childCount)) }, 0];
    },

    addCommands() {
        return {
            setGallery: (figures) => ({ commands }) => commands.insertContent([
                { type: this.name, content: figures.map(attrs => ({ type: 'figure', attrs })) },
                { type: 'paragraph' },
            ]),
        };
    },
});
