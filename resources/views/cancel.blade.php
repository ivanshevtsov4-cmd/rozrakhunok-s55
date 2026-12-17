<form method="post" action="{{route('cancel',$entry)}}" data-confirm="Скасувати заявку й звільнити місце?">@csrf @method('DELETE')<button class="link danger">Скасувати заявку</button></form>
