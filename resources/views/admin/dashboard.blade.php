@extends('layout')
@section('title','Керування')
@section('content')
<h1>Адміністративна панель</h1>
<div class="row"><h2>Користувачі</h2><a class="btn" href="/admin/items/create">Додати період</a></div>
<div class="box scroll mt-5"><table><thead><tr><th>Ім’я</th><th>Електронна пошта</th><th>Роль</th><th>Заявки</th></tr></thead><tbody>
@foreach($users as $u)<tr><td>{{$u->name}}</td><td>{{$u->email}}</td><td>{{$u->role==='admin'?'Адміністратор':'Користувач'}}</td><td>{{$u->applications_count}}</td></tr>@endforeach
</tbody></table>{{$users->links()}}</div>
@endsection
