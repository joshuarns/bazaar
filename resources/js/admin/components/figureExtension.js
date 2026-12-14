import { Node } from '@tiptap/core';

const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();

/** Pie y crédito de un <figcaption>: el crédito va en <small>, el resto es el pie. */
const readCaption = (figcaption) => {
    if (!figcaption) return { caption: '', credit: '' };
    const small = figcaption.querySelector('small');
    const credit = text(small);
    const clone = figcaption.cloneNode(true);
    clone.querySelector('small')?.remove();
    return { caption: text(clone), credit };
};

/**
 * Imagen del cuerpo con sus metadatos: texto alternativo, título, pie de foto
 * y crédito. Se guarda como
 * <figure><img src alt title><figcaption>pie <small>crédito</small></figcaption></figure>.
 * Las imágenes sueltas (<img>) de artículos antiguos se convierten al abrirlos.
 */
export const Figure = Node.create({
    name: 'figure',
    group: 'block',
    atom: true,
    draggable: true,
    selectable: true,

    addAttributes() {
        return {
            src: { default: null },
            alt: { default: '' },
            title: { default: '' },
            caption: { default: '' },
            credit: { default: '' },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'figure',
                getAttrs: (el) => {
                    const img = el.querySelector('img');
                    if (!img?.getAttribute('src')) return false;
                    return {
                        src: img.getAttribute('src'),
                        alt: img.getAttribute('alt') || '',
                        title: img.getAttribute('title') || '',
                        ...readCaption(el.querySelector('figcaption')),
                    };
                },
            },
            {
                tag: 'img[src]',
                getAttrs: (img) => ({
                    src: img.getAttribute('src'),
                    alt: img.getAttribute('alt') || '',
                    title: img.getAttribute('title') || '',
                }),
            },
        ];
    },

    renderHTML({ node }) {
        const { src, alt, title, caption, credit } = node.attrs;
        const img = ['img', { src, alt: alt || '', ...(title ? { title } : {}) }];
        if (!caption && !credit) return ['figure', img];
        const parts = [];
        if (caption) parts.push(caption);
        if (caption && credit) parts.push(' ');
        if (credit) parts.push(['small', {}, credit]);
        return ['figure', img, ['figcaption', {}, ...parts]];
    },

    addCommands() {
        return {
            setFigure: (attrs) => ({ commands }) => commands.insertContent({ type: this.name, attrs }),
        };
    },
});
