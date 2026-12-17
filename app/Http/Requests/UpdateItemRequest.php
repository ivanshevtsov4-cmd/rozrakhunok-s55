<?php

namespace App\Http\Requests;

class UpdateItemRequest extends StoreItemRequest
{
    public function rules(): array
    {
        $r = parent::rules();
        if ($this->route('item')->starts_at->format('Y-m-d\TH:i') === $this->input('starts_at')) {
            $r['starts_at'] = 'required|date';
        }

        return $r;
    }
}
