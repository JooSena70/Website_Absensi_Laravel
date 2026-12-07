import { useState, useEffect } from 'react';

export default function PresenceHomeTab({
  userData,
  todayData,
  onNavigateTab,
  onOpenManualModal,
}) {

  // Jam digital realtime (seperti 20:14:01 pada mockup)
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedClock = currentTime.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).replace(/\./g, ':');

  const user = userData || {};
  const today = todayData?.today || {};
  const shift = todayData?.shift || null;
  const attendance = todayData?.attendance || null;
  const recentActivities = todayData?.recent_activities || [];

  const formatShiftTime = (timeStr) => {
    if (!timeStr) return '--:--';
    return timeStr.slice(0, 5);
  };
  const isOffShift = Boolean(shift?.is_off);
  const hasSchedule = Boolean(shift);
  const shiftRange =
    shift && !isOffShift && shift.start_time && shift.end_time
      ? `${formatShiftTime(shift.start_time)} - ${formatShiftTime(shift.end_time)} WIB`
      : null;

  // Status kehadiran
  const isCheckedIn = Boolean(attendance?.checked_in_at);
  const isCheckedOut = attendance?.checkout_status === 'sudah' || Boolean(attendance?.checked_out_at);

  const checkInTime = attendance?.checked_in_at
    ? new Date(attendance.checked_in_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const checkOutTime = attendance?.checked_out_at
    ? new Date(attendance.checked_out_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  // Nama kantor
  const officeName = user?.office_location?.name || 'Kantor Pusat Jakarta';
  const officeRadius = user?.office_location?.radius_m ?? 100;
  const checkinWin = todayData?.presence_windows?.checkin || { open: false, message: '' };
  const checkoutWin = todayData?.presence_windows?.checkout || { open: false, message: '' };
  const divisionName = user?.division?.name || 'Supplier & Logistik';
  const employeeId = user?.employee_id || '010926021';
  const isLeaveToday = checkinWin.status === 'leave';
  const canUseManual =
    hasSchedule &&
    !isOffShift &&
    !isLeaveToday &&
    !isCheckedOut;

  // Tanggal format: "Senin, 23 Nov 2026"
  const formattedHeaderDate = today.formatted_date || currentTime.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="flex-1 flex flex-col bg-slate-50 pb-8">
      {/* 1. HEADER GRADIENT BIRU GELAP KE ROYAL BLUE (SESUAI MOCKUP BERANDA_PRESENSI_MOBILE.PNG) */}
      <div className="bg-gradient-to-br from-[#1e3a8a] to-[#2563eb] text-white pt-4 pb-12 px-4 rounded-b-3xl relative shadow-sm">
        {/* Baris Atas Header: Pill Lokasi & Tanggal */}
        <div className="flex items-center justify-between mb-3">
          <div className="inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-semibold text-white shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{officeName}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-blue-100 font-medium">
              {formattedHeaderDate}
            </span>
          </div>
        </div>

        {/* Informasi Sambutan & Identitas Karyawan */}
        <div>
          <span className="text-xs text-blue-200/90 font-normal">
            Selamat Datang,
          </span>
          <h1 className="text-xl font-extrabold text-white tracking-tight leading-snug mt-0.5">
            {user?.name || 'Enzo Ferarri'}
          </h1>
          <p className="text-xs text-blue-100/90 font-normal mt-0.5">
            Divisi {divisionName} • NIK: {employeeId}
          </p>
        </div>
      </div>

      {/* 2. FLOATING HERO ATTENDANCE STATUS CARD (KARTU MENGAMBANG SESUAI MOCKUP) */}
      <div className="mx-4 -mt-8 relative z-10">
        <div className="bg-white rounded-2xl p-5 shadow-lg shadow-slate-200/50 border border-slate-100 text-center">
          {/* Baris Label Shift Hari Ini */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <span className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
              SHIFT HARI INI
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('schedule')}
              className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Lihat Jadwal &rarr;
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-center">
            {!hasSchedule ? (
              <span className="bg-rose-50 text-rose-700 font-semibold px-3 py-1 rounded-lg text-xs border border-rose-200">
                Belum Ada Jadwal
              </span>
            ) : isOffShift ? (
              <span className="bg-slate-100 text-slate-600 font-semibold px-3 py-1 rounded-lg text-xs border border-slate-200">
                {shift.name} (Libur)
              </span>
            ) : (
              <span className="bg-blue-50 text-blue-700 font-semibold px-3 py-1 rounded-lg text-xs border border-blue-100">
                {shift.name} ({shiftRange})
              </span>
            )}
          </div>

          {/* Jam Digital Tabular Nums Realtime */}
          <div className="my-2">
            <div className="text-4xl font-extrabold text-slate-900 font-mono tracking-tight tabular-nums">
              {formattedClock}
            </div>

            {/* Badge Status Presensi */}
            {isCheckedOut ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                Selesai Bekerja (Pulang {checkOutTime} WIB)
              </span>
            ) : isCheckedIn ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                Sudah Masuk ({checkInTime} WIB)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 mt-1">
                Belum Presensi Masuk
              </span>
            )}
          </div>

          {/* Kotak Lokasi Kantor & Geofence */}
          <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-2.5 flex items-center gap-3 mt-3 text-left">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-slate-800 leading-tight truncate">
                {attendance?.checkin_distance_m != null
                  ? `Radius Kantor: ${attendance.checkin_distance_m}m`
                  : `Lokasi Kantor: ${officeName}`}
              </div>
              <div className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">
                Batas radius aman presensi: {officeRadius} meter
              </div>
            </div>
          </div>

          {/* Tombol Aksi Utama Presensi */}
          {isCheckedOut ? (
            <div className="mt-3.5 space-y-2">
              <button
                type="button"
                disabled
                className="w-full py-3 px-4 bg-slate-200 text-slate-500 font-bold rounded-xl flex items-center justify-center gap-2 text-sm cursor-not-allowed border border-slate-300"
              >
                <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
                <span>Presensi Masuk &amp; Absen Pulang Selesai</span>
              </button>
            </div>
          ) : isCheckedIn ? (
            <div className="mt-3.5 space-y-2">
              <button
                type="button"
                disabled
                className="w-full py-2.5 px-4 bg-slate-200 text-slate-500 font-bold rounded-xl flex items-center justify-center gap-2 text-xs cursor-not-allowed border border-slate-300"
              >
                <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
                <span>Presensi Masuk (Sudah Tercatat)</span>
              </button>

              {checkoutWin.open ? (
                <button
                  type="button"
                  onClick={() => onNavigateTab('camera')}
                  className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 active:scale-[0.99] text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-emerald-500/25 text-sm transition-all cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span>Absen Pulang</span>
                </button>
              ) : (
                <div className="space-y-1">
                  <button
                    type="button"
                    disabled
                    className="w-full py-3 px-4 bg-slate-200 text-slate-500 font-bold rounded-xl flex items-center justify-center gap-2 text-sm cursor-not-allowed border border-slate-300"
                  >
                    <span>Absen Pulang</span>
                  </button>
                  {checkoutWin.message && (
                    <p className="text-[10.5px] text-slate-500">{checkoutWin.message}</p>
                  )}
                </div>
              )}
            </div>
          ) : checkinWin.open ? (
            <button
              type="button"
              onClick={() => onNavigateTab('camera')}
              className="w-full mt-3.5 py-3 px-4 bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] hover:from-blue-700 hover:to-blue-800 active:scale-[0.99] text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-blue-500/25 text-sm transition-all cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>Presensi Masuk</span>
            </button>
          ) : (
            <div className="mt-3.5 space-y-1">
              <button
                type="button"
                disabled
                className="w-full py-3 px-4 bg-slate-200 text-slate-500 font-bold rounded-xl flex items-center justify-center gap-2 text-sm cursor-not-allowed border border-slate-300"
              >
                <span>Presensi Masuk</span>
              </button>
              {checkinWin.message && (
                <p className="text-[10.5px] text-slate-500">{checkinWin.message}</p>
              )}
            </div>
          )}

          {/* Link Presensi Manual (nonaktif saat Libur, belum terjadwal, atau cuti/dinas/sakit) */}
          {canUseManual && (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={onOpenManualModal}
                className="text-[11px] text-amber-700 hover:text-amber-800 font-medium inline-flex items-center gap-1 hover:underline transition-colors"
              >
                <span>Kendala pada Perangkat?</span>
                <span className="font-semibold underline">Ajukan Presensi Manual</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. SECTION "AKSES CEPAT" (4 MENU PINDAH SESUAI GAMBAR MOCKUP) */}
      <div className="mt-6 px-4">
        <h2 className="text-sm font-bold text-slate-900 mb-2.5">
          Akses Cepat
        </h2>

        <div className="grid grid-cols-4 gap-2.5">
          {/* Tile 1: Pengajuan Izin */}
          <button
            type="button"
            onClick={() => onNavigateTab('leave')}
            className="bg-white rounded-2xl p-3 border border-slate-100 shadow-2xs flex flex-col items-center justify-center hover:bg-slate-50 transition-colors text-center group"
          >
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="text-[11px] font-semibold text-slate-700 leading-tight">
              Pengajuan Izin
            </span>
          </button>

          {/* Tile 2: Kalender Kehadiran */}
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="bg-white rounded-2xl p-3 border border-slate-100 shadow-2xs flex flex-col items-center justify-center hover:bg-slate-50 transition-colors text-center group"
          >
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <span className="text-[11px] font-semibold text-slate-700 leading-tight">
              Kalender Kehadiran
            </span>
          </button>

          {/* Tile 3: Pengumuman */}
          <button
            type="button"
            onClick={() => onNavigateTab('announcements')}
            className="bg-white rounded-2xl p-3 border border-slate-100 shadow-2xs flex flex-col items-center justify-center hover:bg-slate-50 transition-colors text-center group cursor-pointer"
          >
            <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </div>
            <span className="text-[11px] font-semibold text-slate-700 leading-tight">
              Pengumuman
            </span>
          </button>

          {/* Tile 4: Data Profil */}
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="bg-white rounded-2xl p-3 border border-slate-100 shadow-2xs flex flex-col items-center justify-center hover:bg-slate-50 transition-colors text-center group"
          >
            <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <span className="text-[11px] font-semibold text-slate-700 leading-tight">
              Data Profil
            </span>
          </button>
        </div>
      </div>

      {/* 4. SECTION "AKTIVITAS TERAKHIR" */}
      <div className="mt-6 px-4">
        <h2 className="text-sm font-bold text-slate-900 mb-2.5">
          Aktivitas Terakhir
        </h2>

        <div className="space-y-2.5">
          {recentActivities.length > 0 ? (
            recentActivities.map((act) => {
              const inTime = act.checked_in_at ? new Date(act.checked_in_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
              const outTime = act.checked_out_at ? new Date(act.checked_out_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
              const actDate = act.date ? new Date(act.date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }) : '-';
              const isLate = act.status === 'telat' || (act.late_minutes && act.late_minutes > 0);
              const badge = isLate
                ? { text: `Terlambat ${act.late_minutes || 0}m`, cls: 'bg-amber-50 text-amber-700 border-amber-100' }
                : act.status === 'hadir'
                ? { text: 'Tepat Waktu', cls: 'bg-emerald-50 text-emerald-700 border-emerald-100' }
                : act.status === 'sakit'
                ? { text: 'Sakit', cls: 'bg-purple-50 text-purple-700 border-purple-100' }
                : act.status === 'cuti'
                ? { text: act.leave_type_name || 'Cuti', cls: 'bg-blue-50 text-blue-700 border-blue-100' }
                : act.status === 'dinas'
                ? { text: 'Dinas', cls: 'bg-cyan-50 text-cyan-700 border-cyan-100' }
                : act.status === 'belum_absen'
                ? { text: 'Belum Absen', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
                : { text: 'Alpha', cls: 'bg-rose-50 text-rose-700 border-rose-100' };

              return (
                <div
                  key={act.id}
                  className="bg-white border border-slate-100 rounded-xl p-3 shadow-2xs flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      {actDate}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Masuk: {inTime} • Pulang: {outTime}
                    </div>
                  </div>
                  <div>
                    <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${badge.cls}`}>
                      {badge.text}
                    </span>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white border border-slate-100 rounded-xl p-5 text-center text-xs text-slate-400">
              Belum ada riwayat aktivitas presensi.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
