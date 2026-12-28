import React from 'react';
import { allow, openSettings } from './consent';

/** Ocupa el sitio de un video o post de terceros mientras no haya permiso. */
export default function EmbedBlocked({ provider }) {
    return (
        <div className="hb-embed-blocked">
            <p>Este contenido es de {provider}, que puede usar sus propias cookies.</p>
            <button type="button" className="hb-cta hb-cta--small" onClick={() => allow('embeds')}>Permitir y mostrar</button>
            <button type="button" className="hb-embed-settings" onClick={openSettings}>Configurar cookies</button>
        </div>
    );
}
