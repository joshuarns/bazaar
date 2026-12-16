<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Banner;
use App\Models\Category;
use Illuminate\Http\Request;

/** Banners que se muestran en una página del sitio. */
class BannerController extends Controller
{
    public function __invoke(Request $request)
    {
        $data = $request->validate([
            'type'     => 'required|in:home,category,article',
            'category' => 'nullable|string|max:255',
            'article'  => 'nullable|integer',
        ]);

        $categoryId = null;
        $articleId = null;

        if ($data['type'] === 'category' && ! empty($data['category'])) {
            $categoryId = Category::where('slug', $data['category'])->value('id');
        }

        if ($data['type'] === 'article' && ! empty($data['article'])) {
            $article = Article::visible()->find($data['article']);
            $articleId = $article?->id;
            $categoryId = $article?->category_id;
        }

        return Banner::forPage($data['type'], $categoryId, $articleId)
            ->orderBy('order')
            ->get(['id', 'title', 'link', 'image', 'slot', 'scope'])
            ->map(fn (Banner $b) => [
                'id'        => $b->id,
                'title'     => $b->title,
                'link'      => $b->link,
                'image_url' => $b->image_url,
                'slot'      => $b->slot,
                'scope'     => $b->scope,
            ]);
    }
}
