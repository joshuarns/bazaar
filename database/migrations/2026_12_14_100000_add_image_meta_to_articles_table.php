<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Metadatos de la imagen destacada: texto alternativo, pie de foto, crédito y
 * punto de enfoque (en % del ancho y alto) para encuadrarla en cada formato.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->string('image_alt')->nullable()->after('image');
            $table->string('image_caption', 500)->nullable()->after('image_alt');
            $table->string('image_credit')->nullable()->after('image_caption');
            $table->unsignedTinyInteger('image_focus_x')->nullable()->after('image_credit');
            $table->unsignedTinyInteger('image_focus_y')->nullable()->after('image_focus_x');
        });
    }

    public function down(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->dropColumn(['image_alt', 'image_caption', 'image_credit', 'image_focus_x', 'image_focus_y']);
        });
    }
};
