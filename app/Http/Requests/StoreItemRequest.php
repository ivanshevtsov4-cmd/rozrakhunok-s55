<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'admin';
    }

    public function rules(): array
    {
        return [
            'title' => 'required|string|min:5|max:150', 'description' => 'required|string|min:20|max:5000',
            'category_id' => 'required|integer|exists:categories,id', 'capacity' => 'required|integer|between:1,10000',
            'starts_at' => 'required|date|after:now', 'ends_at' => 'required|date|after:starts_at',
            'status' => 'required|in:draft,published,archived', 'image' => 'nullable|file|image|mimes:jpg,jpeg,png,webp|max:2048'];
    }

    public function messages(): array
    {
        return [
            'title.*' => 'Назва повинна містити від 5 до 150 символів.', 'description.*' => 'Введіть опис від 20 до 5000 символів.',
            'category_id.*' => 'Оберіть категорію зі списку.', 'capacity.*' => 'Вкажіть ціле число від 1 до 10 000.',
            'starts_at.*' => 'Вкажіть майбутню дату й час початку.', 'ends_at.*' => 'Завершення повинно бути пізніше за початок.',
            'image.*' => 'Виберіть JPEG, PNG або WebP розміром до 2 МБ.', 'status.*' => 'Оберіть доступний стан публікації.'];
    }
}
