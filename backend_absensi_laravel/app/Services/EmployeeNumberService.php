<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;

class EmployeeNumberService
{
    /**
     * Generate nomor karyawan otomatis dengan lock untuk mencegah nomor ganda.
     * Format: KodeDivisi(2) + TahunMasuk(4) + NomorUrut(3) -> Contoh: 102026001
     */
    public function generate(string $divisionCode, int|string $joinYear): string
    {
        $prefix = sprintf('%s%04d', str_pad($divisionCode, 2, '0', STR_PAD_LEFT), (int) $joinYear);

        // Cari nomor terbesar dengan prefix tersebut dan kunci baris (lockForUpdate)
        $latestUser = User::where('employee_id', 'like', $prefix . '%')
            ->lockForUpdate()
            ->orderBy('employee_id', 'desc')
            ->first();

        if ($latestUser) {
            $lastSequence = (int) substr($latestUser->employee_id, -3);
            $nextSequence = $lastSequence + 1;
        } else {
            $nextSequence = 1;
        }

        return sprintf('%s%03d', $prefix, $nextSequence);
    }

    /**
     * Generate password awal acak yang memenuhi aturan PRD:
     * - Minimal 8 karakter
     * - Minimal 1 huruf kapital
     * - Minimal 1 angka
     */
    public function generateInitialPassword(): string
    {
        $uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        $numbers = '23456789';
        $lowercase = 'abcdefghjkmnpqrstuvwxyz';

        // Pastikan ada minimal 1 huruf kapital dan 1 angka
        $requiredChars = $uppercase[random_int(0, strlen($uppercase) - 1)]
                       . $numbers[random_int(0, strlen($numbers) - 1)];

        // Tambahkan karakter acak hingga total 10 karakter
        $remainingChars = Str::random(8);

        return str_shuffle($requiredChars . $remainingChars);
    }
}
