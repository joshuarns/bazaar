/**
 * Huecos para banners en el sitio (los de la portada sirven también para videos). El id dice la página (home, category,
 * article) y el sitio; el servidor valida los mismos ids (Banner::SLOT_PATTERN).
 * Los que contienen "aside" son verticales (columna lateral, solo escritorio).
 */
const PAGE_NAMES = { home: 'Portada', category: 'Categorías', article: 'Artículos' };

const FIXED = {
    'home.aside': 'lateral de Destacados',
    'home.top': 'tras Destacados',
    'home.middle': 'tras Lo más leído',
    'category.aside': 'lateral del listado',
    'category.middle': 'tras los destacados',
    'category.bottom': 'al final del listado',
    'article.aside': 'columna lateral',
    'article.inline.1': 'dentro del texto (tras el 3.er párrafo)',
    'article.inline.2': 'dentro del texto (tras el 8.º párrafo)',
    'article.end': 'al final del texto',
};

export const slotFormat = (id) => (id && id.includes('aside') ? 'vertical' : 'horizontal');
export const slotPage = (id) => (id ? id.split('.')[0] : null);

/** "Portada · tras la sección 2", "Artículos · columna lateral"… */
export function slotLabel(id) {
    if (!id) return 'Sin colocar';
    let place = FIXED[id];
    const section = id.match(/^home\.(after-section|section-aside)\.(\d)$/);
    if (section) place = section[1] === 'after-section' ? `tras la sección ${section[2]}` : `lateral de la sección ${section[2]}`;
    return `${PAGE_NAMES[slotPage(id)] || ''} · ${place || id}`;
}

/** Opciones de alcance para un hueco, según la página en la que se está. */
export function scopeOptions(slot, ctx = {}) {
    const page = slotPage(slot);
    if (page === 'home') return [{ scope: 'all', id: null, label: 'En la portada' }];
    if (page === 'category') {
        return [
            ctx.category && { scope: 'category', id: ctx.category.id, label: `Solo en la categoría «${ctx.category.name}»` },
            { scope: 'all', id: null, label: 'En todas las categorías' },
        ].filter(Boolean);
    }
    return [
        ctx.article && { scope: 'article', id: ctx.article.id, label: 'Solo en este artículo' },
        ctx.category && { scope: 'category', id: ctx.category.id, label: `En todos los artículos de «${ctx.category.name}»` },
        { scope: 'all', id: null, label: 'En todos los artículos' },
    ].filter(Boolean);
}

/** Texto del alcance para el panel. */
export function scopeLabel(banner) {
    const page = slotPage(banner.slot);
    if (!page) return '';
    if (banner.scope === 'article') return `Solo en «${banner.scope_name || 'un artículo'}»`;
    if (banner.scope === 'category') return page === 'article' ? `Artículos de «${banner.scope_name || '…'}»` : `Solo en «${banner.scope_name || '…'}»`;
    return { home: 'Portada', category: 'Todas las categorías', article: 'Todos los artículos' }[page];
}
