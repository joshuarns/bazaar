import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SITE_NAME } from '../site';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import { ArticleImage, VerticalCard } from '../components/ArticleCard';
import { BannerPage, BannerSlot } from '../banners/banners';
import { SmallChevron } from '../components/Icons';
import { mountInstagram } from '../../shared/instagram';
import { mountVideo } from '../../shared/articleVideo';
import useDocumentMeta from '../hooks/useDocumentMeta';
import NotFound from './NotFound';

const formatDate = (iso) => {
    const d = new Date(iso);
    const date = d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
    const time = d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
    return `Publicado el ${date} a las ${time}`;
};

export function ArticleSkeleton() {
    return (
        <div className="hb-article" aria-busy="true">
            <div className="hb-article-head">
                <div className="hb-article-media"><div className="hb-img hb-skeleton" /></div>
                <div className="hb-article-heading">
                    <div className="hb-skeleton" style={{ height: 14, width: 80, marginBottom: 16 }} />
                    <div className="hb-skeleton" style={{ height: 120, marginBottom: 24 }} />
                    <div className="hb-skeleton" style={{ height: 14, width: 200 }} />
                </div>
            </div>
        </div>
    );
}

/** Huecos para banners dentro del texto: tras estos párrafos, si sigue habiendo texto después. */
const INLINE_SLOTS = [{ id: 'article.inline.1', after: 3 }, { id: 'article.inline.2', after: 8 }];

/**
 * Cuerpo del artículo; los videos y posts de Instagram se montan sobre sus marcadores
 * y los banners entre párrafos se pintan en huecos insertados en el texto.
 */
const ArticleBody = React.memo(function ArticleBody({ html }) {
    const ref = useRef(null);
    const [anchors, setAnchors] = useState([]);

    useEffect(() => {
        const body = ref.current;
        const unmounts = [...body.querySelectorAll('[data-instagram]')].map(el => {
            el.classList.add('hb-instagram');
            return mountInstagram(el, el.dataset.instagram);
        });
        body.querySelectorAll('[data-video]').forEach(el => {
            el.classList.add('hb-article-video');
            unmounts.push(mountVideo(el, el.dataset.video, el.dataset.vertical === '1'));
        });

        const paragraphs = [...body.children].filter(el => el.tagName === 'P');
        const created = INLINE_SLOTS.flatMap(({ id, after }) => {
            const p = paragraphs[after - 1];
            if (!p || !p.nextElementSibling) return [];
            const el = document.createElement('div');
            el.className = 'hb-inline-slot';
            p.after(el);
            return [{ id, el }];
        });
        setAnchors(created);

        return () => {
            unmounts.forEach(fn => fn());
            created.forEach(({ el }) => el.remove());
        };
    }, [html]);

    return (
        <>
            <div ref={ref} className="hb-article-body" dangerouslySetInnerHTML={{ __html: html }} />
            {anchors.map(({ id, el }) => createPortal(<BannerSlot id={id} />, el, id))}
        </>
    );
});

export default function ArticlePage() {
    const { category, slug } = useParams();
    const [article, setArticle] = useState(null);
    const [status, setStatus] = useState('loading');

    useEffect(() => {
        setStatus('loading');
        api.get(`/articles/${category}/${slug}`)
            .then(res => { setArticle(res.data); setStatus('ok'); })
            .catch(err => setStatus(err.response?.status === 404 ? 'notfound' : 'error'));
    }, [category, slug]);

    useDocumentMeta(
        status === 'ok' ? (article.meta_title || article.title) : null,
        status === 'ok' ? (article.meta_description || article.excerpt) : null,
    );

    if (status === 'loading') return <ArticleSkeleton />;
    if (status === 'notfound') return <NotFound />;
    if (status === 'error') return <NotFound title="No se pudo cargar el artículo" message="Inténtalo de nuevo en unos minutos." />;

    return <ArticleView article={article} />;
}

/**
 * Artículo completo. Lo usan la página pública y la vista previa del panel
 * (que lo pinta con los datos del formulario, sin guardar).
 */
export function ArticleView({ article }) {
    const hasImage = Boolean(article.image_url);

    return (
        <BannerPage type="article" article={{ id: article.id, title: article.title }} category={article.category}>
        <article className="hb-article">
            <header className={`hb-article-head ${hasImage ? '' : 'no-image'}`}>
                {hasImage && (
                    <figure className="hb-article-media">
                        <ArticleImage article={article} ratio="5x7" loading="eager" />
                        {(article.image_caption || article.image_credit) && (
                            <figcaption className="hb-article-caption">
                                {article.image_caption}
                                {article.image_caption && article.image_credit && ' '}
                                {article.image_credit && <small>{article.image_credit}</small>}
                            </figcaption>
                        )}
                    </figure>
                )}
                <div className="hb-article-heading">
                    {article.category && (
                        <Link to={`/${article.category.slug}`} className="hb-article-category">{article.category.name}</Link>
                    )}
                    <h1 className="hb-article-title">{article.title}</h1>
                    <div className="hb-article-signature">
                        {article.author && <span>Por <strong>{article.author}</strong></span>}
                        {article.published_at && <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>}
                    </div>
                </div>
            </header>

            <div className="hb-article-main">
                {article.excerpt && <p className="hb-article-lead">{article.excerpt}</p>}

                {/* HTML limpiado en el servidor (App\Support\ArticleHtml) antes de guardarse */}
                {article.content && (
                    <ArticleBody html={article.content} />
                )}

                <BannerSlot id="article.end" />

                <a href="#" className="hb-article-push">
                    <div className="hb-article-push-text">
                        <div className="hb-push-title">La Newsletter {SITE_NAME}</div>
                        <div>Moda audaz, belleza visionaria, cultura iconoclasta: ¡cada semana en tu newsletter {SITE_NAME}!</div>
                    </div>
                    <span className="hb-cta">Me inscribo <SmallChevron /></span>
                </a>

                {article.tags?.length > 0 && (
                    <section className="hb-article-tags">
                        <h2>Temas relacionados</h2>
                        <ul className="hb-pills">
                            {article.tags.map(tag => <li key={tag.id}><span className="hb-pill">{tag.name}</span></li>)}
                        </ul>
                    </section>
                )}
            </div>

            <aside className="hb-article-aside"><BannerSlot id="article.aside" /></aside>

            {article.related?.length > 0 && (
                <section className="hb-related">
                    <h2 className="hb-related-title">Te puede interesar</h2>
                    <ul className="hb-related-grid">
                        {article.related.map(item => <li key={item.id}><VerticalCard article={item} /></li>)}
                    </ul>
                </section>
            )}
        </article>
        </BannerPage>
    );
}
