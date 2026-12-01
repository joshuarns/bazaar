<?php

namespace App\Support;

use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;
use Symfony\Component\HtmlSanitizer\Visitor\AttributeSanitizer\AttributeSanitizerInterface;

/**
 * Del atributo style solo deja pasar la alineación del texto que pone el editor
 * (text-align: left | center | right). Cualquier otra regla CSS se descarta.
 */
class TextAlignStyleSanitizer implements AttributeSanitizerInterface
{
    public const ELEMENTS = ['p', 'h2', 'h3', 'h4'];

    private const ALIGNMENTS = ['left', 'center', 'right'];

    public function getSupportedElements(): ?array
    {
        return self::ELEMENTS;
    }

    public function getSupportedAttributes(): ?array
    {
        return ['style'];
    }

    public function sanitizeAttribute(string $element, string $attribute, string $value, HtmlSanitizerConfig $config): ?string
    {
        if (preg_match('/(?:^|;)\s*text-align\s*:\s*([a-z]+)\s*(?:;|$)/i', $value, $m)) {
            $align = strtolower($m[1]);
            if (in_array($align, self::ALIGNMENTS, true) && $align !== 'left') {
                return "text-align: {$align}";
            }
        }

        // Sin alineación válida (o "left", que es la de por defecto): se quita el atributo
        return null;
    }
}
