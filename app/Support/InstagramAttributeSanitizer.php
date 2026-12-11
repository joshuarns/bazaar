<?php

namespace App\Support;

use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;
use Symfony\Component\HtmlSanitizer\Visitor\AttributeSanitizer\AttributeSanitizerInterface;

/**
 * data-instagram solo admite el enlace limpio de una publicación de Instagram.
 * La web monta el marco oficial a partir de él; nunca se guarda HTML ni scripts de terceros.
 */
class InstagramAttributeSanitizer implements AttributeSanitizerInterface
{
    public function getSupportedElements(): ?array
    {
        return ['div'];
    }

    public function getSupportedAttributes(): ?array
    {
        return ['data-instagram'];
    }

    public function sanitizeAttribute(string $element, string $attribute, string $value, HtmlSanitizerConfig $config): ?string
    {
        return preg_match('#^https://www\.instagram\.com/(?:p|reel|tv)/[\w-]{5,40}/$#D', $value) ? $value : null;
    }
}
