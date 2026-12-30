<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\NewsletterSubscriber;

/**
 * Suscriptores de la newsletter (solo administradores).
 */
class NewsletterController extends Controller
{
    public function index()
    {
        return NewsletterSubscriber::latest()->latest('id')->get(['id', 'name', 'email', 'created_at']);
    }

    public function destroy(NewsletterSubscriber $subscriber)
    {
        $subscriber->delete();

        return response()->noContent();
    }
}
