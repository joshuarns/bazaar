import React, { useEffect, useState } from 'react';
import { ArticleSkeleton, ArticleView } from './ArticlePage';
import useDocumentMeta from '../hooks/useDocumentMeta';

/**
 * Vista previa de un artículo sin guardar. La abre el panel dentro de un
 * iframe y le envía los datos del formulario con postMessage (solo se aceptan
 * mensajes del mismo dominio). Se pinta con los mismos componentes y estilos
 * que la página pública.
 */
export default function PreviewPage() {
    const [article, setArticle] = useState(null);

    useEffect(() => {
        // Que no la indexen los buscadores
        const robots = document.createElement('meta');
        robots.name = 'robots';
        robots.content = 'noindex, nofollow';
        document.head.appendChild(robots);

        const onMessage = (e) => {
            if (e.origin !== window.location.origin || e.data?.type !== 'bazaar:preview') return;
            setArticle(e.data.article);
        };
        window.addEventListener('message', onMessage);
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'bazaar:preview-ready' }, window.location.origin);
        }
        return () => { window.removeEventListener('message', onMessage); robots.remove(); };
    }, []);

    useDocumentMeta(article ? `Vista previa: ${article.title || 'Sin título'}` : 'Vista previa', null);

    if (!article) return <ArticleSkeleton />;

    return <ArticleView article={{ ...article, title: article.title || 'Sin título' }} />;
}
