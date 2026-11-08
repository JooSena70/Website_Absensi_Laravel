import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Circle, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { IconOfficeRadius, IconGoogleMapsPin } from './Icons';
import './LocationMap.css';

// Fix ikon marker kustom menggunakan divIcon
const officeIcon = L.divIcon({
  className: 'custom-map-pin',
  html: '<span>🏢</span>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
});

const employeeIcon = L.divIcon({
  className: 'custom-map-pin',
  html: '<span>📍</span>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
});

// Helper agar ukuran peta menyesuaikan dan me-recenter saat modal terbuka
const RecenterView = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.setView(center, 16);
      setTimeout(() => {
        map.invalidateSize();
      }, 150);
    }
  }, [center, map]);
  return null;
};

export const LocationMap = ({
  attendanceLat,
  attendanceLng,
  employeeName,
  officeLat,
  officeLng,
  officeName,
  officeRadius = 50,
  distanceMeters,
  accuracy,
  hideLegend = false,
}) => {
  const hasAttendanceCoord = attendanceLat !== null && attendanceLat !== undefined && attendanceLng !== null && attendanceLng !== undefined;
  const hasOfficeCoord = officeLat !== null && officeLat !== undefined && officeLng !== null && officeLng !== undefined;

  if (!hasAttendanceCoord && !hasOfficeCoord) {
    return (
      <div className="map-empty-box">
        Koordinat GPS tidak tersedia untuk data absensi ini.
      </div>
    );
  }

  // Titik tengah peta (prioritaskan titik absen karyawan, fallback ke kantor)
  const mapCenter = hasAttendanceCoord
    ? [Number(attendanceLat), Number(attendanceLng)]
    : [Number(officeLat), Number(officeLng)];

  const googleMapsUrl = hasAttendanceCoord
    ? `https://www.google.com/maps?q=${attendanceLat},${attendanceLng}`
    : `https://www.google.com/maps?q=${officeLat},${officeLng}`;

  return (
    <div className="location-map-wrapper">
      <div className="map-container-box">
        <MapContainer
          center={mapCenter}
          zoom={16}
          scrollWheelZoom={false}
          className="leaflet-map-element"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <RecenterView center={mapCenter} />

          {/* Marker Titik Kantor & Radius Geofence */}
          {hasOfficeCoord && (
            <>
              <Marker position={[Number(officeLat), Number(officeLng)]} icon={officeIcon}>
                <Popup>
                  <strong>🏢 Kantor: {officeName || 'Lokasi Terdaftar'}</strong>
                  <br />
                  Radius Izin: {officeRadius} meter
                  <br />
                  Koordinat: {Number(officeLat).toFixed(6)}, {Number(officeLng).toFixed(6)}
                </Popup>
              </Marker>
              <Circle
                center={[Number(officeLat), Number(officeLng)]}
                radius={Number(officeRadius)}
                pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.15 }}
              />
            </>
          )}

          {/* Marker Titik Absen Karyawan */}
          {hasAttendanceCoord && (
            <Marker position={[Number(attendanceLat), Number(attendanceLng)]} icon={employeeIcon}>
              <Popup>
                <strong>📍 Karyawan: {employeeName || 'Karyawan'}</strong>
                <br />
                Akurasi GPS: &plusmn;{accuracy ? Math.round(accuracy) : '-'} meter
                <br />
                Jarak ke Kantor: {distanceMeters ? Math.round(distanceMeters) : '-'} meter
                <br />
                Koordinat: {Number(attendanceLat).toFixed(6)}, {Number(attendanceLng).toFixed(6)}
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      {/* Keterangan & Link Google Maps Sesuai Mockup */}
      {!hideLegend && (
        <div className="map-legend-bar">
          <div className="map-legend-item">
            <IconOfficeRadius size={16} />
            <span>Kantor radius ({officeRadius}m)</span>
          </div>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="map-external-link"
          >
            <IconGoogleMapsPin size={16} />
            <span>Buka Google Maps</span>
          </a>
        </div>
      )}
    </div>
  );
};

export default LocationMap;
