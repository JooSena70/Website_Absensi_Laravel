<?php

namespace App\Http\Controllers;

use OpenApi\Attributes as OA;

#[OA\Info(
    version: "2.0.0",
    title: "SIM-Presensi Kedinasan API",
    description: "Dokumentasi RESTful API Sistem Informasi Presensi & Manajemen Kehadiran Aparatur (v2.0)"
)]
#[OA\Server(
    url: "http://127.0.0.1:8000",
    description: "Local Development Server"
)]
#[OA\SecurityScheme(
    securityScheme: "bearerAuth",
    type: "http",
    scheme: "bearer",
    bearerFormat: "Sanctum"
)]
abstract class Controller
{
    //
}
