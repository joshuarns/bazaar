import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, ImagePlus, RefreshCw, ScanFace, Trash2 } from 'lucide-react';
import { detectFocus } from './detectFocus';

const MAX_MB = 5;

/** Formatos en los que se recorta la imagen destacada en el sitio. */
export const FRAMES = [
    { label: 'Portada', ratio: '16 / 9' },
    { label: 'Tarjeta', ratio: '3 / 2' },
    { label: 'Dossier', ratio: '1 / 1' },
    { label: 'Artículo', ratio: '5 / 7' },
    { label: 'Móvil', ratio: '4 / 5' },
];

export const objectPosition = (focus) => (focus ? `${focus.x}% ${focus.y}%` : '50% 50%');

const inputClass = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d1d1b]';

/**
 * Imagen destacada: arrastrar y soltar o elegir archivo, con "Cambiar" y
 * "Quitar". Con imagen puesta se edita el encuadre (clic o arrastre sobre la
 * foto para fijar el punto que nunca se recorta, o detección automática), se
 * ven los recortes de cada formato y se rellenan sus metadatos.
 *
 * Sin `onMeta` (p. ej. banners) solo muestra la imagen con "Cambiar" y "Quitar".
 */
export default function ImageDrop({ file, currentUrl, removed, onFile, onRemove, error, meta = {}, onMeta, errors = {} }) {
    const withMeta = typeof onMeta === 'function';
    const input = useRef(null);
    const imgRef = useRef(null);
    const autoPending = useRef(false);
    const [dragging, setDragging] = useState(false);
    const [localError, setLocalError] = useState('');
    const [preview, setPreview] = useState(null);
    const [detecting, setDetecting] = useState(false);
    const [notice, setNotice] = useState('');
    const [moving, setMoving] = useState(false);

    useEffect(() => {
        if (!file) { setPreview(null); return; }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const focus = meta.image_focus_x !== null && meta.image_focus_x !== '' && meta.image_focus_x !== undefined
        ? { x: Number(meta.image_focus_x), y: Number(meta.image_focus_y) }
        : null;
    const setFocus = (f) => withMeta && onMeta({ image_focus_x: f ? f.x : null, image_focus_y: f ? f.y : null });

    const pick = (f) => {
        if (!f) return;
        if (!f.type.startsWith('image/')) { setLocalError('El archivo tiene que ser una imagen (JPG, PNG, WebP…).'); return; }
        if (f.size > MAX_MB * 1024 * 1024) { setLocalError(`La imagen pesa ${(f.size / 1048576).toFixed(1)} MB; el máximo es ${MAX_MB} MB.`); return; }
        setLocalError('');
        setNotice('');
        // Foto nueva: el encuadre anterior ya no sirve; se calcula al cargarla
        setFocus(null);
        autoPending.current = withMeta;
        onFile(f);
    };

    const autoFocus = async () => {
        setDetecting(true);
        setNotice('');
        const result = await detectFocus(imgRef.current);
        setDetecting(false);
        if (!result) {
            setNotice('No se pudo analizar esta imagen. Marca el encuadre a mano.');
            return;
        }
        setFocus({ x: result.x, y: result.y });
        setNotice({
            faces: 'Encuadre centrado en las caras detectadas.',
            skin: 'Encuadre centrado en la zona con personas (tonos de piel). Ajústalo con un clic si no es la cara.',
            content: 'No se ven personas: encuadre en la zona con más detalle. Ajústalo con un clic si hace falta.',
        }[result.method]);
    };

    const onImgLoad = () => {
        if (autoPending.current) { autoPending.current = false; autoFocus(); }
    };

    const pointTo = (e) => {
        const rect = imgRef.current.getBoundingClientRect();
        const clamp = (v) => Math.round(Math.min(100, Math.max(0, v)));
        setFocus({ x: clamp(((e.clientX - rect.left) / rect.width) * 100), y: clamp(((e.clientY - rect.top) / rect.height) * 100) });
    };

    const onKeyDown = (e) => {
        const step = e.shiftKey ? 10 : 2;
        const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (!delta) return;
        e.preventDefault();
        const base = focus || { x: 50, y: 50 };
        const clamp = (v) => Math.min(100, Math.max(0, v));
        setFocus({ x: clamp(base.x + delta[0]), y: clamp(base.y + delta[1]) });
    };

    const src = preview || (!removed ? currentUrl : null);

    if (!src) {
        return (
            <div>
                <button
                    type="button"
                    onClick={() => input.current?.click()}
                    onDragOver={e => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={e => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
                    className={`w-full aspect-[3/2] flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg text-sm transition-colors ${dragging ? 'border-[#1d1d1b] bg-gray-50 text-gray-700' : 'border-gray-200 text-gray-400 hover:border-gray-300 hover:text-gray-500'}`}
                >
                    <ImagePlus size={24} />
                    <span>Arrastra una imagen o <span className="underline">elige un archivo</span></span>
                    <span className="text-xs">JPG, PNG o WebP · máx. {MAX_MB} MB</span>
                </button>
                <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files?.[0])} />
                {(localError || error) && <p className="mt-1.5 text-xs text-red-600">{localError || error}</p>}
            </div>
        );
    }

    const actions = (
        <>
            <div className="flex gap-2">
                <button type="button" onClick={() => input.current?.click()} className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs border border-gray-200 rounded-lg py-2 hover:bg-gray-50">
                    <RefreshCw size={13} /> Cambiar
                </button>
                <button type="button" onClick={() => { onRemove(); setNotice(''); if (input.current) input.current.value = ''; }} className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs border border-gray-200 rounded-lg py-2 text-red-600 hover:bg-red-50">
                    <Trash2 size={13} /> Quitar
                </button>
            </div>
            <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files?.[0])} />
            {(localError || error) && <p className="text-xs text-red-600">{localError || error}</p>}
        </>
    );

    if (!withMeta) {
        return (
            <div className="space-y-3">
                <div className="bg-gray-100 rounded-lg border border-gray-200 flex justify-center overflow-hidden">
                    <img src={src} alt="Vista previa" className="block max-h-[300px] w-auto max-w-full" />
                </div>
                {actions}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Foto completa: clic o arrastre para fijar el punto de enfoque */}
            <div>
                <div className="relative bg-gray-100 rounded-lg border border-gray-200 flex justify-center overflow-hidden">
                    <div className="relative">
                        <img
                            ref={imgRef}
                            src={src}
                            alt="Imagen destacada"
                            onLoad={onImgLoad}
                            draggable={false}
                            className="block max-h-[300px] w-auto max-w-full select-none cursor-crosshair touch-none"
                            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setMoving(true); pointTo(e); }}
                            onPointerMove={e => { if (moving) pointTo(e); }}
                            onPointerUp={() => setMoving(false)}
                            onPointerCancel={() => setMoving(false)}
                        />
                        <span
                            role="slider"
                            tabIndex={0}
                            aria-label="Punto de enfoque (usa las flechas para moverlo)"
                            aria-valuetext={focus ? `${focus.x}% horizontal, ${focus.y}% vertical` : 'Centrado'}
                            onKeyDown={onKeyDown}
                            className={`absolute w-7 h-7 -ml-3.5 -mt-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.5),0_2px_6px_rgba(0,0,0,.4)] pointer-events-none outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1b] ${focus ? 'bg-white/30' : 'bg-white/10 border-dashed'}`}
                            style={{ left: `${focus?.x ?? 50}%`, top: `${focus?.y ?? 50}%` }}
                        />
                    </div>
                </div>
                <p className="mt-1.5 text-xs text-gray-500">
                    Haz clic en lo más importante de la foto (una cara, el producto…): ese punto no se recortará en ningún formato.
                </p>
            </div>

            <div className="flex flex-wrap gap-2">
                <button type="button" onClick={autoFocus} disabled={detecting} className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs border border-gray-200 rounded-lg py-2 hover:bg-gray-50 disabled:opacity-50">
                    <ScanFace size={13} /> {detecting ? 'Analizando…' : 'Detectar caras'}
                </button>
                <button type="button" onClick={() => { setFocus(null); setNotice(''); }} disabled={!focus} className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs border border-gray-200 rounded-lg py-2 hover:bg-gray-50 disabled:opacity-40">
                    <Crosshair size={13} /> Centrar
                </button>
            </div>
            {notice && <p className="text-xs text-gray-600" aria-live="polite">{notice}</p>}

            {/* Cómo queda recortada en cada sitio */}
            <div>
                <p className="text-xs font-medium text-gray-600 mb-1.5">Así se verá en cada formato</p>
                <div className="grid grid-cols-5 gap-1.5 items-end">
                    {FRAMES.map(f => (
                        <figure key={f.label} className="m-0">
                            <div className="overflow-hidden rounded bg-gray-100" style={{ aspectRatio: f.ratio }}>
                                <img src={src} alt="" className="w-full h-full object-cover" style={{ objectPosition: objectPosition(focus) }} />
                            </div>
                            <figcaption className="mt-1 text-[10px] text-center text-gray-500 leading-tight">{f.label}<br />{f.ratio.replace(/ /g, '')}</figcaption>
                        </figure>
                    ))}
                </div>
            </div>

            {/* Metadatos */}
            <div className="space-y-3 pt-4 border-t border-gray-100">
                <div>
                    <label htmlFor="image_alt" className="block text-xs font-medium text-gray-600 mb-1">Texto alternativo</label>
                    <input id="image_alt" value={meta.image_alt} onChange={e => onMeta({ image_alt: e.target.value })} maxLength={255} placeholder="Describe la foto (accesibilidad y Google)" className={inputClass} />
                    {errors.image_alt && <p className="mt-1 text-xs text-red-600">{errors.image_alt}</p>}
                </div>
                <div>
                    <label htmlFor="image_caption" className="block text-xs font-medium text-gray-600 mb-1">Pie de foto</label>
                    <textarea id="image_caption" value={meta.image_caption} onChange={e => onMeta({ image_caption: e.target.value })} maxLength={500} rows={2} className={inputClass} />
                    {errors.image_caption && <p className="mt-1 text-xs text-red-600">{errors.image_caption}</p>}
                </div>
                <div>
                    <label htmlFor="image_credit" className="block text-xs font-medium text-gray-600 mb-1">Crédito</label>
                    <input id="image_credit" value={meta.image_credit} onChange={e => onMeta({ image_credit: e.target.value })} maxLength={255} placeholder="Ej.: Foto: Getty Images" className={inputClass} />
                    {errors.image_credit && <p className="mt-1 text-xs text-red-600">{errors.image_credit}</p>}
                    {file && <p className="mt-1 text-xs text-gray-500">Si la foto trae pie o crédito (IPTC/EXIF) y aquí está vacío, se rellena al guardar.</p>}
                </div>
            </div>

            {actions}
        </div>
    );
}
