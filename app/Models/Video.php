<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Video extends Model
{
    /** Huecos de la portada para videos: los mismos que para banners (ver resources/js/shared/bannerSlots.js). */
    public const SLOT_PATTERN = '/^home\.(aside|top|middle|after-section\.[1-9]|section-aside\.[1-9])$/D';

    protected $fillable = ['title', 'description', 'provider', 'source', 'cover', 'vertical', 'slot', 'active', 'order'];

    protected $casts = ['active' => 'boolean', 'vertical' => 'boolean', 'order' => 'integer'];

    protected $appends = ['embed_url', 'file_url', 'cover_url'];

    protected $hidden = ['source', 'cover'];

    /** Reproductor oficial. YouTube va por el dominio sin cookies. */
    public function getEmbedUrlAttribute(): ?string
    {
        if ($this->provider === 'youtube') {
            return "https://www.youtube-nocookie.com/embed/{$this->source}?rel=0&playsinline=1";
        }
        if ($this->provider === 'vimeo') {
            [$id, $hash] = array_pad(explode('/', $this->source), 2, null);

            return "https://player.vimeo.com/video/{$id}?dnt=1".($hash ? "&h={$hash}" : '');
        }

        return null;
    }

    public function getFileUrlAttribute(): ?string
    {
        return $this->provider === 'file' ? Storage::url($this->source) : null;
    }

    /** Portada subida o, en YouTube, la miniatura del video. */
    public function getCoverUrlAttribute(): ?string
    {
        if ($this->cover) {
            return Storage::url($this->cover);
        }

        return $this->provider === 'youtube' ? "https://i.ytimg.com/vi/{$this->source}/hqdefault.jpg" : null;
    }

    /** Siguiente posición libre dentro de un hueco. */
    public static function nextOrder(?string $slot): int
    {
        return (int) static::where('slot', $slot)->max('order') + 1;
    }
}
