import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useDocumentMeta from '../hooks/useDocumentMeta';
import { LEGAL_PAGES } from '../legal';
import NotFound from './NotFound';

/** Frases que llevan a otra página legal, y correos. */
const LINKS = /(Aviso de Privacidad de Harper's Bazaar México|nuestra Política de Cookies|sujeto a la Política de Cookies|establecido en el Aviso de Privacidad|[\w.]+@[\w.]+\.\w+)/;

function withLinks(text) {
    return text.split(LINKS).map((part, i) => {
        if (i % 2 === 0) return part;
        if (part.includes('@')) return <a key={i} href={`mailto:${part}`}>{part}</a>;
        const page = LEGAL_PAGES.find(p => part.includes(p.name));
        const at = part.indexOf(page.name);
        return <React.Fragment key={i}>{part.slice(0, at)}<Link to={`/${page.slug}`}>{page.name}</Link>{part.slice(at + page.name.length)}</React.Fragment>;
    });
}

function Block({ text }) {
    if (text.startsWith('### ')) return <h3>{text.slice(4)}</h3>;
    if (text.startsWith('## ')) return <h2>{text.slice(3)}</h2>;
    if (text.startsWith('- ')) return <ul>{text.split('\n').map((line, i) => <li key={i}>{withLinks(line.slice(2))}</li>)}</ul>;
    return <p>{withLinks(text)}</p>;
}

/** Aviso de Privacidad, Política de Cookies y Términos y Condiciones. */
export default function LegalPage({ page }) {
    const [text, setText] = useState(null);
    const [failed, setFailed] = useState(false);
    useDocumentMeta(page.name, `${page.title} de Harper's Bazaar México.`);

    useEffect(() => {
        let current = true;
        page.load().then(m => current && setText(m.default)).catch(() => current && setFailed(true));
        return () => { current = false; };
    }, [page]);

    if (failed) return <NotFound title="No se pudo cargar la página" message="Revisa tu conexión e inténtalo de nuevo." />;

    return (
        <article className="hb-legal" aria-busy={text === null}>
            <header className="hb-legal-head">
                <h1 className="hb-article-title">{page.title}</h1>
                <p>Última actualización: {page.updated}</p>
            </header>
            {text !== null && (
                <div className="hb-article-body hb-legal-body">
                    {text.trim().split(/\n{2,}/).map((block, i) => <Block key={i} text={block} />)}
                </div>
            )}
        </article>
    );
}
