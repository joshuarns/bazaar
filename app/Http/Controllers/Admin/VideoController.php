<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Video;
use App\Support\UploadLimit;
use App\Support\VideoUrl;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class VideoController extends Controller
{
    public function index()
    {
        return [
            'videos'     => Video::orderBy('slot')->orderBy('order')->orderBy('id')->get(),
            'max_upload' => UploadLimit::videoBytes(),
        ];
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            ...$this->rules(),
            'url'  => 'required_without:file|nullable|string|max:2048',
            'file' => 'required_without:url|nullable|'.UploadLimit::videoRule(),
        ], [
            'url.required_without'  => 'Pega el enlace del video o sube un archivo.',
            'file.required_without' => 'Pega el enlace del video o sube un archivo.',
            'file.mimetypes'        => 'El video debe ser MP4 o WebM.',
        ]);

        if ($request->hasFile('file')) {
            $source = ['provider' => 'file', 'source' => $request->file('file')->store('videos', 'public')];
        } else {
            $source = VideoUrl::parse($data['url'])
                ?? throw ValidationException::withMessages(['url' => 'Ese enlace no es de un video de YouTube o Vimeo.']);
        }

        unset($data['url'], $data['file'], $data['cover']);
        if ($request->hasFile('cover')) {
            $data['cover'] = $request->file('cover')->store('videos', 'public');
        }
        $data['order'] = Video::nextOrder($data['slot'] ?? null);

        return response()->json(Video::create([...$data, ...$source])->refresh(), 201);
    }

    public function update(Request $request, Video $video)
    {
        $data = $request->validate([...$this->rules(), 'order' => 'sometimes|integer|min:0|max:100000']);

        unset($data['cover']);
        if ($request->hasFile('cover')) {
            $old = $video->cover;
            $data['cover'] = $request->file('cover')->store('videos', 'public');
        }

        // Al cambiar de hueco va al final de los que ya hay
        if (array_key_exists('slot', $data) && $data['slot'] !== $video->slot) {
            $data['order'] = Video::nextOrder($data['slot']);
        }

        $video->update($data);
        if (! empty($old)) {
            Storage::disk('public')->delete($old);
        }

        return response()->json($video);
    }

    public function destroy(Video $video)
    {
        $files = array_filter([$video->cover, $video->provider === 'file' ? $video->source : null]);
        $video->delete();
        Storage::disk('public')->delete($files);

        return response()->json(null, 204);
    }

    private function rules(): array
    {
        return [
            'title'       => 'sometimes|nullable|string|max:255',
            'description' => 'sometimes|nullable|string|max:500',
            'vertical'    => 'sometimes|boolean',
            'active'      => 'sometimes|boolean',
            'cover'       => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
            'slot'        => ['sometimes', 'nullable', 'string', 'regex:'.Video::SLOT_PATTERN],
        ];
    }
}
