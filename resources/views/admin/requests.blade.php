@extends('layout')
@section('title','Заявки на період')
@section('content')
<h1>{{$item->title}}</h1><p>Заявки на період від {{$item->starts_at->format('d.m.Y H:i')}}</p>
<div class="box scroll mt-6"><table><thead><tr><th>Користувач</th><th>Подано</th><th>Стан</th></tr></thead><tbody>
@forelse($rows as $row)<tr><td>{{$row->user->name}}</td><td>{{$row->created_at->format('d.m.Y H:i')}}</td><td>{{$row->status==='active'?'Активна':'Скасована'}}</td></tr>@empty<tr><td colspan="3">Заявок ще немає</td></tr>@endforelse
</tbody></table>{{$rows->links()}}</div>
@endsection
