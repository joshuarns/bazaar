import React, { useEffect, useState } from 'react';
import { SITE_NAME } from '../site';
import ArticleSection from '../components/ArticleSection';
import MagazinePush from '../components/MagazinePush';
import Dossier from '../components/Dossier';
import MostRead from '../components/MostRead';
import { KiosquePush, NewsletterPush } from '../components/AsidePushes';
import { BannerPage, BannerSlot } from '../banners/banners';
import api from '../services/api';
import useDocumentMeta from '../hooks/useDocumentMeta';

// Columna derecha de cada sección, en orden: null = hueco para un banner vertical.
const SECTION_ASIDES = [<NewsletterPush />, null, <KiosquePush />, null];
const MAX_SECTION_SLOTS = 9;

function sectionAside(i) {
    const push = SECTION_ASIDES[i % SECTION_ASIDES.length];
    if (push || i >= MAX_SECTION_SLOTS) return push;
    return <BannerSlot id={`home.section-aside.${i + 1}`} />;
}

export default function Home() {
    const [data, setData] = useState(null);
    useDocumentMeta(null, `Moda, belleza, cultura y estilo de vida: las últimas tendencias en ${SITE_NAME}.`);

    useEffect(() => {
        api.get('/home').then(res => setData(res.data)).catch(() => setData({}));
    }, []);

    if (!data) {
        return (
            <div className="hb-home animate-pulse">
                <div className="hb-img hb-ratio-16x9" />
            </div>
        );
    }

    const une = data.featured ? [data.featured, ...(data.une || [])] : [];

    return (
        <BannerPage type="home">
        <div className="hb-home">
            <ArticleSection articles={une} badge="Destacado" aside={<BannerSlot id="home.aside" />} />

            <BannerSlot id="home.top" />

            <MagazinePush meta={data.magazine} />

            <Dossier dossier={data.dossier} />

            <MostRead articles={data.most_read} />

            <BannerSlot id="home.middle" />

            {(data.sections || []).map((section, i) => (
                <React.Fragment key={section.slug}>
                    <ArticleSection
                        title={section.title}
                        slug={section.slug}
                        articles={section.articles}
                        aside={sectionAside(i)}
                    />
                    {i < MAX_SECTION_SLOTS && <BannerSlot id={`home.after-section.${i + 1}`} />}
                </React.Fragment>
            ))}
        </div>
        </BannerPage>
    );
}
