import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import adminApi from '../../admin/services/api';
import { scopeOptions, slotLabel } from '../../shared/bannerSlots';
import { usePlacement } from './banners';

const FORMAT_HINT = {
    horizontal: 'Horizontal · ancho del contenido. Recomendado 1260 × 300 px; se ve en escritorio y móvil.',
    vertical: 'Vertical · 300 px de ancho. Recomendado 600 × 1200 px (o 600 × 500); solo en escritorio.',
};

function scopeText(banner, ctx) {
    if (banner.scope === 'article') return 'Solo en este artículo';
    if (banner.scope === 'category') return ctx.type === 'article' ? `Artículos de «${ctx.category?.name || '…'}»` : `Solo en «${ctx.category?.name || '…'}»`;
    return { home: 'Portada', category: 'Todas las categorías', article: 'Todos los artículos' }[ctx.type];
}

/** Hueco marcado en modo colocación: banners que hay y botón para añadir. */
export default function PlacementMarker({ id, format, banners, page }) {
    const placement = usePlacement();
    const [dialog, setDialog] = useState(null); // 'new' | 'move'
    const [busy, setBusy] = useState(false);

    const unplace = async (banner) => {
        if (!window.confirm(`¿Quitar «${banner.title || 'Sin título'}» de este hueco? Seguirá en el panel, sin colocar.`)) return;
        setBusy(true);
        try {
            await adminApi.put(`/admin/banners/${banner.id}`, { slot: null });
            placement.bump();
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className={`hb-place hb-place--${format}`}>
            <div className="hb-place-head">
                <span className="hb-place-tag">{format === 'vertical' ? 'Vertical' : 'Horizontal'}</span>
                <span className="hb-place-name">{slotLabel(id)}</span>
            </div>

            {banners.length > 0 && (
                <ul className="hb-place-list">
                    {banners.map(b => (
                        <li key={b.id}>
                            <img src={b.image_url} alt="" />
                            <span className="hb-place-info">
                                <strong>{b.title || 'Sin título'}</strong>
                                <small>{scopeText(b, page.ctx)}</small>
                            </span>
                            <button type="button" disabled={busy} onClick={() => unplace(b)}>Quitar</button>
                        </li>
                    ))}
                </ul>
            )}
            {banners.length > 1 && <p className="hb-place-note">Se muestra el más concreto; si coinciden, uno al azar en cada visita.</p>}

            <div className="hb-place-actions">
                {placement.moving
                    ? <button type="button" className="is-primary" onClick={() => setDialog('move')}>Colocar aquí</button>
                    : <button type="button" className="is-primary" onClick={() => setDialog('new')}>+ Añadir banner aquí</button>}
            </div>

            {dialog && createPortal(
                <PlacementDialog
                    mode={dialog}
                    slot={id}
                    format={format}
                    ctx={page.ctx}
                    bannerId={placement.moving}
                    onClose={() => setDialog(null)}
                    onDone={() => {
                        setDialog(null);
                        if (dialog === 'move') placement.setMoving(null);
                        placement.bump();
                    }}
                />,
                document.body,
            )}
        </div>
    );
}

function PlacementDialog({ mode, slot, format, ctx, bannerId, onClose, onDone }) {
    const options = scopeOptions(slot, ctx);
    const [scopeIndex, setScopeIndex] = useState(0);
    const [title, setTitle] = useState('');
    const [link, setLink] = useState('');
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const fileInput = useRef(null);
    const dialogRef = useRef(null);

    useEffect(() => {
        if (!file) { setPreview(null); return; }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    useEffect(() => {
        const onKey = e => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        dialogRef.current?.querySelector('input, button')?.focus();
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const submit = async (e) => {
        e.preventDefault();
        const chosen = options[scopeIndex];
        const placement = { slot, scope: chosen.scope, scope_id: chosen.id };
        setErrors({});

        if (mode === 'new' && !file) { setErrors({ image: 'Elige la imagen del banner.' }); return; }

        setSaving(true);
        try {
            if (mode === 'move') {
                await adminApi.put(`/admin/banners/${bannerId}`, placement);
            } else {
                const data = new FormData();
                data.append('title', title);
                data.append('link', link);
                data.append('active', '1');
                data.append('image', file);
                Object.entries(placement).forEach(([k, v]) => v !== null && data.append(k, v));
                await adminApi.post('/admin/banners', data, { headers: { 'Content-Type': 'multipart/form-data' } });
            }
            onDone();
        } catch (err) {
            const list = err.response?.data?.errors;
            setErrors(list
                ? Object.fromEntries(Object.entries(list).map(([k, v]) => [k, v[0]]))
                : { general: err.response?.status === 401 ? 'Tu sesión ha caducado. Entra de nuevo en el panel.' : 'No se pudo guardar. Inténtalo de nuevo.' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="hb-dialog-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
            <form ref={dialogRef} className="hb-dialog" role="dialog" aria-modal="true" aria-labelledby="hb-dialog-title" onSubmit={submit}>
                <h2 id="hb-dialog-title">{mode === 'move' ? 'Colocar banner aquí' : 'Nuevo banner'}</h2>
                <p className="hb-dialog-where">{slotLabel(slot)}</p>

                {mode === 'new' && (
                    <>
                        <div className="hb-dialog-field">
                            <span className="hb-dialog-label">Imagen</span>
                            {preview
                                ? <img className={`hb-dialog-preview hb-dialog-preview--${format}`} src={preview} alt="Vista previa del banner" />
                                : null}
                            <button type="button" className="hb-dialog-file" onClick={() => fileInput.current?.click()}>
                                {file ? 'Cambiar imagen' : 'Elegir imagen'}
                            </button>
                            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => setFile(e.target.files?.[0] || null)} />
                            <small>{FORMAT_HINT[format]} Máx. 10 MB.</small>
                            {errors.image && <span className="hb-dialog-error">{errors.image}</span>}
                        </div>
                        <label className="hb-dialog-field">
                            <span className="hb-dialog-label">Título</span>
                            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={255} placeholder="Ej.: Campaña Navidad Dior" />
                            <small>Para identificarlo en el panel; también es el texto alternativo.</small>
                        </label>
                        <label className="hb-dialog-field">
                            <span className="hb-dialog-label">Enlace</span>
                            <input type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://" />
                            {errors.link && <span className="hb-dialog-error">{errors.link}</span>}
                        </label>
                    </>
                )}

                <fieldset className="hb-dialog-field">
                    <legend className="hb-dialog-label">Dónde se muestra</legend>
                    {options.map((o, i) => (
                        <label key={o.scope} className="hb-dialog-radio">
                            <input type="radio" name="scope" checked={scopeIndex === i} onChange={() => setScopeIndex(i)} /> {o.label}
                        </label>
                    ))}
                    {(errors.scope || errors.scope_id || errors.slot) && <span className="hb-dialog-error">{errors.scope || errors.scope_id || errors.slot}</span>}
                </fieldset>

                {errors.general && <p className="hb-dialog-error">{errors.general}</p>}

                <div className="hb-dialog-actions">
                    <button type="button" onClick={onClose}>Cancelar</button>
                    <button type="submit" className="is-primary" disabled={saving}>{saving ? 'Guardando…' : mode === 'move' ? 'Colocar aquí' : 'Publicar banner'}</button>
                </div>
            </form>
        </div>
    );
}
