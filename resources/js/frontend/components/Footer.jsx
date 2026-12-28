import React from 'react';
import { Link } from 'react-router-dom';
import { SocialLinks } from './Icons';
import Logo from './Logo';
import { SITE_NAME } from '../site';
import { LEGAL_PAGES } from '../legal';
import { openSettings } from '../cookies/consent';

/** Aún sin página */
const LINKS = [
    'Suscribirse',
    'Equipo editorial',
    'Todos nuestros autores',
    'Ayuda y contacto',
];

export default function Footer() {
    return (
        <footer className="hb-footer">
            <div className="hb-footer-content">
                <div className="hb-footer-brand">
                    <Link to="/" title="Ir al inicio">
                        <Logo className="hb-footer-logo" />
                    </Link>
                </div>

                <nav className="hb-footer-links" aria-label="Enlaces del pie de página">
                    <ul>
                        {LEGAL_PAGES.map(({ slug, name }) => (
                            <li key={slug}><Link to={`/${slug}`} className="hb-link">{name}</Link></li>
                        ))}
                        <li><button type="button" className="hb-link" style={{ cursor: 'pointer' }} onClick={openSettings}>Configuración de cookies</button></li>
                        {LINKS.map(label => (
                            <li key={label}><a href="#" className="hb-link">{label}</a></li>
                        ))}
                    </ul>
                </nav>

                <div className="hb-footer-socials">
                    <h2 className="hb-footer-socials-title">Seguir a {SITE_NAME}</h2>
                    <div className="hb-footer-socials-links"><SocialLinks /></div>
                </div>

                <div className="hb-footer-separator" />

                <div className="hb-footer-legals">
                    © {new Date().getFullYear()} {SITE_NAME}, todos los derechos reservados. <Link to="/aviso-de-privacidad" className="hb-link">Aviso de Privacidad</Link>
                </div>

                <div className="hb-footer-mention">
                    Proyecto de demostración. Contenido y fotografías de ejemplo.
                </div>
            </div>
        </footer>
    );
}
