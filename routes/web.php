<?php

use App\Http\Controllers\AdministrationController;
use App\Http\Controllers\ARTrackingImageController;
use App\Http\Controllers\AttachmentController;
use App\Http\Controllers\DocumentsController;
use App\Http\Controllers\IncidentController;
use App\Http\Controllers\MembersController;
use App\Http\Controllers\InvitationController;
use App\Http\Controllers\OfflineProjectController;
use App\Livewire\App\TrackingImages\Create as TrackingImageCreate;
use App\Livewire\App\ARExperiences\Index as ARExperiencesIndex;
use App\Livewire\Admin\Report;
use App\Livewire\Admin\TutorialManager;
use App\Livewire\Admin\UserAudit;
use App\Livewire\Admin\UserAuditDetail;
use App\Livewire\Admin\UsersForm;
use App\Livewire\App\AnchorsView;
use App\Livewire\App\IncidentDetail;
use App\Livewire\App\Model3dView;
use App\Livewire\App\ProjectsView;
use App\Livewire\App\ProjectView;
use App\Livewire\App\TrackingImages\Index;
use App\Models\Tutorial;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ARViewerResourceController;

Route::get('/', function () {
    $tutorials = Tutorial::where('is_active', true)
        ->orderBy('order')
        ->get();

    return view('welcome', compact('tutorials'));
});

Auth::routes();

Route::get('/home', [App\Http\Controllers\HomeController::class, 'index'])->name('home');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [App\Http\Controllers\ProfileController::class, 'show'])->name('profile.show');
});


Route::prefix('/dashboard')->middleware('auth')->group(function () {



    Route::get('/', [App\Http\Controllers\HomeController::class, 'index'])->name('dashboard');

    Route::can('isAdministration')->group(function(){
        Route::controller(AdministrationController::class)->group(function () {
            Route::get('/users', 'users')->name('administration.users');
        });
        Route::get('/users/{id}', UsersForm::class)->name('administration.users.form');
        Route::get('/access', [App\Http\Controllers\AccessController::class, 'show'])->name('administration.access');
        Route::get('/tutorial-manager',TutorialManager::class)->name('administration.tutorials');
        Route::get('/reports', Report::class)->name('admin.reports');

        Route::middleware(['auth', 'can:saas-admin'])
            ->prefix('auditor')
            ->name('admin.audit.')
            ->group(function () {
                Route::get('/', UserAudit::class)->name('index');

                Route::get('/user/{user}', UserAuditDetail::class)
                    ->name('user');

                Route::get('/proyecto/{project}', ProjectView::class)
                    ->name('project');
            });
    });


    Route::controller(AttachmentController::class)->group(function(){
        Route::get('thumbnail/{id}','getThumbnail')->name('app.thumbnail');
        Route::get('attachment/{id}','getAttachment')->name('app.Attachment');
    });

    Route::can('isUser')->get('/projects',ProjectsView::class)->name('app.projects');
    Route::can('isUser')->can('view','project')->prefix('/project/{project}')->group(function(){
        Route::get('/',ProjectView::class)->name('app.project');
        Route::get('/model3d',Model3dView::class)->name('app.project.model3d');
        Route::livewire('/model3d/{model}','3d.viewer')->name('app.project.model3d.id');

        Route::livewire('/anchor/{hash}','3d.view-ar')->name('app.project.ar.hash');

        Route::get('/members', [MembersController::class, 'show'])->name('app.project.members');
        Route::get('/documents', [DocumentsController::class, 'show'])->name('app.project.documents');

        Route::get('/incidents', [IncidentController::class, 'show'])->name('app.project.incidents');
        Route::get('/anchors',AnchorsView::class)->name('app.project.anchors');
        Route::get('/incidents/{id}',IncidentDetail::class)->name('app.project.incidents.id');
        //Route::get('/ar/tracking-images', TrackingImageCreate::class)->name('app.project.ar.tracking-images');
        Route::get('/ar/tracking-images',Index::class)->name('app.project.ar.tracking-images');


        Route::get('/ar/experiences', ARExperiencesIndex::class)->name('app.project.ar.experiences');

        Route::get('/ar/tracking-images/{trackingImage}/file',[ARTrackingImageController::class, 'show'])->name('app.project.ar.tracking-image');

        Route::livewire('/ar/developer','3d.ar-developer')->name('app.project.ar.developer');


        // Dentro del grupo de proyecto:
        Route::livewire(
            '/ar/experience/{experience}',
            '3d.ar-viewer'
        )->name('app.project.ar.viewer');

        Route::get(
            '/ar/experience/{experience}/resource/{resource}',
            [ARViewerResourceController::class, 'privateResource']
        )
            ->whereIn('resource', ['image', 'mind', 'frag'])
            ->name('app.project.ar.viewer.resource');
            });

    Route::get('/documents/{document}/view', [DocumentsController::class, 'view'])
        ->name('documents.view');

    Route::get(
        'offline/projects/{project}',
        [OfflineProjectController::class, 'show']
    )->name('offline.projects.show');

});

Route::get('/invitation/{token}', [InvitationController::class, 'accept'])
    ->name('invitations.accept');


//pages messages
Route::get('/expired', function () {
    return view('errors.custom.expired');
})->name('invitations.expired');

Route::get('/attachments/{id}', function ($id) {

    $file = App\Models\Attachment::findOrFail($id);

    $path = storage_path('app/private/' . $file->path);

    if (!file_exists($path)) {
        abort(404);
    }

    return response()->file($path);

})->name('attachments.show');

Route::livewire('/{hash}', '3d.ar-viewer')
    ->where('hash', '[a-zA-Z0-9]{64}')
    ->name('ar.viewer.public');

Route::get(
    '/ar-resource/{hash}/{resource}',
    [ARViewerResourceController::class, 'publicResource']
)
    ->where('hash', '[a-zA-Z0-9]{64}')
    ->whereIn('resource', ['image', 'mind', 'frag'])
    ->name('ar.viewer.public.resource');
