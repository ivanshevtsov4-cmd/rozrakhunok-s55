@extends('layout')
@section('title','Керування періодом')
@section('content')
<h1>{{$item->exists?'Редагування періоду':'Новий період'}}</h1>
<form method="post" class="box stack max-w-3xl" enctype="multipart/form-data" action="{{$item->exists?route('admin.items.update',$item):route('admin.items.store')}}" novalidate>
@csrf
@if($item->exists) @method('PUT') @endif
<label>Назва<input name="title" value="{{old('title',$item->title)}}" placeholder="Вкажіть від 5 до 150 символів"></label>
<label>Опис<textarea rows="3" name="description" placeholder="Умови виходу й повернення">{{old('description',$item->description)}}</textarea></label>
<div class="grid sm:grid-cols-2 gap-5">
<label>Категорія<select name="category_id">@foreach($categories as $cat)<option value="{{$cat->id}}" @selected(old('category_id',$item->category_id)==$cat->id)>{{$cat->name}}</option>@endforeach</select></label>
<label>Кількість місць<input name="capacity" type="number" min="1" max="10000" value="{{old('capacity',$item->capacity)}}"></label>
<label>Вихід<input type="datetime-local" name="starts_at" value="{{old('starts_at',$item->starts_at?->format('Y-m-d\TH:i'))}}"></label>
<label>Повернення<input type="datetime-local" name="ends_at" value="{{old('ends_at',$item->ends_at?->format('Y-m-d\TH:i'))}}"></label>
<label>Стан публікації<select name="status">@foreach(App\Models\Item::LABELS as $id=>$name)<option value="{{$id}}" @selected(old('status',$item->status)===$id)>{{$name}}</option>@endforeach</select></label>
<label>Обкладинка до 2 МБ<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
@if($item->image_path)<img width="180" src="{{route('cover',$item)}}" alt="Поточна обкладинка">@endif
<div class="row"><a class="link" href="/admin/items">Скасувати</a><button class="btn">Зберегти</button></div>
</form>
@endsection
