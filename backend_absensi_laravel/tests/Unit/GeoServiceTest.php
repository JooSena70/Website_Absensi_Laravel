<?php

namespace Tests\Unit;

use App\Models\OfficeLocation;
use App\Services\GeoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GeoServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_haversine_distance_calculation(): void
    {
        $geoService = new GeoService();

        // Titik 1: Kantor Pusat (-6.2000000, 106.8166667)
        // Titik 2: Titik yang berjarak ~111 meter ke utara (-6.1990000, 106.8166667)
        $distance = $geoService->calculateDistance(-6.2000000, 106.8166667, -6.1990000, 106.8166667);

        // Selisih 0.001 derajat latitude di khatulistiwa berkisar ~111 meter (PRD 9.2)
        $this->assertGreaterThan(110, $distance);
        $this->assertLessThan(113, $distance);
    }

    public function test_find_office_within_radius(): void
    {
        OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Jenderal Sudirman No. 1',
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        $geoService = new GeoService();

        // Pengguna tepat di koordinat kantor (jarak 0 m)
        $result = $geoService->findOffice(-6.2000000, 106.8166667);

        $this->assertNotNull($result);
        $this->assertEquals(0, $result['distance']);
        $this->assertTrue($result['is_within_radius']);
        $this->assertEquals('Kantor Pusat', $result['office']->name);
    }

    public function test_find_office_outside_radius(): void
    {
        OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'address' => 'Jl. Jenderal Sudirman No. 1',
            'latitude' => -6.2000000,
            'longitude' => 106.8166667,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        $geoService = new GeoService();

        // Pengguna berjarak ~555 meter ke selatan (-6.2050000, 106.8166667)
        $result = $geoService->findOffice(-6.2050000, 106.8166667);

        $this->assertNotNull($result);
        $this->assertGreaterThan(500, $result['distance']);
        $this->assertFalse($result['is_within_radius']);
    }
}
