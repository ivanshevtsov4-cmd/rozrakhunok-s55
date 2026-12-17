@extends('layout')
@section('title',$item->title)
@section('content')
<a class="link" href="/items">← Каталог</a>
<article class="box mt-6 max-w-3xl">
<span class="badge mb-4">{{$item->category->name}}</span><h1>{{$item->title}}</h1>
@if($item->image_path)<img class="rounded-xl w-full max-h-72 object-contain mb-5" alt="{{$item->title}}" src="{{route('cover',$item)}}">@endif
<p class="whitespace-pre-line">{{$item->description}}</p>
<dl class="grid sm:grid-cols-2 gap-5 my-7">
@foreach(['Вихід'=>$item->starts_at->format('d.m.Y H:i'),'Повернення'=>$item->ends_at->format('d.m.Y H:i'),'Усього місць'=>$item->capacity,'Активних заявок'=>$item->active_count,'Залишилося місць'=>$item->free] as $k=>$v)<div><dt class="text-slate-500">{{$k}}</dt><dd class="text-xl font-bold">{{$v}}</dd></div>@endforeach
</dl>
@if($mine) @include('cancel',['entry'=>$mine])
@elseif(!$item->starts_at->isFuture() || $item->status!=='published') Приймання заявок закрито.
@elseif(!$item->free) Усі місця зайнято.
@else @auth <form method="post" action="{{route('apply',$item)}}">@csrf<button class="btn">Подати заявку</button></form>
@else <a href="/login" class="btn">Увійти для подання заявки</a> @endauth @endif
</article>
@endsection
