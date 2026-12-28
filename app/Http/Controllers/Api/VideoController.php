<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Video;

/** Videos colocados en la portada. */
class VideoController extends Controller
{
    public function __invoke()
    {
        return Video::where('active', true)->whereNotNull('slot')->orderBy('order')->orderBy('id')->get()
            ->map->only(['id', 'title', 'description', 'provider', 'embed_url', 'file_url', 'cover_url', 'vertical', 'slot', 'order']);
    }
}
