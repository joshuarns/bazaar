<?php

namespace App\Support;

/** Reconoce enlaces de YouTube y Vimeo. Solo se guarda el id, nunca la URL escrita. */
class VideoUrl
{
    /** @return array{provider: string, source: string}|null */
    public static function parse(?string $url): ?array
    {
        $url = trim((string) $url);

        if (preg_match('~^https?://(?:(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|shorts/|embed/|live/)|youtu\.be/)([\w-]{11})(?![\w-])~i', $url, $m)) {
            return ['provider' => 'youtube', 'source' => $m[1]];
        }

        // Los videos no listados de Vimeo llevan una clave: vimeo.com/123/abc o ?h=abc
        if (preg_match('~^https?://(?:www\.|player\.)?vimeo\.com/(?:video/|channels/[\w-]+/)?(\d{5,15})(?:/([a-f0-9]{6,20}))?(?:[/?#]|$)~i', $url, $m)) {
            $hash = $m[2] ?? '';
            if ($hash === '' && preg_match('~[?&]h=([a-f0-9]{6,20})(?:[&#]|$)~i', $url, $h)) {
                $hash = $h[1];
            }

            return ['provider' => 'vimeo', 'source' => $m[1].($hash !== '' ? '/'.$hash : '')];
        }

        return null;
    }
}
