@extends('layout')
@section('title','Каталог')
@section('content')
<h1>Каталог звільнень</h1>
<form action="/items" class="box flex flex-wrap gap-4 items-end mb-7">
<label class="grow">Назва<input type="search" name="q" value="{{request('q')}}" placeholder="Знайти період"></label>
<label>Категорія<select name="category"><option value="">Усі категорії</option>@foreach($categories as $cat)<option value="{{$cat->id}}" @selected(request('category')==$cat->id)>{{$cat->name}}</option>@endforeach</select></label>
<label>Вихід від<input type="date" name="from" value="{{request('from')}}"></label>
<label>Вихід до<input type="date" name="to" value="{{request('to')}}"></label>
<button class="btn">Знайти</button><a class="btn light" href="/items">Скинути</a>
</form>
@include('cards')
@if($items->hasPages())<nav class="flex gap-4 items-center justify-center my-7">@if($items->previousPageUrl())<a class="link" href="{{$items->previousPageUrl()}}">← Назад</a>@endif Сторінка {{$items->currentPage()}} з {{$items->lastPage()}} @if($items->nextPageUrl())<a class="link" href="{{$items->nextPageUrl()}}">Далі →</a>@endif</nav>@endif
@endsection
