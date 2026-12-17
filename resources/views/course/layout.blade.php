<!doctype html>
<html lang="uk">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="referrer" content="no-referrer">
    <title>Розрахунок+</title>
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' rx='12' fill='%23048574'/%3E%3Cpath d='M9 17l15-8 15 8-15 8zM9 24l15 8 15-8M9 31l15 8 15-8' fill='none' stroke='white' stroke-width='3' stroke-linejoin='round'/%3E%3C/svg%3E">
    @foreach(['style.css','look.css'] as $sheet)
        <link rel="stylesheet" href="{{ asset($sheet) }}?v={{ filemtime(public_path($sheet)) }}">
    @endforeach
</head>
<body>
    <aside id="side" class="sidebar"></aside>
    <div class="shell">
        <header id="top" class="upper"></header>
        <main id="main"><p role="status">Завантаження відомості…</p></main>
    </div>
    <dialog id="modal"></dialog>
    <div role="status" hidden id="toast"></div>
    <input type="file" id="file" accept=".xlsx,.json" hidden>
    <input id="leavePhoto" type="file" hidden accept="image/png,image/jpeg,image/webp,.txt">
    @yield('templates')
    @foreach(['assets','model','import','app','actions','ocr/tesseract.min','team','table','leaves','quick','start'] as $script)
        <script src="{{ asset($script.'.js') }}?v={{ filemtime(public_path($script.'.js')) }}"></script>
    @endforeach
</body>
</html>
