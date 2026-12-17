@extends('layout')
@section('title','Особистий кабінет')
@section('content')
<h1>Мої заявки</h1><p>{{auth()->user()->name}} · {{auth()->user()->email}}</p>
<div class="box scroll mt-6"><table><thead><tr><th>Період</th><th>Подано</th><th>Стан</th><th>Дія</th></tr></thead><tbody>
@forelse($rows as $entry)<tr><td>@if($entry->item->status==='published')<a class="link" href="{{route('details',$entry->item)}}">{{$entry->item->title}}</a>@else {{$entry->item->title}} (закрито) @endif</td><td>{{$entry->created_at->format('d.m.Y H:i')}}</td><td>{{$entry->status==='active'?'Активна':'Скасована'}}</td><td>@if($entry->status==='active') @include('cancel') @endif</td></tr>
@empty<tr><td colspan="4">У вас ще немає заявок. <a class="link" href="/items">Обрати період</a></td></tr>@endforelse
</tbody></table></div>
@endsection
