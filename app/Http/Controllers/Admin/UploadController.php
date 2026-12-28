<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\ImageMetadata;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Imágenes que se insertan dentro del cuerpo de un artículo desde el editor.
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
}
