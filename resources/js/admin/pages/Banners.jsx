import React, { useEffect, useState } from 'react';
import { ExternalLink, Image as ImageIcon, MapPin, Move, Plus, Trash2 } from 'lucide-react';
import api from '../services/api';
import { scopeLabel, slotFormat, slotLabel } from '../../shared/bannerSlots';
import { Button, EmptyState, IconButton, PageHeader, Skeleton, useUI } from '../components/ui';

/** El modo colocación se abre en el sitio público (misma sesión). */
const PLACE_URL = '/?colocar=1';
const placeUrl = (banner) => (banner ? `${PLACE_URL}&banner=${banner.id}` : PLACE_URL);

function Switch({ checked, onChange, label }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-gray-300'}`}
        >
            <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
        </button>
    );
}

export default function Banners() {
    const [banners, setBanners] = useState(null);
    const { toast, confirm } = useUI();

    const load = () => api.get('/admin/banners').then(res => setBanners(res.data));
    useEffect(() => { load(); }, []);

    const toggle = async (banner, active) => {
        setBanners(list => list.map(b => (b.id === banner.id ? { ...b, active } : b)));
        try {
            await api.put(`/admin/banners/${banner.id}`, { active });
            toast(active ? 'Banner activado' : 'Banner desactivado');
        } catch {
            setBanners(list => list.map(b => (b.id === banner.id ? { ...b, active: !active } : b)));
            toast('No se pudo cambiar el estado', 'error');
        }
    };

    const remove = async (banner) => {
        const ok = await confirm({ title: '¿Borrar este banner?', message: `«${banner.title || 'Sin título'}» y su imagen se borrarán para siempre.`, confirmLabel: 'Borrar', danger: true });
        if (!ok) return;
        await api.delete(`/admin/banners/${banner.id}`);
        toast('Banner borrado');
        load();
    };

    const placed = banners?.filter(b => b.slot) || [];
    const unplaced = banners?.filter(b => !b.slot) || [];

    const card = (b) => (
        <li key={b.id} className="bg-white rounded-xl border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden flex flex-col">
            <div className="relative h-44 bg-gray-100 flex items-center justify-center p-3">
                {b.image_url && <img src={b.image_url} alt={b.title || ''} className={`max-w-full max-h-full object-contain transition ${b.active ? '' : 'opacity-40 grayscale'}`} />}
                {!b.active && <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-gray-900/80 text-white text-xs font-medium">Inactivo</span>}
                {b.slot && <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/90 text-gray-700 text-xs font-medium">{slotFormat(b.slot) === 'vertical' ? 'Vertical' : 'Horizontal'}</span>}
            </div>
            <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <p className="font-medium text-gray-900 truncate">{b.title || 'Sin título'}</p>
                        <p className={`text-xs mt-0.5 flex items-center gap-1 ${b.slot ? 'text-gray-600' : 'text-amber-700'}`}>
                            <MapPin size={12} className="shrink-0" /> {slotLabel(b.slot)}
                        </p>
                        {b.slot && <p className="text-xs text-gray-500 mt-0.5">{scopeLabel(b)}</p>}
                    </div>
                    <Switch checked={b.active} onChange={v => toggle(b, v)} label={b.active ? 'Desactivar banner' : 'Activar banner'} />
                </div>
                <div className="mt-auto flex items-center justify-between gap-2">
                    {b.link
                        ? <a href={b.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-900 truncate min-w-0"><ExternalLink size={12} className="shrink-0" /> <span className="truncate">{b.link.replace(/^https?:\/\//, '')}</span></a>
                        : <span className="text-xs text-gray-400">Sin enlace</span>}
                    <div className="flex items-center gap-1 shrink-0">
                        <a href={placeUrl(b)} className="inline-flex items-center gap-1 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg px-2.5 py-1.5 hover:bg-gray-50">
                            <Move size={12} /> {b.slot ? 'Mover' : 'Colocar'}
                        </a>
                        <IconButton icon={Trash2} label="Borrar banner" variant="danger-ghost" onClick={() => remove(b)} />
                    </div>
                </div>
            </div>
        </li>
    );

    const addButton = <Button icon={Plus} onClick={() => { window.location.href = PLACE_URL; }}>Añadir banner</Button>;

    return (
        <div className="max-w-6xl mx-auto">
            <PageHeader
                title="Banners"
                description="Pulsa «Añadir banner»: se abre el sitio con los huecos marcados para que elijas dónde va cada uno."
                actions={addButton}
            />

            {!banners ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{[0, 1, 2].map(i => <Skeleton key={i} className="h-56 rounded-xl" />)}</div>
            ) : banners.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200/80">
                    <EmptyState icon={ImageIcon} title="No hay banners" description="Abre el sitio en modo colocación, elige un hueco horizontal o vertical y sube la imagen." action={addButton} />
                </div>
            ) : (
                <div className="space-y-8">
                    {unplaced.length > 0 && (
                        <section>
                            <h2 className="text-sm font-semibold text-gray-900 mb-1">Sin colocar</h2>
                            <p className="text-xs text-gray-500 mb-3">No se muestran en el sitio hasta que les elijas un hueco.</p>
                            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{unplaced.map(card)}</ul>
                        </section>
                    )}
                    {placed.length > 0 && (
                        <section>
                            {unplaced.length > 0 && <h2 className="text-sm font-semibold text-gray-900 mb-3">En el sitio</h2>}
                            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{placed.map(card)}</ul>
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}
