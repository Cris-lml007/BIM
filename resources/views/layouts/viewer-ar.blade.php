<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">

    <meta name="theme-color" content="#1b1d22">

    <title>{{ config('app.name', 'BIMNova') }} - Realidad Aumentada</title>

    @vite(['resources/sass/app.scss', 'resources/js/app.js'])

    <style>
        html,
        body {
            width: 100%;
            height: 100%;
            margin: 0;
            padding: 0;
            overflow: hidden;
            background: #1b1d22;
        }

        body {
            font-family: Arial, sans-serif;
        }
    </style>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
    @livewireStyles
</head>

<body>

    {{ $slot }}

    @livewireScripts

</body>
</html>
