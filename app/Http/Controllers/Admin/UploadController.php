<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\ImageMetadata;
use App\Support\UploadLimit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Imágenes y videos que se insertan dentro del cuerpo de un artículo desde el editor.
 * Devuelve también el pie y el crédito que traiga la foto, como sugerencia.
 */
class UploadController extends Controller
{
    public function store(Request $request)
    {
        $request->validate([
            'image' => 'required|image|mimes:jpg,jpeg,png,webp,gif|max:5120',
        ]);

        $file = $request->file('image');
        $meta = ImageMetadata::read($file->getRealPath());
        $path = $file->store('editor', 'public');

        return response()->json(['url' => Storage::url($path), ...$meta], 201);
    }

    public function videoLimit()
    {
        return ['max_upload' => UploadLimit::videoBytes()];
    }

    public function storeVideo(Request $request)
    {
        $request->validate(
            ['file' => 'required|'.UploadLimit::videoRule()],
            ['file.mimetypes' => 'El video debe ser MP4 o WebM.'],
        );

        return response()->json(['url' => Storage::url($request->file('file')->store('editor', 'public'))], 201);
    }
}
