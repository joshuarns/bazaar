<?php

namespace Tests\Feature;

use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NewsletterTest extends TestCase
{
    use RefreshDatabase;

    public function test_visitor_subscribes_once(): void
    {
        $this->postJson('/api/newsletter', ['name' => 'Ana', 'email' => 'Ana@Example.com'])->assertCreated();
        $this->postJson('/api/newsletter', ['name' => 'Otra', 'email' => 'ana@example.com'])->assertCreated();

        $this->assertSame([['Ana', 'ana@example.com']], NewsletterSubscriber::all()->map(fn ($s) => [$s->name, $s->email])->all());
    }

    public function test_rejects_bad_data_and_ignores_bots(): void
    {
        $this->postJson('/api/newsletter', ['name' => '', 'email' => 'no-es-correo'])->assertUnprocessable()->assertJsonValidationErrors(['name', 'email']);
        $this->postJson('/api/newsletter', ['name' => 'Bot', 'email' => 'bot@example.com', 'website' => 'http://spam.test'])->assertCreated();

        $this->assertSame(0, NewsletterSubscriber::count());
    }

    public function test_only_admins_see_and_delete_subscribers(): void
    {
        $subscriber = NewsletterSubscriber::create(['name' => 'Ana', 'email' => 'ana@example.com']);
        $this->getJson('/api/admin/newsletter')->assertUnauthorized();

        $user = User::factory()->create();
        $user->forceFill(['role' => 'editor'])->save();
        $this->actingAs($user)->getJson('/api/admin/newsletter')->assertForbidden();
        $this->deleteJson("/api/admin/newsletter/{$subscriber->id}")->assertForbidden();

        $user->forceFill(['role' => 'admin'])->save();
        $this->getJson('/api/admin/newsletter')->assertOk()->assertJsonPath('0.email', 'ana@example.com');
        $this->deleteJson("/api/admin/newsletter/{$subscriber->id}")->assertNoContent();
        $this->assertSame(0, NewsletterSubscriber::count());
    }
}
