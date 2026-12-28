<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;

/** Tamaño máximo de un video subido: lo que admite PHP en este servidor, con un tope propio. */
class UploadLimit
{
    private const MAX_VIDEO_BYTES = 200 * 1024 * 1024;

    public static function videoBytes(): int
    {
        return (int) min(UploadedFile::getMaxFilesize(), self::MAX_VIDEO_BYTES);
    }

    public static function videoRule(): string
    {
        return 'file|mimetypes:video/mp4,video/webm|max:'.intdiv(self::videoBytes(), 1024);
    }
}
