<?php

namespace App\Support;

use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;
use Symfony\Component\HtmlSanitizer\Visitor\AttributeSanitizer\AttributeSanitizerInterface;

/**
 * data-video solo admite el enlace limpio de YouTube o Vimeo, o un video subido
 * desde el editor (ver resources/js/shared/articleVideo.js). data-vertical, solo "1".
 */
class VideoAttributeSanitizer implements AttributeSanitizerInterface
{
    private const SOURCE = '~^(?:https://www\.youtube\.com/watch\?v=[\w-]{11}|https://vimeo\.com/\d{5,15}(?:/[a-f0-9]{6,20})?|/storage/editor/[A-Za-z0-9]+\.(?:mp4|webm))$~Di';

    public function getSupportedElements(): ?array
    {
        return ['div'];
    }

    public function getSupportedAttributes(): ?array
    {
        return ['data-video', 'data-vertical'];
    }

    public function sanitizeAttribute(string $element, string $attribute, string $value, HtmlSanitizerConfig $config): ?string
    {
        $valid = $attribute === 'data-vertical' ? $value === '1' : preg_match(self::SOURCE, $value);

        return $valid ? $value : null;
    }
}
