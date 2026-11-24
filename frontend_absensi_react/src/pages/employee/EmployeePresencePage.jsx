import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { presenceService } from '../../api/presenceService';
import PresenceHomeTab from './components/PresenceHomeTab';
import PresenceCameraTab from './components/PresenceCameraTab';

export default function EmployeePresencePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // 5 Tab: 'home', 'history', 'camera', 'leave', 'profile'
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [todayData, setTodayData] = useState(null);

  // Modal Presensi Manual (Opsi A) & Maklumat
  const [showManualModal, setShowManualModal] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'announcement'
  const [manualType, setManualType] = useState('masuk');
  const [manualReason, setManualReason] = useState('Kamera Bermasalah');
  const [manualNote, setManualNote] = useState('');
  const [manualSuccessMsg, setManualSuccessMsg] = useState(null);

  // Fetch data presensi hari ini
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await presenceService.getTodayData();
      if (res.status === 'success') {
        setTodayData(res.data);
      }
    } catch (err) {
      console.error('Gagal mengambil data presensi hari ini:', err);
      setError('Gagal memuat data presensi. Periksa koneksi internet Anda.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Handler Kirim Presensi Manual
  const handleSubmitManualPresence = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      await presenceService.submitManual({
        type: manualType,
        reason: manualReason,
        notes: manualNote,
      });
      setManualSuccessMsg('Pengajuan presensi manual berhasil dikirim. Menunggu verifikasi atasan langsung.');
      setTimeout(() => {
        setShowManualModal(false);
        setManualSuccessMsg(null);
        fetchDashboardData();
      }, 1500);
    } catch (err) {
      console.error('Manual presence error:', err);
      const msg = err.response?.data?.message || 'Gagal mengirim pengajuan manual.';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center sm:py-6">
      {/* Container Layar Ponsel Responsif (Bersih tanpa bingkai fisik ponsel) */}
      <div className="w-full max-w-md bg-white sm:rounded-3xl sm:shadow-xl border-x sm:border border-slate-200/90 flex flex-col min-h-screen relative pb-20 overflow-hidden">
        
        {/* Loading Spinner */}
        {loading && !todayData ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50 min-h-[450px]">
            <div className="w-10 h-10 border-3 border-blue-200 border-t-[#2563eb] rounded-full animate-spin mb-3" />
            <p className="text-xs font-semibold text-slate-600">Memuat data presensi...</p>
          </div>
        ) : error && !todayData ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-slate-50 min-h-[450px]">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <p className="text-xs text-rose-600 font-medium mb-3">{error}</p>
            <button
              type="button"
              onClick={fetchDashboardData}
              className="px-4 py-2 bg-[#2563eb] text-white text-xs font-semibold rounded-xl shadow-xs"
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          <>
            {/* 1. TAB BERANDA (TAMPILAN SESUAI GAMBAR BERANDA_PRESENSI_MOBILE.PNG) */}
            {activeTab === 'home' && (
              <PresenceHomeTab
                userData={todayData?.user || user}
                todayData={todayData}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onOpenManualModal={() => setShowManualModal(true)}
                onOpenActionModal={(type) => setActiveModal(type)}
              />
            )}

            {/* TAB KAMERA & GEOFENCING (LANGKAH 2) */}
            {activeTab === 'camera' && (
              <PresenceCameraTab
                userData={todayData?.user || user}
                todayData={todayData}
                onClose={() => setActiveTab('home')}
                onSuccessPresence={() => {
                  fetchDashboardData();
                  setActiveTab('home');
                }}
                onOpenManualModal={() => {
                  setShowManualModal(true);
                }}
              />
            )}

            {/* 2. TAB RIWAYAT (SESUAI MOCKUP RIWAYAT_PRESENSI_MOBILE.PNG) */}
            {activeTab === 'history' && (
              <div className="flex-1 flex flex-col bg-slate-50 p-4 pb-8">
                {/* Header Bulan */}
                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs text-center mb-3">
                  <div className="flex items-center justify-between">
                    <button type="button" className="p-1 text-slate-400 hover:text-slate-700">‹</button>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">November 2026</h2>
                      <p className="text-[11px] text-slate-400">Rekapitulasi Bulanan Pegawai</p>
                    </div>
                    <button type="button" className="p-1 text-slate-400 hover:text-slate-700">›</button>
                  </div>
                </div>

                {/* Ringkasan Status */}
                <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-2xs mb-3">
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /><span>Hadir: <strong>18</strong></span></div>
                    <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" /><span>Telat: <strong>2</strong></span></div>
                    <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500" /><span>Alpha: <strong>0</strong></span></div>
                    <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-purple-500" /><span>Sakit: <strong>1</strong></span></div>
                    <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500" /><span>Cuti: <strong>1</strong></span></div>
                    <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-teal-500" /><span>Dinas: <strong>1</strong></span></div>
                  </div>
                </div>

                {/* Kalender Presensi */}
                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs text-center">
                  <div className="grid grid-cols-7 gap-1 text-[11px] font-semibold text-slate-500 mb-2">
                    <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 text-xs font-semibold text-slate-700">
                    <span className="p-2 text-slate-300"></span>
                    <span className="p-2 text-slate-300"></span>
                    <span className="p-2 text-slate-300"></span>
                    <span className="p-2 text-slate-300"></span>
                    <span className="p-2 text-slate-300"></span>
                    <span className="p-2 text-slate-300"></span>
                    <span className="p-2 flex flex-col items-center">1<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">2<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">3<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">4<span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">5<span className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">6<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 text-slate-300 bg-slate-50 rounded-lg">7</span>
                    <span className="p-2 text-slate-300 bg-slate-50 rounded-lg">8</span>
                    <span className="p-2 flex flex-col items-center">9<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">10<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">11<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">12<span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">13<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 text-slate-300 bg-slate-50 rounded-lg">14</span>
                    <span className="p-2 text-slate-300 bg-slate-50 rounded-lg">15</span>
                    <span className="p-2 flex flex-col items-center">16<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">17<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">18<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">19<span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-0.5" /></span>
                    <span className="p-2 flex flex-col items-center">20<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2 text-slate-300 bg-slate-50 rounded-lg">21</span>
                    <span className="p-2 text-slate-300 bg-slate-50 rounded-lg">22</span>
                    <span className="p-2 flex flex-col items-center bg-blue-50 border border-blue-600 rounded-xl font-bold text-blue-700">23<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" /></span>
                    <span className="p-2">24</span><span className="p-2">25</span><span className="p-2">26</span><span className="p-2">27</span><span className="p-2 text-slate-300 bg-slate-50 rounded-lg">28</span><span className="p-2 text-slate-300 bg-slate-50 rounded-lg">29</span>
                    <span className="p-2">30</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-4">
                    Ketuk tanggal pada kalender untuk melihat rincian jam check-in, foto selfie, dan titik GPS.
                  </p>
                </div>
              </div>
            )}

            {/* 3. TAB PENGAJUAN (SESUAI MOCKUP PENGAJUAN_KARYAWAN_MOBILE.PNG) */}
            {activeTab === 'leave' && (
              <div className="flex-1 flex flex-col bg-slate-50 p-4 pb-8">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                  <h2 className="text-base font-bold text-slate-800">Pengajuan Izin Pegawai</h2>
                  <button
                    type="button"
                    onClick={() => navigate('/admin/pengajuan')}
                    className="text-xs font-semibold text-[#2563eb]"
                  >
                    + Form Baru
                  </button>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs mb-4">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                    Kuota Hak Cuti Tahunan
                  </h3>
                  <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                    <span>Terpakai: 2 Hari</span>
                    <span className="font-bold text-blue-600">Sisa: 10 Hari</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="w-5/6 h-full bg-blue-600 rounded-full" />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Daftar Pengajuan Terakhir
                  </h3>
                  <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-2xs flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800">Izin Sakit Rawat Jalan</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">05 Nov 2026 (1 Hari)</div>
                    </div>
                    <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                      Disetujui
                    </span>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-2xs flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800">Tugas Dinas Lapangan</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">12 Nov 2026 (1 Hari)</div>
                    </div>
                    <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                      Disetujui
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 4. TAB PROFIL (SESUAI MOCKUP HALAMAN_PROFILE_MOBILE.PNG) */}
            {activeTab === 'profile' && (
              <div className="flex-1 flex flex-col bg-slate-50 p-4 pb-8">
                {/* Header Profil */}
                <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-2xs text-center mb-3">
                  <div className="w-16 h-16 rounded-full bg-[#1e40af] text-white font-bold text-xl flex items-center justify-center mx-auto mb-2 shadow-sm">
                    {user?.name?.slice(0, 2).toUpperCase() || 'EF'}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">{user?.name || 'Enzo Ferarri'}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    NIK: {user?.employee_id || '010926021'} • {user?.division?.name || 'Supplier & Logistik'}
                  </p>
                  <div className="mt-2.5 flex justify-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      Karyawan Tetap
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Aktif
                    </span>
                  </div>
                </div>

                {/* Kuota Cuti Card */}
                <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm mb-3">
                  <div className="flex justify-between items-center text-xs mb-2">
                    <span className="text-slate-300">Hak Cuti Tahunan</span>
                    <span className="font-bold text-cyan-400">10 Hari Tersisa</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
                    <div className="w-4/5 h-full bg-cyan-400 rounded-full" />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1.5">
                    <span>Terpakai: 2 Hari</span>
                    <span>Total Kuota: 12 Hari</span>
                  </div>
                </div>

                {/* Detail Pegawai Card */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-2xs divide-y divide-slate-100 text-xs text-slate-700 mb-3">
                  <div className="p-3 flex justify-between">
                    <span className="text-slate-500">Lokasi Kerja</span>
                    <span className="font-semibold text-slate-900">{user?.office_location?.name || 'Kantor Pusat Jakarta'}</span>
                  </div>
                  <div className="p-3 flex justify-between">
                    <span className="text-slate-500">Shift Kerja</span>
                    <span className="font-semibold text-slate-900">Reguler (08:00 - 17:00)</span>
                  </div>
                  <div className="p-3 flex justify-between">
                    <span className="text-slate-500">Atasan Langsung</span>
                    <span className="font-semibold text-slate-900">Bambang S. (Kepala Divisi)</span>
                  </div>
                  <div className="p-3 flex justify-between">
                    <span className="text-slate-500">Tanggal Bergabung</span>
                    <span className="font-semibold text-slate-900">01 September 2025</span>
                  </div>
                </div>

                {/* Aksi Akun */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-2xs divide-y divide-slate-100 text-xs">
                  <button
                    type="button"
                    onClick={() => navigate('/change-password')}
                    className="w-full p-3 flex justify-between items-center text-slate-700 hover:bg-slate-50 text-left"
                  >
                    <span className="font-semibold">Ganti Kata Sandi</span>
                    <span>›</span>
                  </button>
                  <div className="p-3 flex justify-between text-slate-500">
                    <span>Versi Sistem</span>
                    <span>v2.0.4 (PWA)</span>
                  </div>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full p-3 flex justify-between items-center text-rose-600 hover:bg-rose-50 text-left font-semibold"
                  >
                    <span>Keluar Akun</span>
                    <span>›</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* 5-ITEM BOTTOM NAVIGATION BAR DENGAN TOMBOL FLOATING KAMERA TENGAH (SESUAI MOCKUP) */}
        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-slate-200/90 py-1.5 px-3 flex justify-between items-center z-40 shadow-lg">
          {/* 1. Beranda */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`flex flex-col items-center justify-center py-1 w-14 transition-colors ${
              activeTab === 'home'
                ? 'text-[#2563eb] font-bold'
                : 'text-slate-500 hover:text-slate-700 font-medium'
            }`}
          >
            <svg className="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={activeTab === 'home' ? '2.4' : '1.8'} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span className="text-[10px] leading-tight">Beranda</span>
          </button>

          {/* 2. Riwayat */}
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center justify-center py-1 w-14 transition-colors ${
              activeTab === 'history'
                ? 'text-[#2563eb] font-bold'
                : 'text-slate-500 hover:text-slate-700 font-medium'
            }`}
          >
            <svg className="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={activeTab === 'history' ? '2.4' : '1.8'} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-[10px] leading-tight">Riwayat</span>
          </button>

          {/* 3. TOMBOL TENGAH FLOATING ELEVATED KAMERA (ACTION BUTTON UTAMA) */}
          <div className="flex flex-col items-center justify-center -mt-6">
            <button
              type="button"
              onClick={() => setActiveTab('camera')}
              title="Ambil Swafoto & Presensi"
              className="w-13 h-13 rounded-full bg-gradient-to-tr from-[#1d4ed8] to-[#2563eb] hover:from-blue-700 hover:to-blue-800 text-white flex items-center justify-center shadow-lg shadow-blue-500/40 border-4 border-white active:scale-95 transition-all cursor-pointer"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          </div>

          {/* 4. Pengajuan */}
          <button
            type="button"
            onClick={() => setActiveTab('leave')}
            className={`flex flex-col items-center justify-center py-1 w-14 transition-colors ${
              activeTab === 'leave'
                ? 'text-[#2563eb] font-bold'
                : 'text-slate-500 hover:text-slate-700 font-medium'
            }`}
          >
            <svg className="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={activeTab === 'leave' ? '2.4' : '1.8'} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="text-[10px] leading-tight">Pengajuan</span>
          </button>

          {/* 5. Profil */}
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex flex-col items-center justify-center py-1 w-14 transition-colors ${
              activeTab === 'profile'
                ? 'text-[#2563eb] font-bold'
                : 'text-slate-500 hover:text-slate-700 font-medium'
            }`}
          >
            <svg className="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={activeTab === 'profile' ? '2.4' : '1.8'} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-[10px] leading-tight">Profil</span>
          </button>
        </div>

        {/* MODAL PRESENSI MANUAL JALUR DARURAT (OPSI A YANG TELAH DISETUJUI) */}
        {showManualModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in slide-in-from-bottom duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-amber-500 text-lg">⚠️</span>
                  <h3 className="text-sm font-bold text-slate-800">
                    Pengajuan Presensi Manual
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {manualSuccessMsg ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium text-center">
                  {manualSuccessMsg}
                </div>
              ) : (
                <form onSubmit={handleSubmitManualPresence} className="space-y-3 text-xs">
                  {/* Warning Box Kuota Darurat */}
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span>Jalur Darurat (Maks. 2x / Bulan)</span>
                      <span className="bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full text-[10px]">Kuota: 1/2 Terpakai</span>
                    </div>
                    <p className="text-amber-700">
                      Pengajuan ini memerlukan verifikasi dan persetujuan langsung dari atasan Anda di Dashboard agar absensi diakui sah.
                    </p>
                  </div>

                  {/* Jenis Presensi */}
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Jenis Presensi</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setManualType('masuk')}
                        className={`py-2 px-3 rounded-xl border text-center font-bold transition-colors ${
                          manualType === 'masuk'
                            ? 'bg-blue-50 border-blue-600 text-blue-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Presensi Masuk
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualType('pulang')}
                        className={`py-2 px-3 rounded-xl border text-center font-bold transition-colors ${
                          manualType === 'pulang'
                            ? 'bg-blue-50 border-blue-600 text-blue-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        Presensi Pulang
                      </button>
                    </div>
                  </div>

                  {/* Alasan Utama */}
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Kendala yang Dialami</label>
                    <select
                      value={manualReason}
                      onChange={(e) => setManualReason(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-blue-600"
                    >
                      <option value="Kamera Bermasalah">Kamera Bermasalah / Izin Kamera Ditolak</option>
                      <option value="GPS Tidak Akurat">GPS / Geolocation Tidak Akurat</option>
                      <option value="Kendala Jaringan / Teknis">Kendala Jaringan / Teknis Aplikasi</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>

                  {/* Keterangan Tambahan */}
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Catatan Keterangan</label>
                    <textarea
                      rows="2"
                      required
                      value={manualNote}
                      onChange={(e) => setManualNote(e.target.value)}
                      placeholder="Jelaskan alasan pengajuan manual secara ringkas..."
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-blue-600"
                    />
                  </div>

                  {/* Tombol Aksi */}
                  <div className="pt-2 flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 px-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-bold rounded-xl shadow-xs"
                    >
                      Kirim Pengajuan ke Atasan
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowManualModal(false)}
                      className="px-4 py-2.5 bg-slate-100 text-slate-700 font-semibold rounded-xl"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* MODAL MAKLUMAT */}
        {activeModal === 'announcement' && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in slide-in-from-bottom duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-800">Papan Maklumat Resmi</h3>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-1">
                <span className="font-bold block">📢 Maklumat Kedinasan Terkini</span>
                <p className="text-amber-800">
                  Seluruh pegawai diharapkan memastikan GPS perangkat aktif dan berada di radius kantor saat melakukan presensi swafoto.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-full py-2.5 bg-[#2563eb] text-white font-semibold rounded-xl text-center text-xs"
              >
                Tutup Maklumat
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
