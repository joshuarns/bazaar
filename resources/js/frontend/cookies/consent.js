import { useSyncExternalStore } from 'react';

/**
 * Elección de cookies del visitante. Se guarda en su navegador (localStorage)
 * durante 12 meses. Sin elección, todo lo que no es necesario está rechazado.
 *
 * Al añadir una herramienta que use cookies (analítica, publicidad…): cárgala solo
 * si su categoría está permitida, descríbela en CATEGORIES y sube VERSION, para
 * volver a preguntar a quienes ya eligieron.
 */
const KEY = 'hb-cookies';
const VERSION = 1;
const MAX_AGE = 365 * 24 * 60 * 60 * 1000;

const NOT_USED = 'Por ahora el sitio no usa ninguna.';

export const CATEGORIES = [
    {
        id: 'necessary',
        name: 'Estrictamente necesarias',
        description: 'Permiten que el sitio funcione y sea seguro. No se pueden desactivar.',
        items: [
            { name: 'bazaar-session', detail: 'Harper\'s Bazaar México · mantiene la sesión · 2 horas' },
            { name: 'XSRF-TOKEN', detail: 'Harper\'s Bazaar México · protege los formularios · 2 horas' },
            { name: 'hb-cookies', detail: 'Harper\'s Bazaar México · recuerda esta elección (en tu navegador) · 12 meses' },
        ],
    },
    {
        id: 'embeds',
        name: 'Contenido de terceros',
        description: 'Para ver los videos y publicaciones de otras plataformas dentro del sitio. Cada una decide qué cookies usa, para qué y cuánto duran.',
        items: [
            { name: 'YouTube (Google)', detail: 'Videos', url: 'https://policies.google.com/technologies/cookies' },
            { name: 'Vimeo', detail: 'Videos', url: 'https://vimeo.com/legal/privacy/cookies' },
            { name: 'Instagram (Meta)', detail: 'Publicaciones', url: 'https://privacycenter.instagram.com/policies/cookies/' },
        ],
    },
    { id: 'analytics', name: 'Analítica y rendimiento', description: `Miden las visitas y qué contenidos interesan más. ${NOT_USED}` },
    { id: 'functional', name: 'Funcionalidad', description: `Recuerdan tus preferencias de navegación. ${NOT_USED}` },
    { id: 'ads', name: 'Publicidad y marketing', description: `Miden campañas y muestran publicidad según tus intereses. ${NOT_USED}` },
];

const OPTIONAL = CATEGORIES.map(c => c.id).filter(id => id !== 'necessary');
const all = value => Object.fromEntries(OPTIONAL.map(id => [id, value]));

function read() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        if (saved?.version !== VERSION || !(Date.now() - saved.date < MAX_AGE)) return null;
        return Object.fromEntries(OPTIONAL.map(id => [id, saved.choices?.[id] === true]));
    } catch {
        return null;
    }
}

let state = { choices: read(), open: false };
const listeners = new Set();

function update(next) {
    state = { ...state, ...next };
    listeners.forEach(fn => fn());
}

function save(choices) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ version: VERSION, date: Date.now(), choices }));
    } catch { /* sin almacenamiento: la elección vale para esta visita */ }
    update({ choices, open: false });
}

// La elección hecha en otra pestaña vale también en esta
window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) update({ choices: read() }); });

export const acceptAll = () => save(all(true));
export const rejectAll = () => save(all(false));
export const saveChoices = choices => save({ ...all(false), ...choices });
export const allow = id => save({ ...all(false), ...state.choices, [id]: true });
export const openSettings = () => update({ open: true });
export const closeSettings = () => update({ open: false });

/** { choices: null | { embeds, analytics… }, open } */
export const useConsent = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state);
export const useAllowed = id => Boolean(useConsent().choices?.[id]);
