/**
 * Posts de Instagram dentro de los artículos.
 * En el HTML se guarda solo <div data-instagram="https://www.instagram.com/p/CODIGO/"></div>;
 * el marco oficial se monta en el navegador (editor y web pública).
 */
const POST = /(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]{5,40})/i;

/** Acepta el enlace de un post, reel o vídeo, o el código de inserción completo. Devuelve la URL limpia o null. */
export function parseInstagram(input) {
    const m = String(input || '').match(POST);
    if (!m) return null;
    const type = m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase();
    return `https://www.instagram.com/${type}/${m[2]}/`;
}

/** Monta el marco oficial en `el`. Devuelve una función para desmontarlo. */
export function mountInstagram(el, rawUrl) {
    const url = parseInstagram(rawUrl);
    if (!url) return () => {};

    const iframe = document.createElement('iframe');
    iframe.src = `${url}embed/captioned/`;
    iframe.title = 'Publicación de Instagram';
    iframe.loading = 'lazy';
    iframe.allow = 'encrypted-media; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.setAttribute('scrolling', 'no');

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Ver en Instagram';

    el.replaceChildren(iframe, link);

    // Instagram avisa de la altura real del post cuando termina de cargar
    const onMessage = (e) => {
        if (e.origin !== 'https://www.instagram.com' || e.source !== iframe.contentWindow) return;
        try {
            const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
            const height = Number(data?.details?.height);
            if (data?.type === 'MEASURE' && height > 0) iframe.style.height = `${Math.min(height, 3000)}px`;
        } catch { /* mensaje que no es nuestro */ }
    };
    window.addEventListener('message', onMessage);

    return () => {
        window.removeEventListener('message', onMessage);
        el.replaceChildren();
    };
}
