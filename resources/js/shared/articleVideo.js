/**
 * Videos dentro de las notas.
 * En el HTML se guarda solo <div data-video="ENLACE" data-vertical="1"></div>
 * con el enlace limpio de YouTube o Vimeo, o la ruta del archivo subido. El
 * reproductor se monta en el navegador (editor y web pública). El servidor
 * valida los mismos enlaces (App\Support\VideoAttributeSanitizer).
 */
const YOUTUBE = /^https?:\/\/(?:(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i;
const VIMEO = /^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/|channels\/[\w-]+\/)?(\d{5,15})(?:\/([a-f0-9]{6,20}))?(?:[/?#]|$)/i;
const FILE = /^\/storage\/editor\/[A-Za-z0-9]+\.(?:mp4|webm)$/;

/** Acepta un enlace, el código de inserción <iframe> o un archivo del sitio. Devuelve { src, embed, cover, vertical } o null. */
export function parseVideo(input) {
    let url = String(input || '').trim();
    if (/^<iframe/i.test(url)) url = (url.match(/\ssrc=["']([^"']+)["']/i)?.[1] || '').replace(/&amp;/g, '&').replace(/^\/\//, 'https://');

    if (FILE.test(url)) return { src: url, file: true, vertical: false };

    const yt = url.match(YOUTUBE);
    if (yt) {
        return {
            src: `https://www.youtube.com/watch?v=${yt[1]}`,
            embed: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&playsinline=1`,
            cover: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`,
            vertical: /youtube\.com\/shorts\//i.test(url),
        };
    }

    const vimeo = url.match(VIMEO);
    if (vimeo) {
        const hash = vimeo[2] || url.match(/[?&]h=([a-f0-9]{6,20})(?:[&#]|$)/i)?.[1];
        return {
            src: `https://vimeo.com/${vimeo[1]}${hash ? `/${hash}` : ''}`,
            embed: `https://player.vimeo.com/video/${vimeo[1]}?dnt=1${hash ? `&h=${hash}` : ''}`,
            vertical: false,
        };
    }
    return null;
}

const PLAY_ICON = '<span class="hb-video-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg></span>';

/** Monta el reproductor en `el`. YouTube no se carga hasta pulsar. Devuelve una función para desmontarlo. */
export function mountVideo(el, src, vertical = false) {
    const video = parseVideo(src);
    if (!video) return () => {};

    const frame = document.createElement('div');
    frame.className = 'hb-video-frame';
    el.classList.toggle('hb-video--vertical', vertical);

    const iframe = (autoplay) => {
        const f = document.createElement('iframe');
        f.title = 'Video';
        f.loading = autoplay ? 'eager' : 'lazy';
        f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
        f.referrerPolicy = 'strict-origin-when-cross-origin';
        f.allowFullscreen = true;
        f.src = video.embed + (autoplay ? '&autoplay=1' : '');
        return f;
    };

    if (video.file) {
        const player = document.createElement('video');
        Object.assign(player, { src: video.src, controls: true, playsInline: true, preload: 'metadata' });
        frame.append(player);
    } else if (video.cover) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'hb-video-play';
        button.setAttribute('aria-label', 'Reproducir video');
        button.innerHTML = PLAY_ICON;
        const img = document.createElement('img');
        img.src = video.cover;
        img.alt = '';
        img.loading = 'lazy';
        button.prepend(img);
        button.addEventListener('click', () => frame.replaceChildren(iframe(true)));
        frame.append(button);
    } else {
        frame.append(iframe(false));
    }

    el.replaceChildren(frame);
    return () => el.replaceChildren();
}
