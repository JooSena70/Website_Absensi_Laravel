<?php

namespace App\Services;

use App\Models\OfficeLocation;

class GeoService
{
    /**
     * Hitung jarak antara dua koordinat menggunakan formula Haversine (dalam satuan meter).
     * Jari-jari bumi = 6.371.000 meter (PRD 9.2).
     */
    public function calculateDistance(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371000; // meter

        $lat1Rad = deg2rad($lat1);
        $lon1Rad = deg2rad($lon1);
        $lat2Rad = deg2rad($lat2);
        $lon2Rad = deg2rad($lon2);

        $deltaLat = $lat2Rad - $lat1Rad;
        $deltaLon = $lon2Rad - $lon1Rad;

        $a = sin($deltaLat / 2) * sin($deltaLat / 2) +
             cos($lat1Rad) * cos($lat2Rad) *
             sin($deltaLon / 2) * sin($deltaLon / 2);

        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return round($earthRadius * $c, 2);
    }

    /**
     * Cari lokasi kantor aktif yang cocok.
     * Jika pengguna berada di dalam radius salah satu kantor aktif, pilih kantor tersebut.
     * Jika di luar radius semua kantor, kembalikan kantor terdekat beserta jaraknya.
     */
    public function findOffice(float $latitude, float $longitude): ?array
    {
        $locations = OfficeLocation::where('is_active', true)->get();

        if ($locations->isEmpty()) {
            return null;
        }

        $withinRadius = [];
        $closest = null;
        $minDist = PHP_FLOAT_MAX;

        foreach ($locations as $loc) {
            $dist = $this->calculateDistance($latitude, $longitude, $loc->latitude, $loc->longitude);

            if ($dist < $minDist) {
                $minDist = $dist;
                $closest = [
                    'office' => $loc,
                    'distance' => $dist,
                    'is_within_radius' => false,
                ];
            }

            if ($dist <= $loc->radius_m) {
                $withinRadius[] = [
                    'office' => $loc,
                    'distance' => $dist,
                    'is_within_radius' => true,
                ];
            }
        }

        // Jika berada di dalam radius satu atau lebih kantor, pilih yang jaraknya paling dekat
        if (!empty($withinRadius)) {
            usort($withinRadius, fn($a, $b) => $a['distance'] <=> $b['distance']);
            return $withinRadius[0];
        }

        return $closest;
    }
}
