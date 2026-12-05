import { useState, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import useAttendanceMonitoring from '../../hooks/useAttendanceMonitoring';
import attendanceMonitoringService from '../../api/attendanceMonitoringService';
import { formatTruncatedName } from './MasterDataPage';
import { useAuth } from '../../context/AuthContext';

const STATUS_LABELS = {
  hadir: 'Tepat Waktu',
  telat: 'Terlambat',
  belum_absen: 'Belum Absen',
  alpha: 'Alpha',
  alpa: 'Alpha',
  sakit: 'Sakit',
  cuti: 'Cuti',
  dinas: 'Dinas',
};

export const AttendancePage = () => {
  const { user } = useAuth();
  const isAtasan = user?.role === 'atasan';
  const canApproveCorrection = ['super_admin', 'admin'].includes(user?.role);

  const {
    activeTab,
    setActiveTab,
    selectedDate,
    setSelectedDate,
    selectedMonth,
    setSelectedMonth,
    activeStatus,
    setActiveStatus,
    correctionStatus,
    setCorrectionStatus,
    search,
    setSearch,
    selectedDivision,
    setSelectedDivision,
    dailyAttendances,
    dailySummary,
    dailyPagination,
    monthlyRecords,
    correctionRequests,
    correctionSummary,
    correctionPagination,
    divisions,
    loading,
    error,
    setError,
    successMessage,
    setSuccessMessage,
    fetchDailyAttendances,
    fetchMonthlyReport,
    fetchCorrectionRequests,
  } = useAttendanceMonitoring();

  // Modals
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedAttendance, setSelectedAttendance] = useState(null);

  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [correctionForm, setCorrectionForm] = useState({
    status: 'hadir',
    checkout_status: 'sudah',
    check_in_time: '',
    check_out_time: '',
    reason: '',
  });
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);
  const [correctionError, setCorrectionError] = useState(null);

  // Correction Detail / Approval / Rejection Modals
  const [correctionDetailOpen, setCorrectionDetailOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedCorrection, setSelectedCorrection] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvalSubmitting, setApprovalSubmitting] = useState(false);
  const [approvalError, setApprovalError] = useState(null);
  const [cancellingCorrection, setCancellingCorrection] = useState(false);

  // Monthly Detail Modal
  const [monthlyDetailOpen, setMonthlyDetailOpen] = useState(false);
  const [selectedMonthlyUser, setSelectedMonthlyUser] = useState(null);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarData, setCalendarData] = useState(null);

  // Buka Modal Detail Harian
  const openDailyDetail = async (item) => {
    try {
      const res = await attendanceMonitoringService.getAttendanceDetail(item.id);
      setSelectedAttendance(res.data?.data || item);
    } catch {
      setSelectedAttendance(item);
    }
    setDetailModalOpen(true);
  };

  // Buka Modal Koreksi Kehadiran
  const toTimeInputValue = (dateTimeStr) => {
    if (!dateTimeStr) return '';
    try {
      const dt = new Date(dateTimeStr);
      if (Number.isNaN(dt.getTime())) return '';
      return dt
        .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' });
    } catch {
      return '';
    }
  };

  const formatTimeHHmm = (dateTimeStr) => toTimeInputValue(dateTimeStr) || '-';

  const openCorrection = (item) => {
    setCorrectionError(null);
    setSelectedAttendance(item);
    setCorrectionForm({
      status: item.status && item.status !== 'belum_absen' ? item.status : 'alpha',
      checkout_status: item.checkout_status || 'sudah',
      check_in_time: toTimeInputValue(item.checked_in_at),
      check_out_time: toTimeInputValue(item.checked_out_at),
      reason: item.manual_reason || '',
    });
    setDetailModalOpen(false);
    setCorrectionModalOpen(true);
  };

  // Simpan Koreksi Kehadiran
  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAttendance) return;
    setCorrectionSubmitting(true);
    setCorrectionError(null);

    try {
      const isPresentStatus = ['hadir', 'telat'].includes(correctionForm.status);
      const payload = {
        status: correctionForm.status,
        checkout_status:
          isPresentStatus && correctionForm.check_out_time ? 'sudah' : correctionForm.checkout_status,
        reason: correctionForm.reason,
      };
      if (isPresentStatus) {
        payload.check_in_time = correctionForm.check_in_time || null;
        payload.check_out_time = correctionForm.check_out_time || null;
      }

      const res = await attendanceMonitoringService.correctAttendance(selectedAttendance.id, payload);
      setSuccessMessage(
        res.data?.message ||
          (isAtasan
            ? 'Usulan koreksi kehadiran berhasil dikirim ke Admin.'
            : 'Status kehadiran berhasil dikoreksi.')
      );
      setCorrectionModalOpen(false);
      fetchDailyAttendances(dailyPagination.current_page);
      fetchCorrectionRequests(1, false);
    } catch (err) {
      console.error('Gagal koreksi kehadiran:', err);
      setCorrectionError(err.response?.data?.message || 'Gagal menyimpan koreksi kehadiran.');
    } finally {
      setCorrectionSubmitting(false);
    }
  };

  // Proses Approval / Penolakan Usulan Koreksi (Khusus Admin / Super Admin)
  const handleCorrectionApproval = async (correction, status, reason = '') => {
    setApprovalSubmitting(true);
    setApprovalError(null);
    try {
      const res = await attendanceMonitoringService.approveOrRejectCorrection(correction.id, {
        status,
        rejection_reason: status === 'ditolak' ? reason : undefined,
      });
      setSuccessMessage(
        res.data?.message ||
          (status === 'disetujui'
            ? 'Usulan koreksi disetujui. Data kehadiran telah diperbarui.'
            : 'Usulan koreksi ditolak.')
      );
      setRejectModalOpen(false);
      setCorrectionDetailOpen(false);
      setSelectedCorrection(null);
      setRejectionReason('');
      fetchCorrectionRequests(correctionPagination.current_page, true);
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal memproses usulan koreksi.';
      if (status === 'ditolak') {
        setApprovalError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setApprovalSubmitting(false);
    }
  };

  // Batalkan Usulan Koreksi yang Masih Menunggu (Atasan pengusul / Admin)
  const handleCancelCorrection = async (correctionId) => {
    setCancellingCorrection(true);
    try {
      const res = await attendanceMonitoringService.cancelCorrectionRequest(correctionId);
      setSuccessMessage(res.data?.message || 'Usulan koreksi kehadiran berhasil dibatalkan.');
      setDetailModalOpen(false);
      fetchDailyAttendances(dailyPagination.current_page);
      fetchCorrectionRequests(correctionPagination.current_page, activeTab === 'koreksi');
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal membatalkan usulan koreksi.');
    } finally {
      setCancellingCorrection(false);
    }
  };

  // Buka Modal Detail Bulanan (Kalender)
  const openMonthlyDetail = async (userRecord) => {
    setSelectedMonthlyUser(userRecord);
    setMonthlyDetailOpen(true);
    setCalendarLoading(true);
    try {
      const res = await attendanceMonitoringService.getUserMonthlyCalendar(userRecord.user_id, selectedMonth);
      setCalendarData(res.data);
    } catch (err) {
      console.error('Gagal memuat kalender:', err);
    } finally {
      setCalendarLoading(false);
    }
  };

  // Ekspor CSV Harian
  const handleExportDailyCsv = async () => {
    try {
      const params = { date: selectedDate };
      if (activeStatus) params.status = activeStatus;
      if (selectedDivision) params.division_id = selectedDivision;
      const res = await attendanceMonitoringService.exportDailyCsv(params);

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `kehadiran_harian_${selectedDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Gagal ekspor CSV harian:', err);
      alert('Gagal mengekspor data absensi harian.');
    }
  };

  // Ekspor CSV Bulanan
  const handleExportMonthlyCsv = async () => {
    try {
      const params = { month: selectedMonth };
      if (selectedDivision) params.division_id = selectedDivision;
      if (search) params.search = search;
      const res = await attendanceMonitoringService.exportMonthlyCsv(params);

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `laporan_kehadiran_${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Gagal ekspor CSV bulanan:', err);
      alert('Gagal mengekspor laporan bulanan.');
    }
  };

  // Helper status badge label
  const getStatusBadge = (status) => {
    switch (status) {
      case 'hadir':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            Tepat Waktu
          </span>
        );
      case 'telat':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
            Terlambat
          </span>
        );
      case 'belum_absen':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            Belum Absen
          </span>
        );
      case 'alpha':
      case 'alpa':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
            Alpha
          </span>
        );
      case 'sakit':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
            Sakit
          </span>
        );
      case 'cuti':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
            Cuti
          </span>
        );
      case 'dinas':
        return (
          <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyan-50 text-cyan-700 border border-cyan-200">
            Dinas
          </span>
        );
      default:
        return <span className="text-slate-400 font-medium">-</span>;
    }
  };

  // Helper Shift text
  const formatShiftText = (shift) => {
    if (!shift) return 'Pagi (08:00 - 16:00)';
    const name = shift.name ? shift.name.replace('Shift ', '') : 'Pagi';
    const s = shift.start_time ? shift.start_time.slice(0, 5) : '08:00';
    const e = shift.end_time ? shift.end_time.slice(0, 5) : '16:00';
    return `${name} (${s} - ${e})`;
  };

  // Month Display Helper
  const formattedMonthLabel = useMemo(() => {
    const [y, m] = selectedMonth.split('-');
    const dateObj = new Date(parseInt(y), parseInt(m) - 1, 1);
    return dateObj.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [selectedMonth]);

  // Kalender Grid Builder untuk Modal Detail Bulanan
  const calendarCells = useMemo(() => {
    if (!selectedMonth) return [];
    const [year, month] = selectedMonth.split('-').map(Number);
    const firstDayOfMonth = new Date(year, month - 1, 1);
    const lastDayOfMonth = new Date(year, month, 0);

    // Dapatkan hari dalam minggu (0: Minggu, 1: Senin, dst). Konversi ke 0: Senin, 6: Minggu
    let startDay = firstDayOfMonth.getDay() - 1;
    if (startDay < 0) startDay = 6;

    const totalDays = lastDayOfMonth.getDate();
    const cells = [];

    // Placeholder kosong sebelum tanggal 1
    for (let i = 0; i < startDay; i++) {
      cells.push({ day: null });
    }

    // Hari 1..N
    const daysFromApi = calendarData?.days || [];
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayInfo = daysFromApi.find((item) => item.date === dateStr);
      const isWeekend = new Date(year, month - 1, d).getDay() % 6 === 0;

      // Status hanya diambil dari API riil backend, TIDAK BOLEH fallback 'hadir'
      let status = 'libur';
      if (!isWeekend) {
        status = dayInfo ? dayInfo.status : 'belum_berjalan';
      }

      cells.push({
        day: d,
        date: dateStr,
        status,
        shiftName: dayInfo?.shift_name || 'Shift Pagi',
      });
    }

    return cells;
  }, [selectedMonth, calendarData]);

  return (
    <AppLayout title="Kehadiran Karyawan">
      <div className="space-y-5">
        {/* Notifikasi Global */}
        {successMessage && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center justify-between text-sm shadow-xs animate-fade-in">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span>{successMessage}</span>
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-600 hover:text-emerald-900 font-bold ml-4">✕</button>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl flex items-center justify-between text-sm shadow-xs animate-fade-in">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-rose-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)} className="text-rose-600 hover:text-rose-900 font-bold ml-4">✕</button>
          </div>
        )}

        {/* Header Action: Judul, Export / Konfirmasi */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Kehadiran Karyawan</h1>
          </div>
          <div className="flex items-center gap-2.5">
            {activeTab === 'harian' ? (
              <button
                type="button"
                onClick={handleExportDailyCsv}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl transition shadow-2xs"
              >
                <span>Export</span>
                <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </button>
            ) : activeTab === 'bulanan' ? (
              <>
                {!isAtasan && (
                  <button
                    type="button"
                    onClick={() => alert('Konfirmasi kehadiran bulan ini berhasil dikunci.')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl transition shadow-2xs"
                  >
                    <span>Konfirmasi Kehadiran</span>
                    <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" strokeWidth="2" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 11V7a5 5 0 0110 0v4" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportMonthlyCsv}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl transition shadow-2xs"
                >
                  <span>Laporan Kehadiran</span>
                  <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
              </>
            ) : null}
          </div>
        </div>

        {/* Card Kontainer Utama */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          {/* Top Filter Bar */}
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Kiri: Search, Date Picker, Pill Tab */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
              {/* Search Box */}
              <div className="relative w-full sm:w-64">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="11" cy="11" r="8" strokeWidth="2" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder="Cari nama atau NIK"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                />
              </div>

              {/* Date / Month Picker */}
              {activeTab !== 'koreksi' && (
                <div className="relative w-full sm:w-44">
                  {activeTab === 'harian' ? (
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                    />
                  ) : (
                    <input
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                    />
                  )}
                </div>
              )}

              {/* Sub-Tab Pills: Data Harian, Data Bulanan, Usulan Koreksi */}
              <div className="inline-flex items-center bg-slate-100/80 p-1 rounded-xl border border-slate-200/60 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('harian')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    activeTab === 'harian'
                      ? 'bg-blue-100 text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Data Harian
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('bulanan')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    activeTab === 'bulanan'
                      ? 'bg-blue-100 text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Data Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('koreksi')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'koreksi'
                      ? 'bg-blue-100 text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>Usulan Koreksi</span>
                  {correctionSummary.menunggu > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                      {correctionSummary.menunggu}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Kanan: Dropdown Divisi (terkunci untuk Atasan) */}
            <div className="w-full sm:w-48">
              <select
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
                disabled={isAtasan}
                className={`w-full px-3 py-2 text-sm border rounded-xl transition ${
                  isAtasan
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-slate-50 border-slate-200 text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500'
                }`}
              >
                <option value="">{isAtasan ? 'Divisi Anda' : 'Semua divisi'}</option>
                {divisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Filter Pills (Khusus Data Harian Sesuai Mockup) */}
          {activeTab === 'harian' && (
            <div className="px-4 sm:px-5 py-3 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveStatus('')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === ''
                    ? 'bg-blue-500 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Semua</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === '' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.semua}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('tepat_waktu')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'tepat_waktu'
                    ? 'bg-emerald-600 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Tepat Waktu</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'tepat_waktu' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.tepat_waktu}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('terlambat')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'terlambat'
                    ? 'bg-amber-500 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Terlambat</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'terlambat' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.terlambat}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('belum_absen_pulang')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'belum_absen_pulang'
                    ? 'bg-slate-700 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Belum Absen Pulang</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'belum_absen_pulang' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.belum_absen_pulang}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('presensi_manual')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'presensi_manual'
                    ? 'bg-teal-600 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Presensi Manual</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'presensi_manual' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.presensi_manual}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('mencurigakan')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'mencurigakan'
                    ? 'bg-amber-600 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Mencurigakan</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'mencurigakan' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.mencurigakan || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('sakit')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'sakit'
                    ? 'bg-purple-600 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Sakit</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'sakit' ? 'bg-purple-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.sakit}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('cuti')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'cuti'
                    ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Cuti</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'cuti' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.cuti}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('dinas')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'dinas'
                    ? 'bg-cyan-600 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Dinas</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'dinas' ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.dinas}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('belum_absen')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'belum_absen'
                    ? 'bg-slate-700 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Belum Absen</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'belum_absen' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.belum_absen || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStatus('alpha')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                  activeStatus === 'alpha'
                    ? 'bg-rose-600 text-white font-semibold shadow-2xs'
                    : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                }`}
              >
                <span>Alpha</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'alpha' ? 'bg-rose-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {dailySummary.alpha}
                </span>
              </button>
            </div>
          )}

          {/* Quick Filter Pills (Khusus Usulan Koreksi) */}
          {activeTab === 'koreksi' && (
            <div className="px-4 sm:px-5 py-3 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center gap-2 overflow-x-auto">
              {[
                { key: '', label: 'Semua', count: correctionSummary.total, activeCls: 'bg-blue-500 text-white', badgeCls: 'bg-blue-600 text-white' },
                { key: 'menunggu', label: 'Menunggu', count: correctionSummary.menunggu, activeCls: 'bg-amber-500 text-white', badgeCls: 'bg-amber-600 text-white' },
                { key: 'disetujui', label: 'Disetujui', count: correctionSummary.disetujui, activeCls: 'bg-emerald-600 text-white', badgeCls: 'bg-emerald-700 text-white' },
                { key: 'ditolak', label: 'Ditolak', count: correctionSummary.ditolak, activeCls: 'bg-rose-600 text-white', badgeCls: 'bg-rose-700 text-white' },
              ].map((pill) => (
                <button
                  key={pill.key || 'all'}
                  type="button"
                  onClick={() => setCorrectionStatus(pill.key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                    correctionStatus === pill.key
                      ? `${pill.activeCls} font-semibold shadow-2xs`
                      : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${correctionStatus === pill.key ? pill.badgeCls : 'bg-slate-100 text-slate-700'}`}>
                    {pill.count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* TABEL DATA HARIAN (Single-Page w-full table-fixed) */}
          {activeTab === 'harian' ? (
            <div className="w-full overflow-hidden">
              <table className="table-fixed w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500 tracking-wider">
                    <th className="py-3 px-3 w-[16%]">Nama</th>
                    <th className="py-3 px-2 w-[12%]">Divisi</th>
                    <th className="py-3 px-2 w-[14%]">Shift</th>
                    <th className="py-3 px-2 w-[8%]">Masuk</th>
                    <th className="py-3 px-2 w-[8%]">Pulang</th>
                    <th className="py-3 px-2 w-[13%]">Status</th>
                    <th className="py-3 px-2 w-[13%]">Lokasi kerja</th>
                    <th className="py-3 px-2 w-[10%]">Presensi manual</th>
                    <th className="py-3 px-2 w-[6%] text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-400 text-xs">
                        Memuat data absensi...
                      </td>
                    </tr>
                  ) : dailyAttendances.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-400">
                        Tidak ada data absensi untuk filter yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    dailyAttendances.map((item) => {
                      const empName = item.user?.name || '-';
                      const empNik = item.user?.employee_id || '-';
                      const divName = item.user?.division?.name || '-';
                      const shiftText = formatShiftText(item.shift);
                      const locName = item.user?.office_location?.name || 'Kantor Pusat';

                      const pendingCorrection = item.corrections?.find((c) => c.status === 'menunggu');

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          {/* Nama & NIK (Maks 18 Karakter) */}
                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-900 truncate" title={empName}>
                              {formatTruncatedName(empName, 18)}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {empNik}
                            </div>
                          </td>

                          {/* Divisi */}
                          <td className="py-3 px-2 text-slate-600 truncate" title={divName}>
                            {divName}
                          </td>

                          {/* Shift */}
                          <td className="py-3 px-2 text-slate-600 truncate" title={shiftText}>
                            {shiftText}
                          </td>

                          {/* Masuk & Pulang */}
                          <td className="py-3 px-2 whitespace-nowrap font-mono text-slate-700">
                            {formatTimeHHmm(item.checked_in_at)}
                          </td>
                          <td className="py-3 px-2 whitespace-nowrap font-mono text-slate-700">
                            {item.checkout_status === 'sudah' ? formatTimeHHmm(item.checked_out_at) : '-'}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-2 whitespace-nowrap">
                            {pendingCorrection ? (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200"
                                title={`Status saat ini: ${STATUS_LABELS[item.status] || item.status} | Menunggu persetujuan Admin`}
                              >
                                Usulan: {STATUS_LABELS[pendingCorrection.new_status] || pendingCorrection.new_status}
                              </span>
                            ) : (
                              getStatusBadge(item.status)
                            )}
                          </td>

                          {/* Lokasi Kerja */}
                          <td className="py-3 px-2 text-slate-600 truncate" title={locName}>
                            {locName}
                          </td>

                          {/* Presensi Manual */}
                          <td className="py-3 px-2 whitespace-nowrap">
                            {item.is_manual ? (
                              <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Aktif
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono">-</span>
                            )}
                          </td>

                          {/* Aksi Eye */}
                          <td className="py-3 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => openDailyDetail(item)}
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                              title="Lihat Detail Kehadiran"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              {/* Pagination Harian */}
              <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                <div>
                  Menampilkan {dailyAttendances.length} baris data dari total {dailyPagination.total} data
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={dailyPagination.current_page <= 1}
                    onClick={() => fetchDailyAttendances(1)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
                  >
                    «
                  </button>
                  <button
                    type="button"
                    disabled={dailyPagination.current_page <= 1}
                    onClick={() => fetchDailyAttendances(dailyPagination.current_page - 1)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
                  >
                    ‹
                  </button>
                  <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-blue-600 text-white font-medium text-xs">
                    {dailyPagination.current_page}
                  </span>
                  <button
                    type="button"
                    disabled={dailyPagination.current_page >= dailyPagination.last_page}
                    onClick={() => fetchDailyAttendances(dailyPagination.current_page + 1)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    disabled={dailyPagination.current_page >= dailyPagination.last_page}
                    onClick={() => fetchDailyAttendances(dailyPagination.last_page)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
                  >
                    »
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'bulanan' ? (
            /* TABEL DATA BULANAN (Sesuai Kehadiran_Karyawan_Bulanan.png) */
            <div className="w-full overflow-hidden">
              <table className="table-fixed w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500 tracking-wider">
                    <th className="py-3 px-3 w-[26%]">Nama</th>
                    <th className="py-3 px-2 w-[18%]">Divisi</th>
                    <th className="py-3 px-2 w-[12%] text-center">Total Hari</th>
                    <th className="py-3 px-2 w-[12%] text-center">Hadir</th>
                    <th className="py-3 px-2 w-[14%] text-center">Total Kehadiran</th>
                    <th className="py-3 px-2 w-[13%]">Lokasi Kerja</th>
                    <th className="py-3 px-2 w-[5%] text-center">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400 text-xs">
                        Memuat rekap bulanan...
                      </td>
                    </tr>
                  ) : monthlyRecords.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        Tidak ada data rekap untuk bulan ini.
                      </td>
                    </tr>
                  ) : (
                    monthlyRecords.map((m) => {
                      const empName = m.name || '-';
                      const empNik = m.employee_id || '-';
                      const divName = m.division_name || '-';
                      const locName = m.office_location_name || 'Kantor Pusat';

                      return (
                        <tr key={m.user_id} className="hover:bg-slate-50/70 transition">
                          {/* Nama & NIK */}
                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-900 truncate" title={empName}>
                              {formatTruncatedName(empName, 18)}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {empNik}
                            </div>
                          </td>

                          {/* Divisi */}
                          <td className="py-3 px-2 text-slate-600 truncate" title={divName}>
                            {divName}
                          </td>

                          {/* Total Hari */}
                          <td className="py-3 px-2 text-slate-700 font-medium text-center">
                            {m.total_hari}
                          </td>

                          {/* Hadir */}
                          <td className="py-3 px-2 text-slate-700 font-medium text-center">
                            {m.total_hadir}
                          </td>

                          {/* Total Kehadiran */}
                          <td className="py-3 px-2 text-slate-700 font-semibold text-center">
                            {m.total_kehadiran}
                          </td>

                          {/* Lokasi Kerja */}
                          <td className="py-3 px-2 text-slate-600 truncate" title={locName}>
                            {locName}
                          </td>

                          {/* Detail Eye */}
                          <td className="py-3 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => openMonthlyDetail(m)}
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                              title="Lihat Kalender Bulanan"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              {/* Footer Rekap */}
              <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div>Menampilkan {monthlyRecords.length} baris data pegawai ({formattedMonthLabel})</div>
              </div>
            </div>
          ) : (
            /* TABEL USULAN KOREKSI KEHADIRAN (Opsi A) */
            <div className="w-full overflow-x-auto">
              <table className="w-full border-collapse text-left min-w-[820px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500 tracking-wider">
                    <th className="py-3 px-4 w-[20%]">Karyawan & Tanggal</th>
                    <th className="py-3 px-3 w-[16%]">Pengusul</th>
                    <th className="py-3 px-3 w-[22%]">Perubahan Status</th>
                    <th className="py-3 px-3 w-[20%]">Alasan Usulan</th>
                    <th className="py-3 px-3 w-[11%]">Status</th>
                    <th className="py-3 px-4 w-[11%] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        Memuat daftar usulan koreksi...
                      </td>
                    </tr>
                  ) : correctionRequests.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        Belum ada usulan koreksi kehadiran untuk filter ini.
                      </td>
                    </tr>
                  ) : (
                    correctionRequests.map((c) => {
                      const emp = c.attendance?.user;
                      const attDate = c.attendance?.date
                        ? new Date(c.attendance.date).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '-';
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/70 transition align-top">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{emp?.name || '-'}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{emp?.employee_id || '-'}</div>
                            <div className="text-[11px] text-blue-600 font-medium mt-0.5">{attDate}</div>
                          </td>

                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-800">{c.corrected_by_user?.name || '-'}</div>
                            <div className="text-[11px] text-slate-400">{emp?.division?.name || '-'}</div>
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {getStatusBadge(c.old_status)}
                              <span className="text-slate-400 font-bold">➔</span>
                              {getStatusBadge(c.new_status)}
                            </div>
                          </td>

                          <td className="py-3 px-3 text-slate-600 leading-relaxed">
                            <p>{c.reason}</p>
                            {c.status === 'ditolak' && c.rejection_reason && (
                              <p className="text-[11px] text-rose-600 font-medium mt-1">
                                Alasan tolak: {c.rejection_reason}
                              </p>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            {c.status === 'menunggu' ? (
                              <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                Menunggu
                              </span>
                            ) : c.status === 'disetujui' ? (
                              <div>
                                <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Disetujui
                                </span>
                                {c.approver?.name && (
                                  <div className="text-[10px] text-slate-400 mt-0.5">oleh {c.approver.name}</div>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                  Ditolak
                                </span>
                                {c.approver?.name && (
                                  <div className="text-[10px] text-slate-400 mt-0.5">oleh {c.approver.name}</div>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {canApproveCorrection ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCorrection(c);
                                  setApprovalError(null);
                                  setCorrectionDetailOpen(true);
                                }}
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                title="Detail Koreksi"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                            ) : c.status === 'menunggu' && c.corrected_by === user?.id ? (
                              <button
                                type="button"
                                disabled={cancellingCorrection}
                                onClick={() => handleCancelCorrection(c.id)}
                                className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                              >
                                {cancellingCorrection ? 'Membatalkan...' : 'Batalkan'}
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {c.status === 'menunggu' ? 'Menunggu Admin' : 'Selesai'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div>
                  Menampilkan {correctionRequests.length} dari total {correctionPagination.total} usulan koreksi
                </div>
                {correctionPagination.last_page > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={correctionPagination.current_page <= 1}
                      onClick={() => fetchCorrectionRequests(correctionPagination.current_page - 1, true)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                    >
                      ‹
                    </button>
                    <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-blue-600 text-white font-medium">
                      {correctionPagination.current_page}
                    </span>
                    <button
                      type="button"
                      disabled={correctionPagination.current_page >= correctionPagination.last_page}
                      onClick={() => fetchCorrectionRequests(correctionPagination.current_page + 1, true)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* MODAL DETAIL KEHADIRAN HARIAN (Detail_Kehadiran_Harian)  */}
        {/* ======================================================== */}
        {detailModalOpen && selectedAttendance && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">Detail Kehadiran</h3>
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 space-y-5 text-xs">
                {/* Banner Peringatan jika Mencurigakan */}
                {selectedAttendance.is_suspicious && (
                  <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 flex items-start gap-2.5">
                    <span className="text-base text-amber-600 shrink-0">⚠️</span>
                    <div>
                      <span className="font-bold text-xs block text-amber-900">Indikasi Presensi Mencurigakan</span>
                      <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                        {selectedAttendance.suspicious_reason || 'Lokasi titik GPS berada di luar radius aman kantor (>100m) atau akurasi GPS terlalu rendah (>100m).'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Header Info & Titik GPS Card */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                  {/* Kiri: Nama, Status & Foto */}
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Karyawan</span>
                    <h4 className="text-base font-bold text-slate-900 leading-tight">
                      {selectedAttendance.user?.name}
                    </h4>
                    <span className="text-xs font-mono text-slate-500 block mb-2">
                      {selectedAttendance.user?.employee_id}
                    </span>
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      {getStatusBadge(selectedAttendance.status)}
                      {selectedAttendance.status === 'cuti' && selectedAttendance.leave_type_name && (
                        <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          {selectedAttendance.leave_type_name}
                        </span>
                      )}
                      {selectedAttendance.is_suspicious && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          <span>⚠️ Mencurigakan</span>
                        </span>
                      )}
                    </div>

                    {/* Foto Swafoto jika tersedia */}
                    {(selectedAttendance.checkin_photo_url || selectedAttendance.checkin_photo_path) && (
                      <div className="mt-2">
                        <span className="text-[11px] text-slate-400 font-medium block mb-1">Foto Swafoto Masuk</span>
                        <div className="w-24 h-24 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shadow-2xs">
                          <img
                            src={
                              selectedAttendance.checkin_photo_url
                                ? (selectedAttendance.checkin_photo_url.startsWith('http://localhost/') && !selectedAttendance.checkin_photo_url.startsWith('http://localhost:8000/')
                                    ? selectedAttendance.checkin_photo_url.replace('http://localhost/', 'http://localhost:8000/')
                                    : selectedAttendance.checkin_photo_url)
                                : `http://localhost:8000/storage/${selectedAttendance.checkin_photo_path}`
                            }
                            alt="Foto Swafoto"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Kanan: Titik GPS Card */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <span className="text-[11px] font-semibold text-slate-700 block">Titik GPS & Akurasi</span>
                    <div className="w-full bg-white border border-slate-200 rounded-lg p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Jarak Presensi:</span>
                        <strong className={selectedAttendance.checkin_distance_m > 100 ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                          {selectedAttendance.checkin_distance_m !== null ? `${selectedAttendance.checkin_distance_m} meter` : '-'}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Akurasi GPS:</span>
                        <strong className={selectedAttendance.checkin_accuracy_m > 100 ? 'text-amber-700 font-bold' : 'text-slate-700'}>
                          {selectedAttendance.checkin_accuracy_m !== null ? `±${selectedAttendance.checkin_accuracy_m} meter` : '-'}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Batas Kantor:</span>
                        <span className="text-slate-600 font-medium">100 meter</span>
                      </div>
                    </div>
                    {selectedAttendance.checkin_latitude && (
                      <a
                        href={`https://www.google.com/maps?q=${selectedAttendance.checkin_latitude},${selectedAttendance.checkin_longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block w-full py-1.5 text-center text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition border border-blue-200"
                      >
                        Buka Google Maps
                      </a>
                    )}
                  </div>
                </div>

                {/* Grid 2-Kolom Informasi Presensi */}
                <div className="grid grid-cols-2 gap-y-3.5 gap-x-6 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Divisi</span>
                    <span className="font-semibold text-slate-800">
                      {selectedAttendance.user?.division?.name || 'Supplier'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Shift</span>
                    <span className="font-semibold text-slate-800">
                      {selectedAttendance.shift?.name || 'Pagi'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Lokasi Kerja</span>
                    <span className="font-semibold text-slate-800">
                      {selectedAttendance.user?.office_location?.name || 'Kantor Pusat'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Koordinat</span>
                    <span className="font-mono text-slate-800">
                      {selectedAttendance.checkin_latitude
                        ? `${selectedAttendance.checkin_latitude}, ${selectedAttendance.checkin_longitude}`
                        : '-6.944323, 107.663327'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Presensi Manual</span>
                    <span className="font-semibold text-slate-800">
                      {selectedAttendance.is_manual ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Absen Pulang</span>
                    <span className="font-semibold text-slate-800 capitalize">
                      {selectedAttendance.checkout_status === 'sudah' ? 'Sudah' : 'Belum'}
                    </span>
                  </div>

                  {selectedAttendance.status === 'cuti' && (
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">Keterangan Cuti</span>
                      <span className="font-semibold text-slate-800">
                        {selectedAttendance.leave_type_name || 'Cuti Tahunan'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Footer Buttons */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDetailModalOpen(false)}
                    className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium transition"
                  >
                    Batal
                  </button>
                  {(() => {
                    const pendingCorrection = selectedAttendance.corrections?.find((c) => c.status === 'menunggu');
                    if (isAtasan && pendingCorrection) {
                      return (
                        <button
                          type="button"
                          disabled={cancellingCorrection}
                          onClick={() => handleCancelCorrection(pendingCorrection.id)}
                          className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          {cancellingCorrection ? 'Membatalkan...' : 'Batalkan Pengajuan'}
                        </button>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={() => openCorrection(selectedAttendance)}
                        className="px-4 py-2 bg-[#0070ba] hover:bg-[#005ea6] text-white rounded-xl text-xs font-semibold transition shadow-2xs cursor-pointer"
                      >
                        {isAtasan ? 'Ajukan Koreksi' : 'Koreksi Kehadiran'}
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL KOREKSI KEHADIRAN (Koreksi_Kehadiran.jpg)          */}
        {/* ======================================================== */}
        {correctionModalOpen && selectedAttendance && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">
                  {isAtasan ? 'Ajukan Usulan Koreksi Kehadiran' : 'Koreksi Kehadiran'}
                </h3>
                <button
                  type="button"
                  onClick={() => setCorrectionModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCorrectionSubmit} className="p-6 space-y-4 text-xs">
                {isAtasan && (
                  <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-[11px] leading-relaxed">
                    Usulan koreksi akan dikirim ke Admin/Super Admin. Status kehadiran pegawai belum berubah sebelum disetujui.
                  </div>
                )}
                {correctionError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs">
                    {correctionError}
                  </div>
                )}

                {/* Header Karyawan */}
                <div className="pb-3 border-b border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium block">Karyawan</span>
                  <h4 className="text-base font-bold text-slate-900 leading-tight">
                    {selectedAttendance.user?.name}
                  </h4>
                  <span className="text-xs font-mono text-slate-500 block mb-2">
                    {selectedAttendance.user?.employee_id}
                  </span>
                  <div>{getStatusBadge(selectedAttendance.status)}</div>
                </div>

                {/* Dropdown Status & Absen Pulang */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={correctionForm.status}
                      onChange={(e) => setCorrectionForm({ ...correctionForm, status: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="hadir">Tepat Waktu</option>
                      <option value="telat">Terlambat</option>
                      <option value="alpha">Alpha</option>
                      <option value="sakit">Sakit</option>
                      <option value="cuti">Cuti</option>
                      <option value="dinas">Dinas</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Absen Pulang</label>
                    <select
                      value={correctionForm.checkout_status}
                      onChange={(e) => setCorrectionForm({ ...correctionForm, checkout_status: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="sudah">Sudah</option>
                      <option value="belum">Belum</option>
                      <option value="-">-</option>
                    </select>
                  </div>
                </div>

                {/* Input Jam Masuk & Jam Pulang (Hanya saat Tepat Waktu / Terlambat) */}
                {['hadir', 'telat'].includes(correctionForm.status) && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Jam Masuk {correctionForm.status === 'telat' && <span className="text-rose-500">*</span>}
                      </label>
                      <input
                        type="time"
                        required={correctionForm.status === 'telat'}
                        value={correctionForm.check_in_time}
                        onChange={(e) => setCorrectionForm({ ...correctionForm, check_in_time: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Jam Pulang</label>
                      <input
                        type="time"
                        value={correctionForm.check_out_time}
                        onChange={(e) =>
                          setCorrectionForm({
                            ...correctionForm,
                            check_out_time: e.target.value,
                            checkout_status: e.target.value ? 'sudah' : correctionForm.checkout_status,
                          })
                        }
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>
                )}

                {/* Alasan Koreksi */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Alasan Koreksi</label>
                  <textarea
                    rows="3"
                    required
                    placeholder="Tuliskan alasan koreksi status kehadiran pegawai..."
                    value={correctionForm.reason}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* Footer Buttons */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCorrectionModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-medium transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={correctionSubmitting}
                    className="px-5 py-2 bg-[#0070ba] hover:bg-[#005ea6] text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                  >
                    {correctionSubmitting ? 'Mengirim...' : isAtasan ? 'Ajukan Koreksi' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL DETAIL KEHADIRAN BULANAN (Detail_Kehadiran_Bulanan)*/}
        {/* ======================================================== */}
        {monthlyDetailOpen && selectedMonthlyUser && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">Detail Kehadiran</h3>
                <button
                  type="button"
                  onClick={() => setMonthlyDetailOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 space-y-4 text-xs">
                {/* Header Info Karyawan */}
                <div className="pb-3 border-b border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium block">Karyawan</span>
                  <h4 className="text-base font-bold text-slate-900 leading-tight">
                    {selectedMonthlyUser.name}
                  </h4>
                  <div className="grid grid-cols-2 gap-y-2 gap-x-4 mt-2">
                    <div>
                      <span className="text-[11px] text-slate-400 block">NIK</span>
                      <span className="font-mono text-slate-700">{selectedMonthlyUser.employee_id}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">Divisi</span>
                      <span className="font-semibold text-slate-700">{selectedMonthlyUser.division_name}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">Koordinat</span>
                      <span className="font-mono text-slate-700">-6.944323, 107.663327</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">Lokasi Kerja</span>
                      <span className="font-semibold text-slate-700">{selectedMonthlyUser.office_location_name}</span>
                    </div>
                  </div>
                </div>

                {/* Sub-judul Kalender */}
                <div>
                  <h5 className="font-bold text-slate-900 text-sm">Riwayat {formattedMonthLabel}</h5>
                </div>

                {/* Grid Kalender 7 Hari Seminggu */}
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                  {/* Header Nama Hari */}
                  <div className="grid grid-cols-7 gap-1 text-center font-semibold text-[11px] text-slate-500 pb-2 mb-1 border-b border-slate-200">
                    <div>Senin</div>
                    <div>Selasa</div>
                    <div>Rabu</div>
                    <div>Kamis</div>
                    <div>Jumat</div>
                    <div>Sabtu</div>
                    <div>Minggu</div>
                  </div>

                  {/* Day Cells */}
                  {calendarLoading ? (
                    <div className="py-12 text-center text-slate-400">Memuat riwayat hari...</div>
                  ) : (
                    <div className="grid grid-cols-7 gap-1">
                      {calendarCells.map((cell, idx) => {
                        if (!cell.day) {
                          return <div key={`empty-${idx}`} className="h-12 bg-transparent" />;
                        }

                        const hasAttendance = ['hadir', 'telat', 'belum_absen', 'alpha', 'alpa', 'sakit', 'cuti', 'dinas'].includes(cell.status);

                        let dotColor = '';
                        let statusText = cell.shiftName || 'Shift Pagi';

                        if (cell.status === 'hadir') {
                          dotColor = 'bg-emerald-500';
                          statusText = cell.shiftName || 'Shift Pagi';
                        } else if (cell.status === 'telat') {
                          dotColor = 'bg-amber-500';
                          statusText = cell.shiftName || 'Shift Pagi';
                        } else if (cell.status === 'belum_absen') {
                          dotColor = 'bg-slate-400';
                          statusText = 'Belum Absen';
                        } else if (cell.status === 'alpha' || cell.status === 'alpa') {
                          dotColor = 'bg-rose-500';
                          statusText = 'Alpha';
                        } else if (cell.status === 'sakit') {
                          dotColor = 'bg-purple-500';
                          statusText = 'Sakit';
                        } else if (cell.status === 'cuti') {
                          dotColor = 'bg-blue-500';
                          statusText = 'Cuti';
                        } else if (cell.status === 'dinas') {
                          dotColor = 'bg-cyan-500';
                          statusText = 'Dinas';
                        }

                        const isMutedDay = cell.status === 'libur' || cell.status === 'belum_bergabung' || cell.status === 'belum_berjalan';

                        return (
                          <div
                            key={cell.date || idx}
                            className={`h-12 border border-slate-200 rounded-lg p-1 flex flex-col justify-between ${
                              isMutedDay ? 'bg-slate-100/60' : 'bg-white shadow-2xs'
                            }`}
                          >
                            <span className={`text-[11px] font-semibold ${isMutedDay ? 'text-slate-400' : 'text-slate-700'}`}>
                              {cell.day}
                            </span>
                            {hasAttendance && (
                              <div className="flex items-center gap-1 text-[9px] text-slate-500 truncate">
                                <span className={`w-1.5 h-1.5 rounded-full ${dotColor} shrink-0`} />
                                <span className="truncate">{statusText}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Legend Keterangan Warna */}
                  <div className="pt-3 mt-2 border-t border-slate-200 flex flex-wrap items-center justify-center gap-3 text-[10px] text-slate-600">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Tepat Waktu</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span>Terlambat</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      <span>Alpha</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-purple-500" />
                      <span>Sakit</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                      <span>Cuti</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-cyan-500" />
                      <span>Dinas</span>
                    </div>
                  </div>
                </div>

                {/* Footer Button */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setMonthlyDetailOpen(false)}
                    className="px-5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium transition"
                  >
                    Batal
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL DETAIL USULAN KOREKSI (KHUSUS ADMIN/SUPER ADMIN) */}
        {correctionDetailOpen && selectedCorrection && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">Detail Koreksi</h3>
                <button
                  type="button"
                  onClick={() => setCorrectionDetailOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 space-y-4 text-xs">
                <div className="pb-3 border-b border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium block">Karyawan</span>
                  <h4 className="text-base font-bold text-slate-900 leading-tight">
                    {selectedCorrection.attendance?.user?.name || '-'}
                  </h4>
                  <span className="text-xs font-mono text-slate-500 block mt-0.5">
                    {selectedCorrection.attendance?.user?.employee_id || '-'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Tanggal Presensi</span>
                    <span className="font-semibold text-slate-800">
                      {selectedCorrection.attendance?.date
                        ? new Date(selectedCorrection.attendance.date).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Pengusul</span>
                    <span className="font-semibold text-slate-800">
                      {selectedCorrection.corrected_by_user?.name || '-'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Masuk</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {['hadir', 'telat'].includes(selectedCorrection.new_status)
                        ? formatTimeHHmm(
                            selectedCorrection.new_checked_in_at ?? selectedCorrection.attendance?.checked_in_at
                          )
                        : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Pulang</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {['hadir', 'telat'].includes(selectedCorrection.new_status)
                        ? formatTimeHHmm(
                            selectedCorrection.new_checked_out_at ?? selectedCorrection.attendance?.checked_out_at
                          )
                        : '-'}
                    </span>
                  </div>

                  <div className="col-span-2">
                    <span className="text-[11px] text-slate-400 block mb-1">Perubahan Status</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {getStatusBadge(selectedCorrection.old_status)}
                      <span className="text-slate-400 font-bold">➔</span>
                      {getStatusBadge(selectedCorrection.new_status)}
                    </div>
                  </div>

                  <div className="col-span-2">
                    <span className="text-[11px] text-slate-400 block mb-0.5">Alasan Usulan</span>
                    <p className="text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      {selectedCorrection.reason || '-'}
                    </p>
                  </div>

                  {selectedCorrection.status === 'ditolak' && selectedCorrection.rejection_reason && (
                    <div className="col-span-2">
                      <span className="text-[11px] text-rose-500 block mb-0.5">Alasan Penolakan</span>
                      <p className="text-rose-700 bg-rose-50 p-2.5 rounded-xl border border-rose-100">
                        {selectedCorrection.rejection_reason}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCorrectionDetailOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl font-medium cursor-pointer"
                  >
                    Tutup
                  </button>
                  {selectedCorrection.status === 'menunggu' && canApproveCorrection && (
                    <>
                      <button
                        type="button"
                        disabled={approvalSubmitting}
                        onClick={() => {
                          setCorrectionDetailOpen(false);
                          setRejectionReason('');
                          setApprovalError(null);
                          setRejectModalOpen(true);
                        }}
                        className="px-4 py-2 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-xl font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        disabled={approvalSubmitting}
                        onClick={() => handleCorrectionApproval(selectedCorrection, 'disetujui')}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        {approvalSubmitting ? 'Memproses...' : 'Setujui'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL TOLAK USULAN KOREKSI (KHUSUS ADMIN/SUPER ADMIN) */}
        {rejectModalOpen && selectedCorrection && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">Tolak Usulan Koreksi</h3>
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCorrectionApproval(selectedCorrection, 'ditolak', rejectionReason);
                }}
                className="p-6 space-y-4 text-xs"
              >
                {approvalError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl">
                    {approvalError}
                  </div>
                )}
                <p className="text-slate-600">
                  Anda menolak usulan koreksi untuk{' '}
                  <strong className="text-slate-900">{selectedCorrection.attendance?.user?.name}</strong> (diajukan oleh{' '}
                  {selectedCorrection.corrected_by_user?.name}).
                </p>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Alasan Penolakan</label>
                  <textarea
                    rows="3"
                    required
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Tuliskan alasan penolakan usulan koreksi..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectModalOpen(false)}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl font-medium"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={approvalSubmitting}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {approvalSubmitting ? 'Memproses...' : 'Konfirmasi Tolak'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default AttendancePage;
