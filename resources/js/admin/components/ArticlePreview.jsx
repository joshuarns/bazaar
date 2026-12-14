import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Monitor, Smartphone, X } from 'lucide-react';

const DEVICES = {
    desktop: { width: 1440, label: 'Escritorio', icon: Monitor },
    mobile: { width: 390, label: 'Móvil', icon: Smartphone },
};

/**
 * Panel lateral con la vista previa del artículo mientras se escribe. Carga la
 * página /_preview del sitio en un iframe y le manda los datos del formulario
 * (con una pequeña espera para no repintar en cada tecla). En "Escritorio" la
 * página se pinta a 1440 px y se escala para caber en el panel.
 */
export default function ArticlePreview({ article, onClose }) {
    const frame = useRef(null);
    const box = useRef(null);
    const [ready, setReady] = useState(false);
    const [device, setDevice] = useState('desktop');
    const [size, setSize] = useState({ width: 0, height: 0 });

    // El iframe avisa cuando está listo para recibir datos
    useEffect(() => {
        const onMessage = (e) => {
            if (e.origin === window.location.origin && e.data?.type === 'bazaar:preview-ready' && e.source === frame.current?.contentWindow) {
                setReady(true);
            }
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, []);

    useEffect(() => {
        if (!ready) return;
        const send = () => frame.current?.contentWindow?.postMessage({ type: 'bazaar:preview', article }, window.location.origin);
        const t = setTimeout(send, 250);
        return () => clearTimeout(t);
    }, [article, ready]);

    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
        observer.observe(box.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const target = DEVICES[device].width;
    const scale = size.width ? Math.min(1, (size.width - 24) / target) : 1;

    return (
        <aside className="fixed inset-y-0 right-0 z-40 w-full xl:w-[var(--preview-w)] flex flex-col bg-gray-100 border-l border-gray-200 shadow-xl" aria-label="Vista previa del artículo">
            <div className="h-14 shrink-0 flex items-center gap-2 px-4 bg-white border-b border-gray-200">
                <p className="text-sm font-semibold text-gray-800">Vista previa</p>
                <span className="text-xs text-gray-500 hidden sm:inline">· se actualiza mientras escribes, sin guardar</span>
                <div className="flex-1" />
                <div className="flex p-0.5 bg-gray-100 rounded-lg" role="radiogroup" aria-label="Dispositivo">
                    {Object.entries(DEVICES).map(([key, { label, icon: Icon }]) => (
                        <button
                            key={key}
                            type="button"
                            role="radio"
                            aria-checked={device === key}
                            title={label}
                            onClick={() => setDevice(key)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs ${device === key ? 'bg-white shadow-sm font-medium text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <Icon size={14} /> <span className="hidden md:inline">{label}</span>
                        </button>
                    ))}
                </div>
                <button type="button" onClick={onClose} aria-label="Cerrar vista previa" title="Cerrar (Esc)" className="p-2 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-100">
                    <X size={18} />
                </button>
            </div>
            <div ref={box} className="flex-1 min-h-0 overflow-hidden flex justify-center pt-3">
                <div style={{ width: target * scale, height: (size.height - 12) }} className="relative">
                    <iframe
                        ref={frame}
                        src="/_preview"
                        title="Vista previa del artículo"
                        className="absolute top-0 left-0 bg-white rounded-t-md shadow-sm origin-top-left border-0"
                        style={{ width: target, height: (size.height - 12) / scale, transform: `scale(${scale})` }}
                    />
                </div>
            </div>
        </aside>
    );
}
