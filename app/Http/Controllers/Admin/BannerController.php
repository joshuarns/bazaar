<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Banner;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class BannerController extends Controller
{
    public function index()
    {
        $banners = Banner::orderBy('order')->latest('id')->get();

        // Nombre de la categoría o el artículo al que se limita cada banner
        $categories = Category::whereIn('id', $banners->where('scope', 'category')->pluck('scope_id'))->pluck('name', 'id');
        $articles = Article::with('category:id,slug')
            ->whereIn('id', $banners->where('scope', 'article')->pluck('scope_id'))
            ->get(['id', 'title', 'slug', 'category_id'])
            ->keyBy('id');

        return $banners->map(function (Banner $banner) use ($categories, $articles) {
            $article = $banner->scope === 'article' ? $articles->get($banner->scope_id) : null;

            return $banner->toArray() + [
                'scope_name' => match ($banner->scope) {
                    'category' => $categories->get($banner->scope_id),
                    'article'  => $article?->title,
                    default    => null,
                },
                'article_path' => $article?->category ? '/'.$article->category->slug.'/'.$article->slug : null,
            ];
        });
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'title'  => 'nullable|string|max:255',
            'link'   => 'nullable|url|max:2048',
            'active' => 'boolean',
            'image'  => 'required|image|max:10240',
            ...$this->placementRules(),
        ]);

        $data = $this->withPlacement($data);
        $data['image'] = $request->file('image')->store('banners', 'public');

        return response()->json(Banner::create($data), 201);
    }

    public function update(Request $request, Banner $banner)
    {
        $data = $request->validate([
            'title'  => 'nullable|string|max:255',
            'link'   => 'nullable|url|max:2048',
            'active' => 'sometimes|boolean',
            ...$this->placementRules(),
        ]);

        $banner->update($this->withPlacement($data));

        return response()->json($banner);
    }

    public function destroy(Banner $banner)
    {
        if ($banner->image) {
            Storage::disk('public')->delete($banner->image);
        }
        $banner->delete();

        return response()->json(null, 204);
    }

    private function placementRules(): array
    {
        return [
            'slot'     => ['sometimes', 'nullable', 'string', 'regex:'.Banner::SLOT_PATTERN],
            'scope'    => 'sometimes|in:all,category,article',
            'scope_id' => 'nullable|integer',
        ];
    }

    /**
     * Comprueba que el alcance encaja con el hueco (p. ej. "solo este artículo"
     * solo existe en huecos de artículo) y rellena la posición antigua.
     */
    private function withPlacement(array $data): array
    {
        if (! array_key_exists('slot', $data)) {
            unset($data['scope'], $data['scope_id']);

            return $data;
        }

        if ($data['slot'] === null) {
            return [...$data, 'scope' => 'all', 'scope_id' => null];
        }

        $type = Banner::pageTypeOf($data['slot']);
        $scope = $data['scope'] ?? 'all';

        if (! in_array($scope, Banner::SCOPES[$type], true)) {
            throw ValidationException::withMessages(['scope' => 'Ese alcance no es válido para este hueco.']);
        }

        $exists = match ($scope) {
            'category' => Category::whereKey($data['scope_id'] ?? 0)->exists(),
            'article'  => Article::whereKey($data['scope_id'] ?? 0)->exists(),
            default    => true,
        };
        if (! $exists) {
            throw ValidationException::withMessages(['scope_id' => 'No se encontró la página elegida.']);
        }

        return [
            ...$data,
            'scope'    => $scope,
            'scope_id' => $scope === 'all' ? null : $data['scope_id'],
            'position' => str_contains($data['slot'], 'aside') ? 'sidebar' : 'inline',
        ];
    }
}
