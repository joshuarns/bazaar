/**
 * Páginas legales. El texto es el de los PDF oficiales, en un .md por página:
 * "## " título, "### " apartado, "- " lista y párrafos separados por una línea vacía.
 */
export const LEGAL_PAGES = [
    {
        slug: 'aviso-de-privacidad',
        name: 'Aviso de Privacidad',
        title: 'Aviso de Privacidad Integral',
        updated: '01 de enero de 2026',
        load: () => import('./aviso-de-privacidad.md?raw'),
    },
    {
        slug: 'politica-de-cookies',
        name: 'Política de Cookies',
        title: 'Política de Cookies',
        updated: '01 de enero de 2026',
        load: () => import('./politica-de-cookies.md?raw'),
    },
    {
        slug: 'terminos-y-condiciones',
        name: 'Términos y Condiciones',
        title: 'Términos y Condiciones de Uso',
        updated: '01 de enero de 2026',
        load: () => import('./terminos-y-condiciones.md?raw'),
    },
];
