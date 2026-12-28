import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import adminApi from '../../admin/services/api';
import { usePlacement } from './banners';

/** Barra inferior del modo colocación. */
export default function PlacementBar({ onUser }) {
    const placement = usePlacement();
    const { pathname } = useLocation();
    const isVideo = placement.kind === 'video';
    const names = isVideo ? 'videos' : 'banners';
    const [status, setStatus] = useState('checking'); // checking | ok | login | forbidden
    const [moving, setMoving] = useState(null);

    useEffect(() => {
        adminApi.get('/user')
            .then(res => { onUser(res.data); setStatus(res.data?.role === 'admin' ? 'ok' : 'forbidden'); })
            .catch(() => setStatus('login'));
    }, [onUser]);

    // Banner o video que se está moviendo: su título para la barra
    useEffect(() => {
        if (!placement.moving || status !== 'ok') { setMoving(null); return; }
        adminApi.get(`/admin/${names}`)
            .then(res => setMoving((res.data.videos || res.data).find(b => b.id === placement.moving) || null))
            .catch(() => setMoving(null));
    }, [placement.moving, status, names]);

    useEffect(() => {
        document.body.classList.add('hb-placing');
        return () => document.body.classList.remove('hb-placing');
    }, []);

    let message;
    if (status === 'checking') message = 'Comprobando tu sesión…';
    else if (status === 'login') message = <>Para colocar {names}, <a href="/admin/login">entra en el panel</a> y vuelve a pulsar «{isVideo ? 'Colocar videos' : 'Añadir banner'}».</>;
    else if (status === 'forbidden') message = `Solo los administradores pueden colocar ${names}.`;
    else if (isVideo && pathname !== '/') message = <>Los videos se colocan en la portada. <Link to="/">Ir a la portada</Link></>;
    else if (moving) message = <>Moviendo <strong>«{moving.title || 'Sin título'}»</strong>: pulsa «Colocar aquí» en el hueco que quieras.</>;
    else if (isVideo) message = 'Pulsa «Añadir video aquí» en un hueco marcado. Si pones varios en el mismo hueco, salen uno al lado del otro.';
    else message = 'Pulsa «Añadir banner aquí» en un hueco marcado. Navega por el sitio para ver los huecos de categorías y artículos.';

    return (
        <div className="hb-placebar" role="region" aria-label={`Modo colocación de ${names}`}>
            <span className="hb-placebar-title">{isVideo ? 'Colocar videos' : 'Colocar banners'}</span>
            <span className="hb-placebar-msg" aria-live="polite">{message}</span>
            <span className="hb-placebar-actions">
                {moving && <button type="button" onClick={() => placement.setMoving(null)}>Cancelar movimiento</button>}
                <a href={`/admin/${names}`}>Volver al panel</a>
                <button type="button" onClick={placement.exit}>Salir</button>
            </span>
        </div>
    );
}
