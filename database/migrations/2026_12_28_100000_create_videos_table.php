<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Videos colocados en la portada. Sin hueco (slot nulo) no se muestran. */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('videos', function (Blueprint $table) {
            $table->id();
            $table->string('title')->nullable();
            $table->string('description', 500)->nullable();
            $table->string('provider', 20);   // youtube, vimeo o file
            $table->string('source');         // id del video, o ruta del archivo subido
            $table->string('cover')->nullable();
            $table->boolean('vertical')->default(false);
            $table->string('slot', 60)->nullable()->index();
            $table->boolean('active')->default(true);
            $table->integer('order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('videos');
    }
};
