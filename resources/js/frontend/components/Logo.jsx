import React, { useId } from 'react';
import logoMask from '../../../images/logo-harpers-bazaar.webp';

/**
 * Logo de Harper's Bazaar. La imagen se usa como máscara de un rectángulo
 * pintado con el color del texto: se estira a la caja que le dé el CSS y sirve
 * igual en el header (oscuro), el footer y la portada (blanco).
 */
export default function Logo({ className = '', title = "Harper's Bazaar" }) {
    const id = useId();
    return (
        <svg className={className} viewBox="0 0 2000 487" role="img" aria-label={title || undefined} aria-hidden={title ? undefined : true} preserveAspectRatio="xMidYMid meet">
            <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="2000" height="487">
                <image href={logoMask} width="2000" height="487" />
            </mask>
            <rect width="2000" height="487" fill="currentColor" mask={`url(#${id})`} />
        </svg>
    );
}
