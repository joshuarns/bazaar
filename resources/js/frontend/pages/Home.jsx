import React, { useEffect, useState } from 'react';
import { SHOW_MAGAZINE, SITE_NAME } from '../site';
import ArticleSection from '../components/ArticleSection';
import MagazinePush from '../components/MagazinePush';
import Dossier from '../components/Dossier';
import MostRead from '../components/MostRead';
import { KiosquePush, NewsletterPush } from '../components/AsidePushes';
import { BannerPage, BannerSlot } from '../banners/banners';
import { VideoPage, VideoSlot } from '../videos/videos';
import api from '../services/api';
import useDocumentMeta from '../hooks/useDocumentMeta';

/** Hueco del home: primero sus videos y después su banner. */
const Slot = ({ id }) => <><VideoSlot id={id} /><BannerSlot id={id} /></>;
/** En la columna lateral van juntos, para que se fijen a la vez al bajar. */
const AsideSlot = ({ id }) => <div className="hb-aside-slot"><Slot id={id} /></div>;

// Columna derecha de cada sección, en orden: null = hueco para videos o un banner vertical.
const SECTION_ASIDES = [<NewsletterPush />, null, SHOW_MAGAZINE ? <KiosquePush /> : null, null];
const MAX_SECTION_SLOTS = 9;

function sectionAside(i) {
    const push = SECTION_ASIDES[i % SECTION_ASIDES.length];
    if (push || i >= MAX_SECTION_SLOTS) return push;
    return <AsideSlot id={`home.section-aside.${i + 1}`} />;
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
        <VideoPage>
        <div className="hb-home">
            <ArticleSection articles={une} badge="Destacado" aside={<AsideSlot id="home.aside" />} />

            <Slot id="home.top" />

            {SHOW_MAGAZINE && <MagazinePush meta={data.magazine} />}

            <Dossier dossier={data.dossier} />

            <MostRead articles={data.most_read} />

            <Slot id="home.middle" />

            {(data.sections || []).map((section, i) => (
                <React.Fragment key={section.slug}>
                    <ArticleSection
                        title={section.title}
                        slug={section.slug}
                        articles={section.articles}
                        aside={sectionAside(i)}
                    />
                    {i < MAX_SECTION_SLOTS && <Slot id={`home.after-section.${i + 1}`} />}
                </React.Fragment>
            ))}
        </div>
        </VideoPage>
        </BannerPage>
    );
}
