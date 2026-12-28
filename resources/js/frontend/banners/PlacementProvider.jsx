import React, { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { PlacementContext, clearPlacement, readPlacement } from './banners';

const PlacementBar = lazy(() => import('./PlacementBar'));

/**
 * Modo colocación de banners (/?colocar=1) o de videos (/?colocar=videos). Lo
 * abre el panel y sigue activo
 * mientras se navega por el sitio en esa pestaña. Solo marca los huecos cuando
 * la barra confirma que hay un administrador con sesión.
 */
export default function PlacementProvider({ children }) {
    const [state, setState] = useState(readPlacement);
    const [user, setUser] = useState(null);
    const [version, setVersion] = useState(0);

    const bump = useCallback(() => setVersion(v => v + 1), []);
    const setMoving = useCallback((moving) => {
        setState(s => {
            const next = { ...s, moving };
            sessionStorage.setItem('hb-colocar', JSON.stringify(next));
            return next;
        });
    }, []);
    const exit = useCallback(() => { clearPlacement(); setState(null); }, []);

    const value = useMemo(() => ({
        open: Boolean(state),
        active: Boolean(state && user?.role === 'admin'),
        kind: state?.kind || 'banner',
        moving: state?.moving || null,
        user, version, bump, setMoving, exit,
    }), [state, user, version, bump, setMoving, exit]);

    return (
        <PlacementContext.Provider value={value}>
            {children}
            {state && (
                <Suspense fallback={null}>
                    <PlacementBar onUser={setUser} />
                </Suspense>
            )}
        </PlacementContext.Provider>
    );
}
