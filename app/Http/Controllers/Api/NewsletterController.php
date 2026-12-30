<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NewsletterSubscriber;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Alta en la newsletter desde el sitio público.
 */
class NewsletterController extends Controller
{
    public function __invoke(Request $request)
    {
        $data = $request->validate([
            'name'  => 'required|string|max:120',
            'email' => 'required|string|email|max:255',
        ]);

        // "website" es un campo oculto: solo lo rellenan los robots
        if (! $request->filled('website')) {
            NewsletterSubscriber::createOrFirst(['email' => Str::lower($data['email'])], ['name' => $data['name']]);
        }

        // Misma respuesta si el correo ya estaba: no se revela quién está suscrito
        return response()->json(['ok' => true], 201);
    }
}
