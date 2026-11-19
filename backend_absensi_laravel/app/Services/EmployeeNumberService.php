<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;

class EmployeeNumberService
{
    /**
     * Generate Nomor Induk Karyawan (NIK) 9 digit otomatis dengan lock untuk mencegah nomor ganda.
     * Format PRD 2.0: DD(Kode Divisi 2) + MM(Bulan 2) + YY(Tahun 2) + NNN(Nomor Urut 3) -> Contoh: 010926021
     */
    public function generate(string $divisionCode, int|string $joinYear = null, int|string $joinMonth = null): string
    {
        $dd = str_pad(substr($divisionCode, 0, 2), 2, '0', STR_PAD_LEFT);
        $mm = sprintf('%02d', (int) ($joinMonth ?: now()->format('m')));
        
        $yearStr = (string) ($joinYear ?: now()->format('Y'));
        $yy = sprintf('%02d', (int) (strlen($yearStr) >= 2 ? substr($yearStr, -2) : $yearStr));

        $prefix = $dd . $mm . $yy;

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
