<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Video;
use App\Support\ArticleHtml;
use App\Support\VideoUrl;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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
        $this->postJson('/api/admin/videos', [])->assertJsonValidationErrors(['url', 'file']);
        $this->post('/api/admin/videos', ['file' => UploadedFile::fake()->create('x.php', 1, 'text/x-php')], ['Accept' => 'application/json'])->assertJsonValidationErrors('file');
        $this->assertSame(0, Video::count());
    }

    public function test_uploaded_file_is_deleted_with_the_video(): void
    {
        Storage::fake('public');
        $this->as('admin');
        $id = $this->post('/api/admin/videos', ['file' => UploadedFile::fake()->create('v.mp4', 50, 'video/mp4')], ['Accept' => 'application/json'])->assertCreated()->json('id');
        $path = Video::find($id)->source;
        Storage::disk('public')->assertExists($path);
        $this->deleteJson("/api/admin/videos/$id")->assertNoContent();
        Storage::disk('public')->assertMissing($path);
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
        $url = $this->post('/api/admin/uploads/video', ['file' => UploadedFile::fake()->create('v.mp4', 50, 'video/mp4')], ['Accept' => 'application/json'])->assertCreated()->json('url');
        $this->assertSame("<div data-video=\"$url\"></div>", ArticleHtml::clean("<div data-video=\"$url\"></div>"));
        $this->post('/api/admin/uploads/video', ['file' => UploadedFile::fake()->create('x.svg', 1, 'image/svg+xml')], ['Accept' => 'application/json'])->assertJsonValidationErrors('file');
    }
}
