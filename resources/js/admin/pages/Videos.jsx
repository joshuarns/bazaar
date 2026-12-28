import React, { useEffect, useState } from 'react';
import { MapPin, Move, Play, Plus, Trash2, Video as VideoIcon } from 'lucide-react';
import api from '../services/api';
import { slotLabel } from '../../shared/bannerSlots';
import Switch from '../components/Switch';
import { Button, EmptyState, IconButton, PageHeader, Skeleton, useUI } from '../components/ui';

/** El modo colocación se abre en la portada pública (misma sesión). */
const PLACE_URL = '/?colocar=videos';
const PROVIDERS = { youtube: 'YouTube', vimeo: 'Vimeo', file: 'Archivo' };

export default function Videos() {
    const [videos, setVideos] = useState(null);
    const [failed, setFailed] = useState(false);
    const { toast, confirm } = useUI();

    const load = () => {
        setFailed(false);
        return api.get('/admin/videos').then(res => setVideos(res.data.videos)).catch(() => setFailed(true));
    };
    useEffect(() => { load(); }, []);

    const toggle = async (video, active) => {
        const set = value => setVideos(list => list.map(v => (v.id === video.id ? { ...v, active: value } : v)));
        set(active);
        try {
            await api.put(`/admin/videos/${video.id}`, { active });
            toast(active ? 'Video activado' : 'Video desactivado');
        } catch {
            set(!active);
            toast('No se pudo cambiar el estado', 'error');
        }
    };

    const remove = async (video) => {
        const message = video.provider === 'file'
            ? `«${video.title || 'Sin título'}» y su archivo se borrarán para siempre.`
            : `«${video.title || 'Sin título'}» se quitará del sitio. En ${PROVIDERS[video.provider]} no se borra.`;
        if (!await confirm({ title: '¿Borrar este video?', message, confirmLabel: 'Borrar', danger: true })) return;
        try {
            await api.delete(`/admin/videos/${video.id}`);
            toast('Video borrado');
        } catch {
            toast('No se pudo borrar el video', 'error');
        }
        load();
    };

    const card = (v) => (
        <li key={v.id} className="bg-white rounded-xl border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden flex flex-col">
            <div className="relative h-44 bg-gray-900 flex items-center justify-center">
                {v.cover_url
                    ? <img src={v.cover_url} alt="" className={`w-full h-full object-cover transition ${v.active ? '' : 'opacity-40 grayscale'}`} />
                    : v.file_url
                        ? <video src={v.file_url} preload="metadata" muted className={`max-w-full max-h-full ${v.active ? '' : 'opacity-40 grayscale'}`} />
                        : <Play size={32} className="text-white/60" />}
                {!v.active && <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-gray-900/80 text-white text-xs font-medium">Inactivo</span>}
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/90 text-gray-700 text-xs font-medium">{PROVIDERS[v.provider]}{v.vertical ? ' · vertical' : ''}</span>
            </div>
            <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <p className="font-medium text-gray-900 truncate">{v.title || 'Sin título'}</p>
                        <p className={`text-xs mt-0.5 flex items-center gap-1 ${v.slot ? 'text-gray-600' : 'text-amber-700'}`}>
                            <MapPin size={12} className="shrink-0" /> {slotLabel(v.slot)}
                        </p>
                    </div>
                    <Switch checked={v.active} onChange={on => toggle(v, on)} label={v.active ? 'Desactivar video' : 'Activar video'} />
                </div>
                <div className="mt-auto flex items-center justify-end gap-1">
                    <a href={`${PLACE_URL}&video=${v.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg px-2.5 py-1.5 hover:bg-gray-50">
                        <Move size={12} /> {v.slot ? 'Mover' : 'Colocar'}
                    </a>
                    <IconButton icon={Trash2} label="Borrar video" variant="danger-ghost" onClick={() => remove(v)} />
                </div>
            </div>
        </li>
    );

    const group = (title, note, list) => list.length > 0 && (
        <section>
            <h2 className="text-sm font-semibold text-gray-900 mb-1">{title}</h2>
            <p className="text-xs text-gray-500 mb-3">{note}</p>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{list.map(card)}</ul>
        </section>
    );

    const addButton = <Button icon={Plus} onClick={() => { window.location.href = PLACE_URL; }}>Colocar videos</Button>;

    return (
        <div className="max-w-6xl mx-auto">
            <PageHeader
                title="Videos"
                description="Pulsa «Colocar videos»: se abre la portada con los huecos marcados para añadir, ordenar, mover o editar cada video."
                actions={addButton}
            />

            {failed ? (
                <div className="bg-white rounded-xl border border-gray-200/80">
                    <EmptyState icon={VideoIcon} title="No se pudieron cargar los videos" description="Revisa tu conexión e inténtalo de nuevo." action={<Button onClick={load}>Reintentar</Button>} />
                </div>
            ) : !videos ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[0, 1, 2].map(i => <Skeleton key={i} className="h-56 rounded-xl" />)}</div>
            ) : videos.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200/80">
                    <EmptyState icon={VideoIcon} title="No hay videos" description="Elige un hueco de la portada y pega un enlace de YouTube o Vimeo, o sube un archivo." action={addButton} />
                </div>
            ) : (
                <div className="space-y-8">
                    {group('Sin colocar', 'No se muestran en el sitio hasta que les elijas un hueco.', videos.filter(v => !v.slot))}
                    {group('En la portada', 'Los del mismo hueco se muestran juntos, uno al lado del otro.', videos.filter(v => v.slot))}
                </div>
            )}
        </div>
    );
}
