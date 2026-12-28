<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Video;
use App\Support\ArticleHtml;
use App\Support\VideoUrl;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class VideoTest extends TestCase
{
    use RefreshDatabase;

    private function as(string $role): static
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role])->save();

        return $this->actingAs($user);
    }

    public function test_recognises_youtube_and_vimeo_links_only(): void
    {
        $yt = ['provider' => 'youtube', 'source' => 'dQw4w9WgXcQ'];
        $this->assertSame($yt, VideoUrl::parse('https://www.youtube.com/watch?app=x&v=dQw4w9WgXcQ&t=3s'));
        $this->assertSame($yt, VideoUrl::parse('https://youtu.be/dQw4w9WgXcQ?si=abc'));
        $this->assertSame($yt, VideoUrl::parse('https://youtube.com/shorts/dQw4w9WgXcQ'));
        $this->assertSame('76979871', VideoUrl::parse('https://vimeo.com/76979871')['source']);
        $this->assertSame('76979871/abcdef12', VideoUrl::parse('https://vimeo.com/76979871/abcdef12')['source']);
        $this->assertSame('76979871/abcdef12', VideoUrl::parse('https://player.vimeo.com/video/76979871?h=abcdef12')['source']);
        $this->assertNull(VideoUrl::parse('https://evil.test/?u=https://youtu.be/dQw4w9WgXcQ'));
        $this->assertNull(VideoUrl::parse('javascript:alert(1)'));
        $this->assertNull(VideoUrl::parse('https://www.youtube.com/@canal'));
    }

    public function test_admin_places_moves_and_removes_a_video(): void
    {
        $this->as('admin');
        $a = $this->postJson('/api/admin/videos', ['url' => 'https://youtu.be/dQw4w9WgXcQ', 'title' => 'A', 'slot' => 'home.top'])->assertCreated()->json('id');
        $b = $this->postJson('/api/admin/videos', ['url' => 'https://vimeo.com/76979871', 'slot' => 'home.top'])->assertCreated()->json('id');
        $this->assertSame([$a, $b], $this->getJson('/api/videos')->json('*.id'));

        $this->putJson("/api/admin/videos/$a", ['slot' => 'home.middle'])->assertOk();
        $this->putJson("/api/admin/videos/$a", ['slot' => 'home.top'])->assertOk();
        $this->assertSame([$b, $a], $this->getJson('/api/videos')->json('*.id'));

        $this->putJson("/api/admin/videos/$a", ['slot' => null])->assertOk();
        $this->putJson("/api/admin/videos/$b", ['active' => false])->assertOk();
        $this->getJson('/api/videos')->assertExactJson([]);
    }

    public function test_rejects_bad_slots_links_and_files(): void
    {
        Storage::fake('public');
        $this->as('admin');
        $this->postJson('/api/admin/videos', ['url' => 'https://youtu.be/dQw4w9WgXcQ', 'slot' => 'article.end'])->assertJsonValidationErrors('slot');
        $this->postJson('/api/admin/videos', ['url' => 'https://example.com/v'])->assertJsonValidationErrors('url');
        $this->postJson('/api/admin/videos', [])->assertJsonValidationErrors(['url', 'upload']);
        foreach (['editor/x.mp4', '../.env', 'videos/'.str_repeat('a', 40).'.mp4'] as $path) {
            $this->postJson('/api/admin/videos', ['upload' => $path])->assertJsonValidationErrors('upload');
        }
        $this->assertSame(0, Video::count());
    }

    /** Sube $bytes en trozos de $size y devuelve la última respuesta. */
    private function upload(string $bytes, string $for, int $size = 1000)
    {
        $id = (string) Str::uuid();
        foreach (str_split($bytes, $size) as $i => $chunk) {
            $res = $this->chunk($id, $for, strlen($bytes), $i * $size, $chunk);
        }

        return $res;
    }

    private function chunk(string $id, string $for, int $total, int $offset, string $bytes)
    {
        return $this->post('/api/admin/uploads/video', [
            'id' => $id, 'for' => $for, 'size' => $total, 'offset' => $offset,
            'chunk' => UploadedFile::fake()->createWithContent('chunk', $bytes),
        ], ['Accept' => 'application/json']);
    }

    private function mp4(int $size = 3500): string
    {
        return str_pad("\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom", $size, 'abcdefg');
    }

    public function test_chunks_are_joined_and_file_is_deleted_with_the_video(): void
    {
        Storage::fake('public');
        Storage::fake('local');
        $this->as('admin');
        $path = $this->upload($this->mp4(), 'home')->assertCreated()->json('path');
        $this->assertSame($this->mp4(), Storage::disk('public')->get($path));
        $this->assertSame([], Storage::disk('local')->files('chunks'));

        $id = $this->postJson('/api/admin/videos', ['upload' => $path])->assertCreated()->json('id');
        $this->postJson('/api/admin/videos', ['upload' => $path])->assertJsonValidationErrors('upload');
        $this->deleteJson("/api/admin/videos/$id")->assertNoContent();
        Storage::disk('public')->assertMissing($path);
    }

    public function test_repeated_chunks_are_harmless_and_gaps_are_rejected(): void
    {
        Storage::fake('public');
        Storage::fake('local');
        $this->as('admin');
        $id = (string) Str::uuid();
        [$a, $b] = str_split($this->mp4(2000), 1000);
        $this->chunk($id, 'home', 2000, 1000, $b)->assertJsonValidationErrors('file');
        $this->chunk($id, 'home', 2000, 0, $a)->assertOk()->assertJson(['received' => 1000]);
        $this->chunk($id, 'home', 2000, 0, $a)->assertOk()->assertJson(['received' => 1000]);
        $path = $this->chunk($id, 'home', 2000, 1000, $b)->assertCreated()->json('path');
        $this->assertSame($a.$b, Storage::disk('public')->get($path));
        $this->chunk((string) Str::uuid(), 'home', 201 * 1024 * 1024, 0, 'x')->assertJsonValidationErrors('size');
    }

    public function test_only_admins_manage_videos(): void
    {
        $this->getJson('/api/admin/videos')->assertUnauthorized();
        $this->as('editor')->postJson('/api/admin/videos', ['url' => 'https://youtu.be/dQw4w9WgXcQ'])->assertForbidden();
    }

    public function test_article_html_keeps_only_safe_videos(): void
    {
        $yt = '<div data-video="https://www.youtube.com/watch?v=dQw4w9WgXcQ" data-vertical="1"></div>';
        $this->assertSame($yt, html_entity_decode(ArticleHtml::clean($yt)));
        foreach (['https://vimeo.com/76979871/abcdef12', '/storage/editor/Ab12.mp4'] as $src) {
            $this->assertSame("<div data-video=\"$src\"></div>", ArticleHtml::clean("<div data-video=\"$src\" onclick=\"x()\"></div>"));
        }
        foreach (['https://evil.test/v.mp4', 'javascript:alert(1)', '/storage/editor/../x.mp4', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&x="'] as $src) {
            $this->assertNull(ArticleHtml::clean('<div data-video="'.e($src).'" data-vertical="1"></div>'));
        }
    }

    public function test_editors_upload_videos_for_articles(): void
    {
        Storage::fake('public');
        $this->postJson('/api/admin/uploads/video')->assertUnauthorized();
        $this->as('editor');
        Storage::fake('local');
        $url = $this->upload($this->mp4(), 'article')->assertCreated()->json('url');
        $this->assertSame("<div data-video=\"$url\"></div>", ArticleHtml::clean("<div data-video=\"$url\"></div>"));
        $this->upload('<?php echo 1;', 'article')->assertJsonValidationErrors('file');
        $this->assertCount(1, Storage::disk('public')->allFiles());
    }
}
