<?php

namespace App\Http\Controllers;

use App\Models\Item;

class HomeController extends Controller
{
    public function __invoke()
    {
        return view('home', ['items' => Item::listed()->cards()->where('starts_at', '>', now())->limit(3)->get()]);
    }
}
