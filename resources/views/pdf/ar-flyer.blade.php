<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>BIMNova AR - Folleto</title>

    <style>
@page {
    size: letter portrait;
    margin: 0;
}

* {
    box-sizing: border-box;
}

html,
body {
    margin: 0;
    padding: 0;
    width: 21.59cm;
    font-family: DejaVu Sans, sans-serif;
    background: #05070c;
    color: #e6e6e6;
}

.page {
    width: 21.59cm;
    padding: 0.4cm 0.65cm;
    background: #05070c;
    text-align: center;
}

        .header {
            width: 100%;
            padding: 0.25cm 0 0.35cm;
            border-bottom: 1px solid #252b38;
        }

        .brand {
            font-size: 25pt;
            font-weight: bold;
            letter-spacing: 2px;
            color: #ffffff;
        }

        .brand span {
            color: #7c83ff;
        }

        .subtitle {
            margin-top: 5px;
            font-size: 8pt;
            letter-spacing: 3px;
            color: #9299aa;
        }

        .description {
            margin: 0.35cm 0 0.25cm;
            font-size: 9pt;
            color: #c3c8d4;
        }

        .reference-title {
            font-size: 9pt;
            font-weight: bold;
            letter-spacing: 2px;
            color: #aab0ff;
            margin-bottom: 0.2cm;
        }

        /*
         * CUADRO DE REFERENCIA
         * Dimensión física total: 15 x 15 cm.
         */
        .reference-wrapper {
            width: 15cm;
            height: 15cm;
            margin: 0 auto;
            padding: 0;
        }

        .reference-square {
            width: 15cm;
            height: 15cm;
            border: 2px solid #e6e6e6;
            border-collapse: collapse;
            table-layout: fixed;
        }

        .reference-square td {
            padding: 0;
            text-align: center;
            vertical-align: middle;
            border: 0;
        }

        .reference-inner {
            width: 100%;
            height: 100%;
            border: 1px solid #626b82;
            background: #0f1117;
        }

        .reference-content {
            color: #e6e6e6;
            font-size: 10pt;
            letter-spacing: 2px;
            font-weight: bold;
        }

        .reference-logo {
            font-size: 24pt;
            font-weight: bold;
            color: #ffffff;
            letter-spacing: 2px;
        }

        .reference-logo span {
            color: #7c83ff;
        }

        .reference-line {
            width: 4cm;
            border-top: 2px solid #7c83ff;
            margin: 0.35cm auto;
        }

        .reference-note {
            font-size: 7pt;
            color: #9299aa;
            letter-spacing: 2px;
        }

        .instructions {
            margin-top: 0.2cm;
            padding: 0.2cm 0.3cm;
            border: 1px solid #252b38;
            background: #0f1117;
            text-align: left;
        }

        .instructions-title {
            font-size: 9pt;
            font-weight: bold;
            color: #ffffff;
            margin-bottom: 0.15cm;
            letter-spacing: 1px;
        }

        .steps {
            width: 100%;
            border-collapse: collapse;
        }

        .steps td {
            padding: 2px;
            font-size: 7pt;
            color: #c3c8d4;
            vertical-align: top;
        }

        .step-number {
            width: 0.55cm;
            color: #8b91ff !important;
            font-weight: bold;
        }

        .qr-section {
            margin-top: 0.35cm;
            text-align: center;
        }

        .qr-title {
            font-size: 9pt;
            font-weight: bold;
            letter-spacing: 1.5px;
            color: #ffffff;
            margin-bottom: 0.12cm;
        }

        .qr-image {
            width: 3.1cm;
            height: 3.1cm;
            padding: 0.12cm;
            background: #ffffff;
            border: 1px solid #dce0e8;
        }

        .qr-description {
            margin-top: 0.08cm;
            font-size: 7pt;
            color: #9299aa;
        }

        .footer {
            margin-top: 0.15cm;
            padding-top: 0.1cm;
            border-top: 1px solid #252b38;
            font-size: 7pt;
            letter-spacing: 1px;
            color: #747d90;
        }

        .accent {
            color: #8b91ff;
        }
    </style>
</head>

<body>
    <div class="page">

        <!-- ENCABEZADO -->
        <div class="header">
            <div class="brand">
                BIM<span>Nova</span> AR
            </div>

            <div class="subtitle">
                REALIDAD AUMENTADA · VISUALIZACIÓN BIM
            </div>
        </div>

        <div class="description">
            Visualiza tus modelos BIM directamente en el entorno real.
        </div>

        <!-- CUADRO DE REFERENCIA -->
        <div class="reference-title">
            CUADRO DE REFERENCIA · 15 × 15 CM
        </div>

        <div class="reference-wrapper">
            <table class="reference-square">
                <tr>
                    <td>

                        <table class="reference-inner">
                            <tr>
                                <td>
                                    <div class="reference-content">
                                        <div class="reference-logo">
                                            BIM<span>Nova</span>
                                        </div>

                                        <div class="reference-line"></div>

                                        <div>REALIDAD AUMENTADA</div>

                                        <div style="margin-top: 0.25cm;">
                                            <span class="reference-note">
                                                ÁREA DE ALINEACIÓN
                                            </span>
                                        </div>

                                        <!-- QR INTEGRADO EN EL CUADRO -->
                                        @if (!empty($qr))
                                            <div style="margin-top: 0.35cm;">
                                                <img src="{{ $qr }}" alt="Código QR del proyecto"
                                                    style="
                                width: 2.5cm;
                                height: 2.5cm;
                                padding: 0.08cm;
                                background: #ffffff;
                            ">
                                            </div>

                                            <div
                                                style="
                        margin-top: 0.08cm;
                        font-size: 6pt;
                        color: #9299aa;
                        letter-spacing: 1px;
                    ">
                                                ESCANEA PARA ABRIR
                                            </div>
                                        @endif
                                    </div>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>
        </div>

        <!-- INSTRUCCIONES -->
        <div class="instructions">
            <div class="instructions-title">
                ¿CÓMO COLOCAR EL MODELO?
            </div>

            <table class="steps">
                <tr>
                    <td class="step-number">01.</td>
                    <td>Coloca este folleto sobre una superficie plana.</td>
                </tr>
                <tr>
                    <td class="step-number">02.</td>
                    <td>Aléjate aproximadamente 50 centímetros del folleto.</td>
                </tr>
                <tr>
                    <td class="step-number">03.</td>
                    <td>Abre el visor AR y alinea el cuadro de la pantalla con el cuadro impreso, manteniéndolo visible
                        en cámara.</td>
                </tr>
                <tr>
                    <td class="step-number">04.</td>
                    <td>Pulsa <strong class="accent">«Anclar modelo»</strong>.</td>
                </tr>
                <tr>
                    <td class="step-number">05.</td>
                    <td>Una vez anclado, puedes alejarte y explorar el modelo en realidad aumentada.</td>
                </tr>
            </table>
        </div>


        <!-- PIE -->
        <div class="footer">
            BIMNova AR
            <span class="accent">·</span>
            EXPLORA · VISUALIZA · CONSTRUYE
        </div>

    </div>
</body>
</html>
