<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Colocación de banners en el sitio: el hueco donde se muestran (slot) y en qué
 * páginas se repiten (scope: todas, una categoría o un artículo concreto).
 * Los banners antiguos quedan sin colocar (slot nulo) hasta que se coloquen.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('banners', function (Blueprint $table) {
            $table->string('slot', 60)->nullable()->after('position')->index();
            $table->string('scope', 20)->default('all')->after('slot');
            $table->unsignedBigInteger('scope_id')->nullable()->after('scope');
        });
    }

    public function down(): void
    {
        Schema::table('banners', function (Blueprint $table) {
            $table->dropIndex(['slot']);
            $table->dropColumn(['slot', 'scope', 'scope_id']);
        });
    }
};
