@extends('course.layout')

@section('templates')
    @foreach(['login','sidebar','topbar','heading','overview','ledger','shifts','shelters','planView','classes','leaves','quick'] as $screen)
        <script type="text/x-template" id="course-{{ $screen }}">
            @include('course.'.$screen)
        </script>
    @endforeach
@endsection
