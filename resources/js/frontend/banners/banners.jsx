import React, { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { slotFormat } from '../../shared/bannerSlots';

const PlacementMarker = lazy(() => import('./PlacementMarker'));

/* ── Modo colocación (el panel lo abre con ?colocar=1, o ?colocar=videos) ─ */

const STORAGE_KEY = 'hb-colocar';
export const PlacementContext = createContext({ active: false });

export function readPlacement() {
    const params = new URLSearchParams(window.location.search);
    if (params.has('colocar')) {
        const kind = params.get('colocar') === 'videos' ? 'video' : 'banner';
        const state = { kind, moving: Number(params.get(kind)) || null };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        params.delete('colocar');
        params.delete('banner');
        params.delete('video');
        const qs = params.toString();
        window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''));
        return state;
    }
    try { return JSON.parse(sessionStorage.getItem(STORAGE_KEY)); } catch { return null; }
}

export function clearPlacement() {
    sessionStorage.removeItem(STORAGE_KEY);
}

export const usePlacement = () => useContext(PlacementContext);

/* ── Banners de la página actual ───────────────────────────────────────── */

const PageBannersContext = createContext(null);

/**
 * Carga los banners de una página y los reparte entre sus huecos.
 * `context` = { type, category: {id, slug, name}, article: {id, title} }.
 */
export function BannerPage({ type, category, article, children }) {
    const [banners, setBanners] = useState([]);
    const placement = usePlacement();

    const load = useCallback(() => {
        const params = { type };
        if (category?.slug && type === 'category') params.category = category.slug;
        if (article?.id) params.article = article.id;
        return api.get('/banners', { params })
            .then(res => setBanners(res.data))
            .catch(() => setBanners([]));
    }, [type, category?.slug, article?.id]);

    useEffect(() => { load(); }, [load, placement.version]);

    const value = useMemo(() => ({ banners, reload: load, ctx: { type, category, article } }), [banners, load, type, category, article]);
    return <PageBannersContext.Provider value={value}>{children}</PageBannersContext.Provider>;
}

const SPECIFICITY = { article: 3, category: 2, all: 1 };

/** El banner que toca en un hueco: el más concreto; si hay varios, uno al azar. */
function pick(list) {
    if (!list.length) return null;
    const best = Math.max(...list.map(b => SPECIFICITY[b.scope] || 0));
    const top = list.filter(b => (SPECIFICITY[b.scope] || 0) === best);
    return top[Math.floor(Math.random() * top.length)];
}

export function Banner({ banner, format }) {
    const img = <img src={banner.image_url} alt={banner.title || 'Publicidad'} loading="lazy" />;
    return (
        <div className={`hb-banner hb-banner--${format}`}>
            <span className="hb-banner-label">Publicidad</span>
            {banner.link
                ? <a href={banner.link} target="_blank" rel="noopener sponsored">{img}</a>
                : img}
        </div>
    );
}

/**
 * Hueco para un banner. Sin banner muestra `fallback` (o nada); en modo
 * colocación se marca para poder poner o quitar banners.
 */
export function BannerSlot({ id, fallback = null }) {
    const page = useContext(PageBannersContext);
    const placement = usePlacement();
    const format = slotFormat(id);
    const here = useMemo(() => (page?.banners || []).filter(b => b.slot === id), [page?.banners, id]);
    const [chosen, setChosen] = useState(null);

    useEffect(() => { setChosen(pick(here)); }, [here]);

    if (!page) return fallback;

    if (placement.active && placement.kind === 'banner') {
        return (
            <Suspense fallback={<div className={`hb-place hb-place--${format}`} />}>
                <PlacementMarker id={id} format={format} banners={here} page={page} />
            </Suspense>
        );
    }

    return chosen ? <Banner banner={chosen} format={format} /> : fallback;
}
