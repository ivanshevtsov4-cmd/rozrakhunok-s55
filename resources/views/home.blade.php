@extends('layout')
@section('title','Головна')
@section('content')
<section class="hero"><div><p class="eyebrow">Курс С5 &nbsp; / &nbsp; Заявки</p><h1>Твій графік.<br><span>Твої звільнення.</span></h1><p class="max-w-lg text-lg mb-7">Оберіть період, перевірте час повернення та подайте заявку. Її стан можна переглянути в особистому кабінеті.</p><a class="btn" href="/items">Переглянути каталог &nbsp; →</a></div>
<img class="devices" src="/orbit.svg" alt=""></section>
<div class="row mt-10 mb-5"><h2>Найближчі періоди</h2><a class="link" href="/items">Усі періоди →</a></div>
@include('cards')
@endsection
