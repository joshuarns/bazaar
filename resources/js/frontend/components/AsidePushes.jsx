import React from 'react';
import { Link } from 'react-router-dom';
import { SITE_NAME } from '../site';
import MagazineCover from './MagazineCover';
import { SmallChevron } from './Icons';

export function NewsletterPush() {
    return (
        <Link to="/newsletter" className="hb-push">
            <div className="hb-push-title">La Newsletter {SITE_NAME}</div>
            <div className="hb-push-body">
                Moda audaz, belleza visionaria, cultura iconoclasta: ¡cada mes en tu newsletter {SITE_NAME}!
            </div>
            <div className="hb-cta">Me inscribo <SmallChevron /></div>
        </Link>
    );
}

export function KiosquePush() {
    return (
        <a href="#" className="hb-push">
            <div className="hb-push-title">En quiosco</div>
            <MagazineCover />
            <div className="hb-cta">Descubrir <SmallChevron /></div>
        </a>
    );
}
