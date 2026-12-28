<?php

namespace App\Support;

use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Limpia el HTML del cuerpo de los artículos antes de guardarlo.
 *
 * Solo deja pasar lo que produce el editor del panel (párrafos, títulos, listas,
 * citas, enlaces, imágenes, alineación, videos y posts de Instagram). Elimina scripts, estilos, iframes y atributos de
 * eventos (onclick, onerror…), así el sitio público puede mostrarlo sin riesgo.
 */
class ArticleHtml
{
    private const ELEMENTS = [
        'p' => ['style'], 'br' => [], 'hr' => [],
        'h2' => ['style'], 'h3' => ['style'], 'h4' => ['style'],
        'strong' => [], 'b' => [], 'em' => [], 'i' => [], 'u' => [], 's' => [],
        'ul' => [], 'ol' => [], 'li' => [],
        'blockquote' => [],
        'a' => ['href', 'title', 'target'],
        'img' => ['src', 'alt', 'title'],
        // Imágenes del cuerpo: <figure><img><figcaption>pie <small>crédito</small></figcaption></figure>
        'figure' => [], 'figcaption' => [], 'small' => [],
        // Posts de Instagram, imágenes en paralelo y videos
        'div' => ['data-instagram', 'data-gallery', 'data-video', 'data-vertical'],
    ];

    private static ?HtmlSanitizer $sanitizer = null;

    public static function clean(?string $html): ?string
    {
        if ($html === null || trim($html) === '') {
            return null;
        }

        $clean = self::sanitizer()->sanitize($html);

        // Los divs de Instagram o de video que se quedan sin enlace sobran
        $clean = preg_replace('#<div(?: data-vertical="1")?>\s*</div>#', '', $clean);

        // Imágenes subidas al propio sitio: dirección relativa, válida en cualquier dominio
        $appUrl = rtrim((string) config('app.url'), '/');
        if ($appUrl !== '') {
            $clean = str_replace($appUrl.'/storage/', '/storage/', $clean);
        }

        // El editor deja párrafos vacíos al final; no aportan nada al artículo
        $clean = preg_replace('#(?:<p>(?:\s|&nbsp;|<br\s*/?>)*</p>\s*)+$#u', '', $clean);

        return trim($clean) === '' ? null : $clean;
    }

    private static function sanitizer(): HtmlSanitizer
    {
        if (self::$sanitizer) {
            return self::$sanitizer;
        }

        $config = (new HtmlSanitizerConfig())
            ->allowLinkSchemes(['https', 'http', 'mailto'])
            ->allowMediaSchemes(['https', 'http'])
            ->allowRelativeLinks()
            ->allowRelativeMedias()
            ->forceAttribute('a', 'rel', 'noopener noreferrer')
            // style solo admite la alineación del texto (ver TextAlignStyleSanitizer)
            ->withAttributeSanitizer(new TextAlignStyleSanitizer())
            // data-instagram solo admite enlaces a publicaciones (ver InstagramAttributeSanitizer)
            ->withAttributeSanitizer(new InstagramAttributeSanitizer())
            // data-gallery solo admite el número de columnas (ver GalleryAttributeSanitizer)
            ->withAttributeSanitizer(new GalleryAttributeSanitizer())
            // data-video solo admite YouTube, Vimeo o archivos propios (ver VideoAttributeSanitizer)
            ->withAttributeSanitizer(new VideoAttributeSanitizer())
            ->withMaxInputLength(500_000);

        foreach (self::ELEMENTS as $element => $attributes) {
            $config = $config->allowElement($element, $attributes);
        }

        return self::$sanitizer = new HtmlSanitizer($config);
    }
}
