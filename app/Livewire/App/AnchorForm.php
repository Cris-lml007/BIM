<?php

namespace App\Livewire\App;

use App\Models\Anchor;
use App\Models\Project;
use Barryvdh\DomPDF\Facade\Pdf;
use Livewire\Attributes\On;
use Livewire\Component;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class AnchorForm extends Component
{

    public $name;
    public $create_at;
    public $by;
    public $status;
    public $model;
    public $qr;
    public $model_id = '#';
    public $project_id = '#';
    public $hash_anchor = '#';

    #[On('getAnchor')]
    public function getAnchor($id){
        $a = Anchor::find($id);
        $this->name = $a->title;
        $this->by = $a->user->name;
        $this->model = $a->model->name;
        $this->model_id = $a->model_id;
        $this->create_at = $a->create_at;
        $this->qr =  "data:image/svg+xml;base64,".base64_encode(QrCode::generate(route('app.project.ar.hash',[
            'project' => $a->model->project_id,
            'hash' => $a->hash
        ])));
        $this->project_id = $a->model->project_id;
        $this->hash_anchor = $a->hash;
    }

public function getFlyer()
{
    $pdf = Pdf::setOptions([
        'isHtml5ParserEnabled' => true,
        'isRemoteEnabled' => true,
    ])->loadView('pdf.ar-flyer', [
        'qr' => $this->qr,
    ]);

    $pdf->setPaper('letter', 'portrait');

    return response()->streamDownload(
        function () use ($pdf) {
            echo $pdf->output();
        },
        'bimnova-ar.pdf',
        [
            'Content-Type' => 'application/pdf',
        ]
    );
}



    public function render()
    {
        return view('livewire.app.anchor-form');
    }
}
