import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePlacement } from '../banners/banners';
import { CATEGORIES, acceptAll, closeSettings, openSettings, rejectAll, saveChoices, useConsent } from './consent';

/** Aviso de la primera visita y panel de configuración de cookies. */
export default function CookieConsent() {
    const { choices, open } = useConsent();
    const { pathname } = useLocation();
    const placement = usePlacement();
    // Ni en la vista previa del panel ni mientras se colocan banners o videos
    const showNotice = !choices && !open && pathname !== '/_preview' && !placement.open;

    return (
        <>
            {showNotice && (
                <section className="hb-cookies" aria-label="Aviso de cookies">
                    <p>
                        Usamos cookies necesarias para que el sitio funcione y, con tu permiso, otras de contenido de terceros
                        (como los videos de YouTube), analítica, funcionalidad y publicidad. Puedes cambiar tu elección
                        cuando quieras. <Link to="/politica-de-cookies">Política de Cookies</Link>
                    </p>
                    <div className="hb-cookies-actions">
                        <button type="button" className="hb-cta hb-cta--secondary" onClick={openSettings}>Configurar</button>
                        <button type="button" className="hb-cta" onClick={rejectAll}>Rechazar</button>
                        <button type="button" className="hb-cta" onClick={acceptAll}>Aceptar</button>
                    </div>
                </section>
            )}
            {open && <Settings current={choices} />}
        </>
    );
}

function Settings({ current }) {
    const [choices, setChoices] = useState(current || {});
    const dialog = useRef(null);
    const { pathname } = useLocation();
    const initialPath = useRef(pathname);

    // showModal retiene el foco dentro y lo devuelve al cerrar
    useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
    useEffect(() => { if (pathname !== initialPath.current) closeSettings(); }, [pathname]);

    return (
        <dialog
            ref={dialog}
            className="hb-cookies-dialog"
            aria-labelledby="hb-cookies-title"
            onClose={closeSettings}
            onMouseDown={e => e.target === dialog.current && dialog.current.close()}
        >
            <div className="hb-cookies-panel">
                <header>
                    <h2 id="hb-cookies-title">Configuración de cookies</h2>
                    <button type="button" className="hb-cookies-close" aria-label="Cerrar sin guardar" onClick={() => dialog.current.close()}>×</button>
                </header>
                <p>Elige qué permites. Tienes más información en la <Link to="/politica-de-cookies" onClick={() => dialog.current.close()}>Política de Cookies</Link>.</p>

                <ul className="hb-cookies-list">
                    {CATEGORIES.map(({ id, name, description, items }) => {
                        const fixed = id === 'necessary';
                        return (
                            <li key={id}>
                                <label>
                                    <strong>{name}</strong>
                                    {fixed
                                        ? <span className="hb-cookies-fixed">Siempre activas</span>
                                        : <input type="checkbox" role="switch" checked={Boolean(choices[id])} onChange={e => setChoices(c => ({ ...c, [id]: e.target.checked }))} aria-describedby={`hb-cookies-${id}`} />}
                                </label>
                                <p id={`hb-cookies-${id}`}>{description}</p>
                                {items && (
                                    <details>
                                        <summary>Ver detalle</summary>
                                        <ul>
                                            {items.map(item => (
                                                <li key={item.name}>
                                                    <b>{item.name}</b> · {item.detail}
                                                    {item.url && <> · <a href={item.url} target="_blank" rel="noopener noreferrer">sus cookies</a></>}
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                            </li>
                        );
                    })}
                </ul>

                <div className="hb-cookies-actions">
                    <button type="button" className="hb-cta hb-cta--secondary" onClick={() => saveChoices(choices)}>Guardar elección</button>
                    <button type="button" className="hb-cta" onClick={rejectAll}>Rechazar todas</button>
                    <button type="button" className="hb-cta" onClick={acceptAll}>Aceptar todas</button>
                </div>
            </div>
        </dialog>
    );
}
