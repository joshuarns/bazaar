<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Banner extends Model
{
    /** Huecos del sitio donde se puede colocar un banner (ver resources/js/shared/bannerSlots.js). */
    public const SLOT_PATTERN = '/^(home\.(aside|top|middle|after-section\.[1-9]|section-aside\.[1-9])|category\.(aside|middle|bottom)|article\.(aside|inline\.[12]|end))$/';

    /** Alcances válidos según el tipo de página del hueco. */
    public const SCOPES = [
        'home'     => ['all'],
        'category' => ['all', 'category'],
        'article'  => ['all', 'category', 'article'],
    ];

    protected $fillable = ['title', 'link', 'image', 'position', 'slot', 'scope', 'scope_id', 'active', 'order'];

    protected $casts = ['active' => 'boolean', 'scope_id' => 'integer'];

    protected $appends = ['image_url', 'format'];

    public function getImageUrlAttribute(): ?string
    {
        return $this->image ? Storage::url($this->image) : null;
    }

    /** horizontal o vertical (los huecos laterales son verticales). */
    public function getFormatAttribute(): ?string
    {
        if (! $this->slot) {
            return null;
        }

        return str_contains($this->slot, 'aside') ? 'vertical' : 'horizontal';
    }

    public static function pageTypeOf(string $slot): string
    {
        return explode('.', $slot)[0];
    }

    /** Banners activos para una página: los de todo el sitio y los de su categoría o artículo. */
    public function scopeForPage(Builder $query, string $type, ?int $categoryId = null, ?int $articleId = null): Builder
    {
        return $query->where('active', true)
            ->where('slot', 'like', $type.'.%')
            ->where(function (Builder $q) use ($categoryId, $articleId) {
                $q->where('scope', 'all');
                if ($categoryId) {
                    $q->orWhere(fn ($q) => $q->where('scope', 'category')->where('scope_id', $categoryId));
                }
                if ($articleId) {
                    $q->orWhere(fn ($q) => $q->where('scope', 'article')->where('scope_id', $articleId));
                }
            });
    }
}
