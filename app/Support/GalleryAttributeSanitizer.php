<?php

namespace App\Support;

use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;
use Symfony\Component\HtmlSanitizer\Visitor\AttributeSanitizer\AttributeSanitizerInterface;

/** data-gallery (imágenes en paralelo) solo admite el número de columnas: 1 a 3. */
class GalleryAttributeSanitizer implements AttributeSanitizerInterface
{
    public function getSupportedElements(): ?array
    {
        return ['div'];
    }

    public function getSupportedAttributes(): ?array
    {
        return ['data-gallery'];
    }

    public function sanitizeAttribute(string $element, string $attribute, string $value, HtmlSanitizerConfig $config): ?string
    {
        return preg_match('/^[1-3]$/D', $value) ? $value : null;
    }
}
