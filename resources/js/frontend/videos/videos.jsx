import React, { createContext, lazy, Suspense, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { slotFormat } from '../../shared/bannerSlots';
import { usePlacement } from '../banners/banners';
import { useAllowed } from '../cookies/consent';
import EmbedBlocked from '../cookies/EmbedBlocked';

const VideoMarker = lazy(() => import('./VideoMarker'));

const VideosContext = createContext([]);

/** Carga los videos de la portada y los reparte entre sus huecos. */
export function VideoPage({ children }) {
    const [videos, setVideos] = useState([]);
    const { version } = usePlacement();

    useEffect(() => {
        api.get('/videos').then(res => setVideos(res.data)).catch(() => setVideos([]));
    }, [version]);

    return <VideosContext.Provider value={videos}>{children}</VideosContext.Provider>;
}

/**
 * Portada. La miniatura normal de YouTube es pequeña: en horizontal se prueba
 * la grande, que no todos los videos tienen (YouTube devuelve entonces una de 120 px).
 */
function Cover({ video }) {
    const large = video.vertical ? null : video.cover_url.replace(/^(https:\/\/i\.ytimg\.com\/.+\/)hqdefault\.jpg$/, '$1maxresdefault.jpg');
    const [src, setSrc] = useState(large || video.cover_url);
    const fallback = () => setSrc(video.cover_url);
    return <img src={src} alt="" loading="lazy" onError={src !== video.cover_url ? fallback : undefined} onLoad={e => src !== video.cover_url && e.target.naturalWidth <= 120 && fallback()} />;
}

/**
 * Reproductor. Con portada, el marco de YouTube o Vimeo no se carga hasta
 * pulsar: la página abre más rápido y no se pide nada al reproductor antes.
 * Sin permiso de cookies para contenido de terceros no se carga nada de ellos.
 */
function Player({ video }) {
    const [playing, setPlaying] = useState(false);
    const allowed = useAllowed('embeds');
    const name = video.title || 'Video';

    if (video.provider === 'file') {
        return <video src={video.file_url} poster={video.cover_url || undefined} controls playsInline preload="metadata" aria-label={name} />;
    }

    if (!allowed) return <EmbedBlocked provider={video.provider === 'vimeo' ? 'Vimeo' : 'YouTube'} />;

    if (video.cover_url && !playing) {
        return (
            <button type="button" className="hb-video-play" onClick={() => setPlaying(true)} aria-label={`Reproducir: ${name}`}>
                <Cover video={video} />
                <span className="hb-video-icon" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z" /></svg>
                </span>
            </button>
        );
    }

    return (
        <iframe
            src={video.embed_url + (playing ? '&autoplay=1' : '')}
            title={name}
            loading={playing ? 'eager' : 'lazy'}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
        />
    );
}

export function Video({ video }) {
    return (
        <figure className={`hb-video ${video.vertical ? 'hb-video--vertical' : ''}`}>
            <div className="hb-video-frame"><Player video={video} /></div>
            {(video.title || video.description) && (
                <figcaption>
                    {video.title && <strong className="hb-video-title">{video.title}</strong>}
                    {video.description && <span className="hb-video-text">{video.description}</span>}
                </figcaption>
            )}
        </figure>
    );
}

/** Hueco para videos: se muestran todos, en paralelo (o apilados en los laterales). */
export function VideoSlot({ id }) {
    const videos = useContext(VideosContext);
    const placement = usePlacement();
    const format = slotFormat(id);
    const here = useMemo(() => videos.filter(v => v.slot === id), [videos, id]);

    if (placement.active && placement.kind === 'video') {
        return (
            <Suspense fallback={<div className={`hb-place hb-place--${format}`} />}>
                <VideoMarker id={id} format={format} videos={here} />
            </Suspense>
        );
    }

    if (!here.length) return null;
    return (
        <section className={`hb-videos hb-videos--${format}`} data-count={Math.min(here.length, 3)} aria-label="Videos">
            {here.map(v => <Video key={v.id} video={v} />)}
        </section>
    );
}
