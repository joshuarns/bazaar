import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import adminApi from '../../admin/services/api';
import { megas, tooBig, uploadVideo, videoLimits } from '../../shared/uploadVideo';
import { slotLabel } from '../../shared/bannerSlots';
import { usePlacement } from '../banners/banners';

const errorText = (err) => (err.response?.status === 401
    ? 'Tu sesión ha caducado. Entra de nuevo en el panel.'
    : 'No se pudo guardar. Inténtalo de nuevo.');

/** Hueco marcado para videos: los que hay, su orden y el botón para añadir. */
export default function VideoMarker({ id, format, videos }) {
    const placement = usePlacement();
    const [dialog, setDialog] = useState(null); // 'new' | video a editar
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const run = async (action) => {
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (err) {
            setError(errorText(err));
        } finally {
            setBusy(false);
            placement.bump();
        }
    };

    const unplace = (video) => {
        if (!window.confirm(`¿Quitar «${video.title || 'Sin título'}» de este hueco? Seguirá en el panel, sin colocar.`)) return;
        run(() => adminApi.put(`/admin/videos/${video.id}`, { slot: null }));
    };

    const swap = (i, j) => run(async () => {
        const list = [...videos];
        [list[i], list[j]] = [list[j], list[i]];
        await Promise.all(list.map((v, order) => adminApi.put(`/admin/videos/${v.id}`, { order: order + 1 })));
    });

    const placeHere = () => run(async () => {
        await adminApi.put(`/admin/videos/${placement.moving}`, { slot: id });
        placement.setMoving(null);
    });

    return (
        <div className={`hb-place hb-place--${format}`}>
            <div className="hb-place-head">
                <span className="hb-place-tag">{format === 'vertical' ? 'Lateral' : 'Ancho completo'}</span>
                <span className="hb-place-name">{slotLabel(id)}</span>
            </div>

            {videos.length > 0 && (
                <ul className="hb-place-list">
                    {videos.map((v, i) => (
                        <li key={v.id} className="hb-place-video">
                            {v.cover_url ? <img src={v.cover_url} alt="" /> : <span className="hb-place-thumb" aria-hidden="true">▶</span>}
                            <span className="hb-place-info">
                                <strong>{v.title || 'Sin título'}</strong>
                                <small>{{ youtube: 'YouTube', vimeo: 'Vimeo', file: 'Archivo' }[v.provider]}{v.vertical ? ' · vertical' : ''}</small>
                            </span>
                            <span className="hb-place-tools">
                                {videos.length > 1 && (
                                    <>
                                        <button type="button" disabled={busy || i === 0} onClick={() => swap(i, i - 1)} aria-label="Poner antes" title="Poner antes">←</button>
                                        <button type="button" disabled={busy || i === videos.length - 1} onClick={() => swap(i, i + 1)} aria-label="Poner después" title="Poner después">→</button>
                                    </>
                                )}
                                <button type="button" disabled={busy} onClick={() => setDialog(v)}>Editar</button>
                                <button type="button" disabled={busy} onClick={() => placement.setMoving(v.id)}>Mover</button>
                                <button type="button" disabled={busy} onClick={() => unplace(v)}>Quitar</button>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {format === 'vertical' && <p className="hb-place-note">Los laterales solo se ven en escritorio.</p>}
            {error && <p className="hb-dialog-error" role="alert">{error}</p>}

            <div className="hb-place-actions">
                {placement.moving
                    ? <button type="button" className="is-primary" disabled={busy} onClick={placeHere}>Colocar aquí</button>
                    : <button type="button" className="is-primary" onClick={() => setDialog('new')}>+ Añadir video aquí</button>}
            </div>

            {dialog && createPortal(
                <VideoDialog
                    video={dialog === 'new' ? null : dialog}
                    slot={id}
                    onClose={() => setDialog(null)}
                    onDone={() => { setDialog(null); placement.bump(); }}
                />,
                document.body,
            )}
        </div>
    );
}

function VideoDialog({ video, slot, onClose, onDone }) {
    const [origin, setOrigin] = useState('url'); // url | file
    const [url, setUrl] = useState('');
    const [file, setFile] = useState(null);
    const [cover, setCover] = useState(null);
    const [title, setTitle] = useState(video?.title || '');
    const [description, setDescription] = useState(video?.description || '');
    const [vertical, setVertical] = useState(video?.vertical || false);
    const [maxUpload, setMaxUpload] = useState(null);
    const [errors, setErrors] = useState({});
    const [progress, setProgress] = useState(null);
    const [saving, setSaving] = useState(false);
    const uploaded = useRef(null); // { file, path }: si falla el resto, no se sube otra vez
    const fileInput = useRef(null);
    const coverInput = useRef(null);
    const dialogRef = useRef(null);

    useEffect(() => {
        if (!video) videoLimits(adminApi).then(limits => setMaxUpload(limits.max_upload)).catch(() => {});
    }, [video]);

    useEffect(() => { dialogRef.current?.querySelector('input:not([type=radio]):not([hidden])')?.focus(); }, []);

    useEffect(() => {
        const onKey = e => e.key === 'Escape' && !saving && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose, saving]);

    const changeUrl = (value) => {
        setUrl(value);
        if (/youtube\.com\/shorts\//i.test(value)) setVertical(true);
    };

    // La forma se detecta del propio archivo
    const changeFile = (f) => {
        setFile(f);
        setErrors({});
        if (!f) return;
        const error = tooBig(f, maxUpload);
        if (error) setErrors({ file: error });
        const probe = document.createElement('video');
        const src = URL.createObjectURL(f);
        probe.onloadedmetadata = () => { setVertical(probe.videoHeight > probe.videoWidth); URL.revokeObjectURL(src); };
        probe.onerror = () => URL.revokeObjectURL(src);
        probe.preload = 'metadata';
        probe.src = src;
    };

    const submit = async (e) => {
        e.preventDefault();
        if (!video) {
            if (origin === 'url' && !url.trim()) { setErrors({ url: 'Pega el enlace del video.' }); return; }
            if (origin === 'file' && !file) { setErrors({ file: 'Elige el archivo del video.' }); return; }
            if (origin === 'file' && maxUpload && file.size > maxUpload) return;
        }

        const data = new FormData();
        data.append('title', title);
        data.append('description', description);
        data.append('vertical', vertical ? '1' : '0');
        if (cover) data.append('cover', cover);
        if (video) {
            data.append('_method', 'PUT'); // PHP no lee archivos en un PUT
        } else {
            data.append('slot', slot);
            if (origin === 'url') data.append('url', url.trim());
        }

        setErrors({});
        setSaving(true);
        try {
            if (!video && origin === 'file') {
                if (uploaded.current?.file !== file) {
                    const { path } = await uploadVideo(adminApi, file, 'home', setProgress);
                    uploaded.current = { file, path };
                }
                data.append('upload', uploaded.current.path);
            }
            await adminApi.post(video ? `/admin/videos/${video.id}` : '/admin/videos', data, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            onDone();
        } catch (err) {
            const list = err.response?.data?.errors;
            if (list) {
                if (list.upload) uploaded.current = null;
                setErrors(Object.fromEntries(Object.entries(list).map(([k, v]) => [{ upload: 'file', size: 'file' }[k] || k, v[0]])));
            }
            else if (err.response?.status === 413) setErrors({ general: 'Los archivos pesan demasiado para el servidor.' });
            else setErrors({ general: errorText(err) });
        } finally {
            setSaving(false);
            setProgress(null);
        }
    };

    return (
        <div className="hb-dialog-backdrop" onMouseDown={e => e.target === e.currentTarget && !saving && onClose()}>
            <form ref={dialogRef} className="hb-dialog" role="dialog" aria-modal="true" aria-labelledby="hb-dialog-title" onSubmit={submit} noValidate>
                <h2 id="hb-dialog-title">{video ? 'Editar video' : 'Nuevo video'}</h2>
                <p className="hb-dialog-where">{slotLabel(slot)}</p>

                {!video && (
                    <>
                        <fieldset className="hb-dialog-field">
                            <legend className="hb-dialog-label">De dónde viene</legend>
                            <label className="hb-dialog-radio"><input type="radio" name="origin" checked={origin === 'url'} onChange={() => { setOrigin('url'); setErrors({}); }} /> Enlace de YouTube o Vimeo</label>
                            <label className="hb-dialog-radio"><input type="radio" name="origin" checked={origin === 'file'} onChange={() => { setOrigin('file'); setErrors({}); }} /> Subir un archivo</label>
                        </fieldset>
                        {origin === 'url' ? (
                            <label className="hb-dialog-field">
                                <span className="hb-dialog-label">Enlace del video</span>
                                <input type="url" value={url} onChange={e => changeUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
                                {errors.url && <span className="hb-dialog-error" role="alert">{errors.url}</span>}
                            </label>
                        ) : (
                            <div className="hb-dialog-field">
                                <span className="hb-dialog-label">Archivo</span>
                                <button type="button" className="hb-dialog-file" onClick={() => fileInput.current?.click()}>{file ? 'Cambiar archivo' : 'Elegir archivo'}</button>
                                <input ref={fileInput} type="file" accept="video/mp4,video/webm" hidden onChange={e => changeFile(e.target.files?.[0] || null)} />
                                <small>{file ? file.name : `MP4 o WebM${maxUpload ? `, máx. ${megas(maxUpload)}` : ''}. Para videos largos usa YouTube o Vimeo.`}</small>
                                {errors.file && <span className="hb-dialog-error" role="alert">{errors.file}</span>}
                            </div>
                        )}
                    </>
                )}

                <label className="hb-dialog-field">
                    <span className="hb-dialog-label">Título</span>
                    <input value={title} onChange={e => setTitle(e.target.value)} maxLength={255} />
                    <small>Se muestra bajo el video. Puedes dejarlo vacío.</small>
                </label>
                <label className="hb-dialog-field">
                    <span className="hb-dialog-label">Descripción</span>
                    <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} maxLength={500} />
                </label>

                <fieldset className="hb-dialog-field">
                    <legend className="hb-dialog-label">Forma</legend>
                    <label className="hb-dialog-radio"><input type="radio" name="shape" checked={!vertical} onChange={() => setVertical(false)} /> Horizontal (16:9)</label>
                    <label className="hb-dialog-radio"><input type="radio" name="shape" checked={vertical} onChange={() => setVertical(true)} /> Vertical (9:16), como un Short o un reel</label>
                </fieldset>

                <div className="hb-dialog-field">
                    <span className="hb-dialog-label">Imagen de portada (opcional)</span>
                    <button type="button" className="hb-dialog-file" onClick={() => coverInput.current?.click()}>{cover ? 'Cambiar imagen' : 'Elegir imagen'}</button>
                    <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => setCover(e.target.files?.[0] || null)} />
                    <small>{cover ? cover.name : 'Se ve antes de reproducir. En YouTube, si no pones ninguna, se usa la del propio video. Máx. 5 MB.'}</small>
                    {errors.cover && <span className="hb-dialog-error" role="alert">{errors.cover}</span>}
                </div>

                {['general', 'title', 'description', 'slot'].filter(k => errors[k]).map(k => <p key={k} className="hb-dialog-error" role="alert">{errors[k]}</p>)}

                <div className="hb-dialog-actions">
                    <button type="button" disabled={saving} onClick={onClose}>Cancelar</button>
                    <button type="submit" className="is-primary" disabled={saving}>
                        {saving ? (progress !== null && progress < 100 ? `Subiendo ${progress}%` : 'Guardando…') : video ? 'Guardar cambios' : 'Publicar video'}
                    </button>
                </div>
            </form>
        </div>
    );
}
