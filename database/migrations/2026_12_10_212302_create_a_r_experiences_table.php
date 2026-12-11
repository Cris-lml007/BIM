<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ar_experiences', function (Blueprint $table) {
            $table->id();

            $table->foreignId('project_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->foreignId('tracking_image_id')
                ->constrained('ar_tracking_images')
                ->cascadeOnDelete();

            // Model3D: no agregamos FK porque conservamos
            // la estructura actual de esa entidad.
            $table->unsignedBigInteger('model_id')->index();

            $table->string('name', 150);

            $table->decimal('plane_width', 10, 5);
            $table->decimal('plane_height', 10, 5);

            $table->decimal('position_x', 12, 5)->default(0);
            $table->decimal('position_y', 12, 5)->default(0);
            $table->decimal('position_z', 12, 5)->default(0);

            $table->decimal('rotation_x', 12, 5)->default(0);
            $table->decimal('rotation_y', 12, 5)->default(0);
            $table->decimal('rotation_z', 12, 5)->default(0);

            $table->decimal('scale', 12, 5)->default(1);

            $table->string('visibility', 20)->default('private');
            $table->string('status', 20)->default('draft');

            $table->string('mind_file');

            $table->timestamps();

            $table->index(['project_id', 'visibility', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ar_experiences');
    }
};
