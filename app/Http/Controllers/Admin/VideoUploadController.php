<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\File;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Videos subidos por trozos: cada petición queda por debajo de lo que admite
 * el servidor (PHP, nginx) y aquí se van uniendo hasta tener el archivo entero.
 */
class VideoUploadController extends Controller
{
    public const MAX_BYTES = 200 * 1024 * 1024;

    private const MAX_CHUNK_BYTES = 5 * 1024 * 1024;

    private const EXTENSIONS = ['video/mp4' => 'mp4', 'video/x-m4v' => 'mp4', 'video/webm' => 'webm'];

    /** Carpeta final según dónde se use el video. */
    private const FOLDERS = ['article' => 'editor', 'home' => 'videos'];

    public function show()
    {
        return ['max_upload' => self::MAX_BYTES, 'chunk_size' => $this->chunkSize()];
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'id'     => 'required|uuid',
            'for'    => 'required|in:'.implode(',', array_keys(self::FOLDERS)),
            'size'   => 'required|integer|min:1|max:'.self::MAX_BYTES,
            'offset' => 'required|integer|min:0|lt:size',
            'chunk'  => 'required|file|max:'.intdiv(self::MAX_CHUNK_BYTES, 1024),
        ], ['size.max' => 'El video pesa más de '.(self::MAX_BYTES / 1024 / 1024).' MB.']);

        $disk = Storage::disk('local');
        $disk->makeDirectory('chunks');
        if ((int) $data['offset'] === 0) {
            $this->deleteStale();
        }

        $path = $disk->path('chunks/'.$request->user()->id.'-'.strtolower($data['id']).'.part');
        $written = $this->append($path, $request->file('chunk'), (int) $data['offset'], (int) $data['size']);

        if ($written < (int) $data['size']) {
            return ['received' => $written];
        }

        try {
            $file = new File($path);
            $extension = self::EXTENSIONS[$file->getMimeType()] ?? null;
            if (! $extension) {
                throw ValidationException::withMessages(['file' => 'El video debe ser MP4 o WebM.']);
            }
            $stored = Storage::disk('public')->putFileAs(self::FOLDERS[$data['for']], $file, Str::random(40).'.'.$extension);
        } finally {
            @unlink($path);
        }

        return response()->json(['path' => $stored, 'url' => Storage::url($stored)], 201);
    }

    /** Escribe el trozo en su sitio y devuelve cuánto hay. Repetir un trozo es inofensivo. */
    private function append(string $path, UploadedFile $chunk, int $offset, int $size): int
    {
        $out = fopen($path, 'c+b');
        flock($out, LOCK_EX);
        try {
            if (fstat($out)['size'] < $offset || $offset + $chunk->getSize() > $size) {
                throw ValidationException::withMessages(['file' => 'La subida se interrumpió. Vuelve a intentarlo.']);
            }
            ftruncate($out, $offset);
            fseek($out, $offset);
            $in = fopen($chunk->getRealPath(), 'rb');
            $copied = stream_copy_to_stream($in, $out);
            fclose($in);
            abort_if($copied !== $chunk->getSize(), 507, 'No hay espacio en el servidor.');

            return $offset + $copied;
        } finally {
            fclose($out);
        }
    }

    private function chunkSize(): int
    {
        // Algo menos de lo que admite PHP: la petición lleva también los demás campos
        return (int) min(UploadedFile::getMaxFilesize() * 0.9, self::MAX_CHUNK_BYTES);
    }

    /** Restos de subidas abandonadas hace más de un día. */
    private function deleteStale(): void
    {
        foreach (glob(Storage::disk('local')->path('chunks/*.part')) as $file) {
            if (@filemtime($file) < time() - 86400) {
                @unlink($file);
            }
        }
    }
}
