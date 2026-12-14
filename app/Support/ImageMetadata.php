<?php

namespace App\Support;

/**
 * Lee el pie de foto y el crédito que traen las fotos de agencia o de cámara
 * (IPTC y EXIF), para proponerlos al subir la imagen. Si no hay nada, vacío.
 */
class ImageMetadata
{
    /** @return array{caption: ?string, credit: ?string} */
    public static function read(string $path): array
    {
        $caption = null;
        $credit = null;

        // IPTC (lo que rellenan las agencias): 2#120 pie, 2#110 crédito, 2#080 autor, 2#116 copyright
        if (@getimagesize($path, $info) && isset($info['APP13']) && ($iptc = @iptcparse($info['APP13']))) {
            $caption = self::first($iptc['2#120'] ?? null);
            $credit = self::first($iptc['2#110'] ?? null)
                ?? self::first($iptc['2#080'] ?? null)
                ?? self::first($iptc['2#116'] ?? null);
        }

        // EXIF (cámaras y editores de fotos)
        if (function_exists('exif_read_data') && ($exif = @exif_read_data($path))) {
            $caption ??= self::clean($exif['ImageDescription'] ?? null);
            $credit ??= self::clean($exif['Artist'] ?? null) ?? self::clean($exif['Copyright'] ?? null);
        }

        return ['caption' => $caption, 'credit' => $credit];
    }

    private static function first(?array $values): ?string
    {
        return self::clean($values[0] ?? null);
    }

    private static function clean(mixed $value): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        // Las cámaras suelen guardar ISO-8859-1 y rellenar con espacios o nulos
        if (!mb_check_encoding($value, 'UTF-8')) {
            $value = mb_convert_encoding($value, 'UTF-8', 'ISO-8859-1');
        }
        $value = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $value) ?? '');

        return $value === '' ? null : mb_substr($value, 0, 255);
    }
}
