import React, { useState, useEffect, useCallback } from 'react';
import { presenceService } from '../../../api/presenceService';

export default function PresenceHistoryTab({ userData }) {
  const now = new Date();
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(now.getMonth() + 1); // 1-12
  const [loading, setLoading] = useState(true);
  const [historyData, setHistoryData] = useState(null);
  const [error, setError] = useState(null);

  // Selected date for bottom sheet detail modal
  const [selectedDay, setSelectedDay] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Helper normalisasi URL foto agar selalu mengarah ke port backend (8000)
  const formatPhotoUrl = (url) => {
    if (!url) return null;
    if (url.startsWith('http://localhost/') && !url.startsWith('http://localhost:8000/')) {
      return url.replace('http://localhost/', 'http://localhost:8000/');
    }
    if (url.startsWith('/storage/')) {
      return `http://localhost:8000${url}`;
    }
    return url;
  };

  // Fetch monthly history from backend
  const fetchHistory = useCallback(async (m, y) => {
    try {
      setLoading(true);
      setError(null);
      const res = await presenceService.getMonthlyHistory(m, y);
      if (res.status === 'success') {
        setHistoryData(res.data);
      }
    } catch (err) {
      console.error('Gagal mengambil riwayat presensi:', err);
      setError('Gagal memuat riwayat presensi bulanan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory(currentMonth, currentYear);
  }, [fetchHistory, currentMonth, currentYear]);

  // Handler bulan sebelumnya
  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  // Handler bulan berikutnya
  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Nama-nama bulan Indonesia
  const indonesianMonths = [
    '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const monthName = historyData?.period?.month_name || indonesianMonths[currentMonth];
  const summary = historyData?.summary || {
    hadir: 0,
    terlambat: 0,
    sakit: 0,
    cuti: 0,
    dinas: 0,
    alpha: 0,
  };
  const daysMap = historyData?.days_map || {};

  // Hitung matriks kalender
  // Tanggal 1 bulan ini jatuh pada hari apa (0: Min, 1: Sen, ..., 6: Sab)
  // Mockup dimulai dari Senin: Sen=0, Sel=1, Rab=2, Kam=3, Jum=4, Sab=5, Min=6
  const firstDayObj = new Date(currentYear, currentMonth - 1, 1);
  const rawFirstDayOfWeek = firstDayObj.getDay(); // 0 is Sunday
  // Konversi ke Senin = 0 s.d. Minggu = 6
  const startDayOffset = rawFirstDayOfWeek === 0 ? 6 : rawFirstDayOfWeek - 1;

  const totalDaysInMonth = new Date(currentYear, currentMonth, 0).getDate();

  // Array kotak kalender
  const calendarCells = [];
  // Sel kosong sebelum tanggal 1
  for (let i = 0; i < startDayOffset; i++) {
    calendarCells.push({ type: 'empty', id: `empty-${i}` });
  }
  // Sel tanggal 1 sampai akhir bulan
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dayOfWeek = (startDayOffset + d - 1) % 7;
    const isWeekend = dayOfWeek === 5 || dayOfWeek === 6; // Sab or Min
    const attendanceRecord = daysMap[d] || null;
    const isToday =
      now.getDate() === d &&
      now.getMonth() + 1 === currentMonth &&
      now.getFullYear() === currentYear;

    calendarCells.push({
      type: 'day',
      day: d,
      isWeekend,
      attendance: attendanceRecord,
      isToday,
      id: `day-${d}`,
    });
  }

  // Klik tanggal untuk buka Bottom Sheet Detail
  const handleDayClick = (cell) => {
    if (cell.type !== 'day') return;
    setImgError(false);
    setSelectedDay(cell);
    setShowDetailModal(true);
  };

  // Helper warna dot status
  const getStatusDotColor = (status) => {
    switch (status) {
      case 'hadir':
        return 'bg-emerald-500';
      case 'telat':
        return 'bg-amber-500';
      case 'sakit':
        return 'bg-purple-500';
      case 'cuti':
        return 'bg-blue-500';
      case 'dinas':
        return 'bg-teal-500';
      case 'belum_absen':
        return 'bg-slate-400';
      case 'alpha':
        return 'bg-rose-500';
      default:
        return null;
    }
  };

  // Data detail untuk modal terpilih
  const selectedAtt = selectedDay?.attendance;
  const formattedSelectedDate = selectedDay
    ? `${selectedDay.day} ${monthName} ${currentYear}`
    : '';

  const formatTime = (timeStr) => {
    if (!timeStr) return '- WIB';
    try {
      const dt = new Date(timeStr);
      return `${dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':')} WIB`;
    } catch {
      return timeStr;
    }
  };

  const getStatusBadge = (att, isWeekend) => {
    if (!att) {
      if (isWeekend) {
        return (
          <span className="bg-slate-100 text-slate-500 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-slate-200">
            Libur Akhir Pekan
          </span>
        );
      }
      return (
        <span className="bg-slate-100 text-slate-600 text-xs font-semibold px-2.5 py-0.5 rounded-full border border-slate-200">
          Belum Ada Presensi
        </span>
      );
    }

    if (att.status === 'hadir') {
      return (
        <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
          Hadir Tepat Waktu
        </span>
      );
    }
    if (att.status === 'telat') {
      return (
        <span className="bg-amber-50 text-amber-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-amber-200">
          Terlambat {att.late_minutes > 0 ? `(${att.late_minutes} menit)` : ''}
        </span>
      );
    }
    if (att.status === 'sakit') {
      return (
        <span className="bg-purple-50 text-purple-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-purple-200">
          Izin Sakit
        </span>
      );
    }
    if (att.status === 'cuti') {
      return (
        <span className="bg-blue-50 text-blue-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-blue-200">
          Cuti Tahunan
        </span>
      );
    }
    if (att.status === 'dinas') {
      return (
        <span className="bg-teal-50 text-teal-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-teal-200">
          Tugas Dinas Luar
        </span>
      );
    }
    if (att.status === 'belum_absen') {
      return (
        <span className="bg-slate-100 text-slate-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-slate-200">
          Belum Absen
        </span>
      );
    }
    if (att.status === 'alpha') {
      return (
        <span className="bg-rose-50 text-rose-700 text-xs font-bold px-2.5 py-0.5 rounded-full border border-rose-200">
          Alpha (Tidak Hadir)
        </span>
      );
    }
    return (
      <span className="bg-slate-100 text-slate-700 text-xs font-bold px-2.5 py-0.5 rounded-full">
        {att.status}
      </span>
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 pb-8">
      {/* Header Biru */}
      <div className="bg-gradient-to-br from-[#1e3a8a] to-[#2563eb] text-white px-4 pt-5 pb-5 shadow-sm">
        <h1 className="text-lg font-semibold tracking-tight">Riwayat Kehadiran</h1>
      </div>

      <div className="p-4 space-y-3">
      {/* 1. HEADER CARD: NAVIGASI BULAN & TAHUN (SESUAI MOCKUP RIWAYAT_PRESENSI_MOBILE.PNG) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center justify-between">
        <button
          type="button"
          onClick={handlePrevMonth}
          title="Bulan Sebelumnya"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div className="text-center">
          <h1 className="text-base font-semibold text-slate-900 tracking-tight leading-snug">
            {monthName} {currentYear}
          </h1>
          <p className="text-[11px] text-slate-400 font-medium">
            Rekapitulasi Bulanan Pegawai
          </p>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          title="Bulan Berikutnya"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* 2. RINGKASAN REKAPITULASI (6 INDIKATOR KOTAK SESUAI MOCKUP) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs">
        <div className="grid grid-cols-3 gap-y-3 gap-x-2 text-xs font-semibold text-slate-700">
          {/* Baris 1: Hadir, Telat, Alpha */}
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="text-slate-600">Hadir: <strong className="text-slate-900">{summary.hadir}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
            <span className="text-slate-600">Telat: <strong className="text-slate-900">{summary.terlambat}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
            <span className="text-slate-600">Alpha: <strong className="text-slate-900">{summary.alpha}</strong></span>
          </div>

          {/* Baris 2: Sakit, Cuti, Dinas */}
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shrink-0" />
            <span className="text-slate-600">Sakit: <strong className="text-slate-900">{summary.sakit}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
            <span className="text-slate-600">Cuti: <strong className="text-slate-900">{summary.cuti}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-500 shrink-0" />
            <span className="text-slate-600">Dinas: <strong className="text-slate-900">{summary.dinas}</strong></span>
          </div>
        </div>
      </div>

      {/* 3. KALENDER BULANAN INTERAKTIF SESUAI MOCKUP */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs">
        {/* Label Hari: Sen s.d. Min */}
        <div className="grid grid-cols-7 gap-1 text-[11px] font-bold text-slate-600 text-center mb-3">
          <span>Sen</span>
          <span>Sel</span>
          <span>Rab</span>
          <span>Kam</span>
          <span>Jum</span>
          <span className="text-slate-400">Sab</span>
          <span className="text-slate-400">Min</span>
        </div>

        {/* Grid Tanggal */}
        {loading ? (
          <div className="py-12 text-center">
            <span className="text-xs text-slate-400">Memuat kalender...</span>
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5 text-xs text-center">
            {calendarCells.map((cell) => {
              if (cell.type === 'empty') {
                return <div key={cell.id} className="min-h-[46px] p-2" />;
              }

              const dotColor = cell.attendance ? getStatusDotColor(cell.attendance.status) : null;

              // Kotak Akhir Pekan (Sabtu / Minggu)
              if (cell.isWeekend) {
                return (
                  <button
                    key={cell.id}
                    type="button"
                    onClick={() => handleDayClick(cell)}
                    className="min-h-[46px] p-1.5 bg-slate-50/80 rounded-xl flex flex-col items-center justify-center text-slate-400 font-semibold hover:bg-slate-100/80 transition-colors"
                  >
                    <span>{cell.day}</span>
                    {dotColor && <span className={`w-1.5 h-1.5 rounded-full mt-1 ${dotColor}`} />}
                  </button>
                );
              }

              // Kotak Hari Kerja Normal
              // Jika hari ini (Today) atau tanggal terpilih -> Beri border biru rounded sesuai mockup
              const isTodayStyle = cell.isToday
                ? 'border-2 border-blue-600 bg-blue-50/40 font-extrabold text-blue-700 rounded-2xl shadow-xs'
                : 'hover:bg-slate-50 text-slate-800 font-bold rounded-xl';

              return (
                <button
                  key={cell.id}
                  type="button"
                  onClick={() => handleDayClick(cell)}
                  className={`min-h-[46px] p-1.5 flex flex-col items-center justify-center transition-all cursor-pointer ${isTodayStyle}`}
                >
                  <span className="leading-tight">{cell.day}</span>
                  {dotColor ? (
                    <span className={`w-1.5 h-1.5 rounded-full mt-1 ${dotColor}`} />
                  ) : (
                    <span className="w-1.5 h-1.5 mt-1" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Petunjuk Interaksi di Bagian Bawah */}
        <p className="text-[11px] text-slate-400 text-center mt-5 leading-relaxed px-2">
          Ketuk tanggal pada kalender untuk melihat rincian jam check-in, foto selfie, dan titik GPS.
        </p>
      </div>

      {/* 4. BOTTOM SHEET MODAL DETAIL PRESENSI (SESUAI MOCKUP DETAIL_PRESENSI_KARYAWAN.PNG) */}
      {showDetailModal && selectedDay && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in slide-in-from-bottom duration-200">
            {/* Pill Handle Bar */}
            <div className="w-12 h-1 bg-slate-300 rounded-full mx-auto" />

            {/* Header Tanggal & Shift */}
            <div className="flex items-start justify-between pt-1">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 tracking-tight leading-snug">
                  {formattedSelectedDate}
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {selectedAtt?.shift_name || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailModal(false)}
                title="Tutup Modal"
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors text-xs font-bold"
              >
                ✕
              </button>
            </div>

            {/* Card Status Kehadiran & Jam */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">Status Kehadiran</span>
                {getStatusBadge(selectedAtt, selectedDay.isWeekend)}
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-50">
                <span className="text-slate-600">
                  Jam Masuk: <strong className="text-slate-900">{formatTime(selectedAtt?.checked_in_at)}</strong>
                </span>
                <span className="text-slate-600">
                  Jam Pulang: <strong className="text-slate-900">{formatTime(selectedAtt?.checked_out_at)}</strong>
                </span>
              </div>
            </div>

            {/* Card Detail Swafoto & Koordinat GPS (hanya jika ada catatan presensi fisik) */}
            {selectedAtt && (selectedAtt.checked_in_at || selectedAtt.checkin_photo_url || selectedAtt.latitude) && (
              <div className="flex items-center gap-3.5 pt-1">
                {/* Foto Swafoto */}
                <div className="w-24 h-24 bg-slate-900 rounded-2xl overflow-hidden relative shrink-0 flex items-center justify-center border border-slate-800 shadow-xs">
                  {selectedAtt?.checkin_photo_url && !imgError ? (
                    <img
                      src={formatPhotoUrl(selectedAtt.checkin_photo_url)}
                      alt="Swafoto Presensi"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-slate-500">
                      <svg className="w-8 h-8 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                  )}
                  <span className="absolute bottom-1.5 bg-black/60 backdrop-blur-xs text-white text-[9px] px-2 py-0.5 rounded-full font-semibold border border-white/20">
                    Swafoto
                  </span>
                </div>

                {/* Rincian Lokasi GPS */}
                <div className="flex-1 min-w-0 text-xs space-y-1">
                  <div className="text-slate-600 truncate">
                    Lokasi Kerja: <strong className="text-slate-800">{selectedAtt.office_name || '-'}</strong>
                  </div>
                  <div className="text-slate-600">
                    Jarak Presensi:{' '}
                    <strong className="text-emerald-600">
                      {selectedAtt.distance_m != null ? `${selectedAtt.distance_m} meter` : '-'}
                    </strong>
                  </div>
                  <div className="text-slate-600">
                    Akurasi GPS:{' '}
                    <span className="text-slate-800 font-medium">
                      {selectedAtt.accuracy_m != null ? `±${selectedAtt.accuracy_m} meter` : '-'}
                    </span>
                  </div>
                  <div className="text-slate-400 font-mono text-[10px] truncate">
                    Koordinat:{' '}
                    {selectedAtt.latitude != null && selectedAtt.longitude != null
                      ? `${Number(selectedAtt.latitude).toFixed(4)}, ${Number(selectedAtt.longitude).toFixed(4)}`
                      : '-'}
                  </div>
                </div>
              </div>
            )}

            {/* Catatan Khusus bila Presensi Manual */}
            {selectedAtt?.is_manual && selectedAtt.manual_reason && (
              <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] leading-relaxed">
                <strong>Catatan Jalur Darurat:</strong> {selectedAtt.manual_reason}
              </div>
            )}

            {/* Tombol Tutup Rincian */}
            <button
              type="button"
              onClick={() => setShowDetailModal(false)}
              className="w-full py-3 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-800 font-bold rounded-2xl text-xs transition-colors mt-2"
            >
              Tutup Rincian
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
