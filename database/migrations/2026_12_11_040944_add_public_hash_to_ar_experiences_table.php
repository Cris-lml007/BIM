<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ar_experiences', function (Blueprint $table) {
            $table->string('public_hash', 64)
                ->nullable()
                ->unique();
        });

        // Generar hashes para las experiencias existentes.
        DB::table('ar_experiences')
            ->whereNull('public_hash')
            ->orderBy('id')
            ->chunkById(100, function ($experiences) {
                foreach ($experiences as $experience) {
                    DB::table('ar_experiences')
                        ->where('id', $experience->id)
                        ->update([
                            'public_hash' => Str::random(64),
                        ]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('ar_experiences', function (Blueprint $table) {
            $table->dropUnique(['public_hash']);
            $table->dropColumn('public_hash');
        });
    }
};
