@extends('layout')
@section('title','Статистика')
@section('content')
<h1>Статистика</h1><div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-7">
@foreach($numbers as $label=>$n)<div class="box"><p class="text-slate-600 text-sm">{{$label}}</p><strong class="block mt-2 text-4xl text-teal-800">{{$n}}</strong></div>@endforeach
</div><section class="box scroll"><h2>П’ять періодів із найбільшою кількістю заявок</h2>
<table class="mt-5"><thead><tr><th>Період</th><th>Активні</th><th>Вільні місця</th><th>Заповненість</th></tr></thead><tbody>
@foreach($top as $item)<tr><td><a class="link" href="{{route('admin.requests',$item)}}">{{$item->title}}</a></td><td>{{$item->active_count}}</td><td>{{$item->free}}</td><td><progress max="{{$item->capacity}}" value="{{$item->active_count}}"></progress> {{round(100*$item->active_count/$item->capacity)}}%</td></tr>@endforeach
</tbody></table></section>
@endsection
