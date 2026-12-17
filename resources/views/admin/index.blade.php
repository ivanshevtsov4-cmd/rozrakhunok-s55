@extends('layout')
@section('title','Періоди')
@section('content')
<div class="row"><h1>Періоди звільнення</h1><a class="btn" href="/admin/items/create">Додати період</a></div>
<div class="box scroll mt-5"><table><thead><tr><th>Період</th><th>Публікація</th><th>Заявки</th><th>Дії</th></tr></thead><tbody>
@foreach($items as $item)
<tr><td><a class="link" href="{{route('details',$item)}}">{{$item->title}}</a><br>{{$item->starts_at->format('d.m.Y H:i')}}</td><td>{{App\Models\Item::LABELS[$item->status]}}</td>
<td><a class="link" href="{{route('admin.requests',$item)}}">{{$item->active_count}} із {{$item->capacity}} →</a></td>
<td><div class="flex flex-wrap gap-4"><a class="link" href="{{route('admin.items.edit',$item)}}">Редагувати</a>
@if(!$item->applications_count)<form method="post" action="{{route('admin.items.destroy',$item)}}" data-confirm="Видалити цей період без можливості відновлення?">@csrf @method('DELETE') <button class="link danger">Видалити</button></form>@else<small>Є історія заявок</small>@endif</div></td></tr>
@endforeach</tbody></table>{{$items->links()}}</div>
@endsection
