import React from 'react';
import { Routes, Route } from 'react-router-dom';
import FrontendLayout from './layouts/FrontendLayout';
import Home from './pages/Home';
import ArticlePage from './pages/ArticlePage';
import CategoryPage from './pages/CategoryPage';
import NotFound from './pages/NotFound';
import PreviewPage from './pages/PreviewPage';
import NewsletterPage from './pages/NewsletterPage';
import LegalPage from './pages/LegalPage';
import { LEGAL_PAGES } from './legal';

export default function App() {
    return (
        <Routes>
            <Route element={<FrontendLayout />}>
                <Route index element={<Home />} />
                <Route path="/_preview" element={<PreviewPage />} />
                <Route path="/newsletter" element={<NewsletterPage />} />
                {LEGAL_PAGES.map(page => <Route key={page.slug} path={`/${page.slug}`} element={<LegalPage key={page.slug} page={page} />} />)}
                <Route path="/:category" element={<CategoryPage />} />
                <Route path="/:category/:slug" element={<ArticlePage />} />
                <Route path="*" element={<NotFound />} />
            </Route>
        </Routes>
    );
}
