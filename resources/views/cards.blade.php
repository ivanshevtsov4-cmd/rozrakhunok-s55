<div class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
@forelse($items as $item)
<a class="box period" href="{{route('details',$item)}}">
@if($item->image_path)<img class="w-full rounded-lg mb-4 h-32 object-cover" alt="{{$item->title}}" src="{{route('cover',$item)}}">@endif
<div class="row"><span class="badge {{$item->category->slug}}">{{$item->category->name}}</span><span class="text-slate-500 text-sm">{{$item->starts_at->translatedFormat('D, d.m')}}</span></div>
<h3 class="mt-5 mb-2">{{$item->title}}</h3><p class="text-sm text-slate-600 mb-4">{{Str::limit($item->description,85)}}</p>
<div class="mt-auto text-sm">Вихід <b>{{$item->starts_at->format('H:i')}}</b> &nbsp; → &nbsp; Повернення <b>{{$item->ends_at->format('H:i')}}</b> {{$item->starts_at->isSameDay($item->ends_at)?'':$item->ends_at->format('d.m')}}</div>
<div class="row mt-4 pt-4 border-t border-slate-200 text-sm"><span>{{$item->free?'Вільно '.$item->free.' із '.$item->capacity:'Усі місця зайнято'}}</span><span class="link">Деталі →</span></div>
</a>@empty <p class="box col-span-full">Немає відповідних періодів. <a href="/items" class="link">Скинути фільтри</a></p>@endforelse
</div>
