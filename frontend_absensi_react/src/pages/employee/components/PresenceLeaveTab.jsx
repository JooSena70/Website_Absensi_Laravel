import React, { useState, useEffect, useCallback } from 'react';
import { presenceService } from '../../../api/presenceService';

export default function PresenceLeaveTab({ userData }) {
  // Filter tab: 'all', 'sakit', 'cuti', 'dinas'
  const [filterType, setFilterType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [annualLeaveBalance, setAnnualLeaveBalance] = useState(userData?.annual_leave_balance ?? 10);
  const [error, setError] = useState(null);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [successToast, setSuccessToast] = useState(null);

  // Form Fields
  const todayStr = new Date().toISOString().split('T')[0];
  const [formType, setFormType] = useState('sakit');
  const [leaveTypeName, setLeaveTypeName] = useState('Cuti Tahunan');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [reason, setReason] = useState('');
  const [destination, setDestination] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);

  // Fetch list of user's own leave requests
  const fetchLeaveRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await presenceService.getMyLeaveRequests();
      if (res.status === 'success') {
        setLeaveRequests(res.data || []);
        if (typeof res.annual_leave_balance === 'number') {
          setAnnualLeaveBalance(res.annual_leave_balance);
        }
      }
    } catch (err) {
      console.error('Gagal mengambil daftar pengajuan perizinan:', err);
      setError('Gagal memuat daftar perizinan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaveRequests();
  }, [fetchLeaveRequests]);

  // Filter items locally or by tab
  const filteredList = leaveRequests.filter((item) => {
    if (filterType === 'all') return true;
    return item.type === filterType;
  });

  // Date helper formatting
  const formatIndoDate = (dateString) => {
    if (!dateString) return '-';
    try {
      const d = new Date(dateString);
      return d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  const formatSubmissionDate = (dateString) => {
    if (!dateString) return '-';
    try {
      const d = new Date(dateString);
      return d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
      });
    } catch {
      return dateString;
    }
  };

  // Get readable file name
  const getAttachmentFileName = (path) => {
    if (!path) return '';
    const parts = path.split('/');
    return parts[parts.length - 1];
  };

  // Reset form
  const handleResetForm = () => {
    setFormType('sakit');
    setLeaveTypeName('Cuti Tahunan');
    setStartDate(todayStr);
    setEndDate(todayStr);
    setReason('');
    setDestination('');
    setAttachmentFile(null);
    setFormError(null);
  };

  // Submit Handler
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError(null);

    // Basic frontend validations
    if (!startDate || !endDate) {
      setFormError('Tanggal mulai dan selesai wajib diisi.');
      return;
    }
    if (new Date(startDate) > new Date(endDate)) {
      setFormError('Tanggal selesai tidak boleh sebelum tanggal mulai.');
      return;
    }
    if (!reason.trim()) {
      setFormError('Alasan / keterangan wajib diisi.');
      return;
    }
    const isCutiMelahirkan = formType === 'cuti' && leaveTypeName === 'Cuti Melahirkan';
    if ((formType === 'sakit' || formType === 'dinas' || isCutiMelahirkan) && !attachmentFile) {
      setFormError(
        formType === 'sakit'
          ? 'Pengajuan izin sakit wajib menyertakan surat dokter.'
          : formType === 'dinas'
          ? 'Pengajuan izin dinas wajib menyertakan berkas SPT / Surat Tugas.'
          : 'Pengajuan cuti melahirkan wajib menyertakan surat keterangan dokter.'
      );
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append('type', formType);
      if (formType === 'cuti') {
        formData.append('leave_type_name', leaveTypeName);
      }
      formData.append('start_date', startDate);
      formData.append('end_date', endDate);
      formData.append('reason', reason);
      formData.append('source', 'mobile');

      if (formType === 'dinas' && destination) {
        formData.append('destination', destination);
      }

      if ((formType !== 'cuti' || isCutiMelahirkan) && attachmentFile) {
        formData.append('attachment', attachmentFile);
      }

      await presenceService.createLeaveRequest(formData);

      setSuccessToast('Pengajuan berhasil dikirimkan ke atasan.');
      handleResetForm();
      setShowModal(false);
      fetchLeaveRequests();

      setTimeout(() => {
        setSuccessToast(null);
      }, 3500);
    } catch (err) {
      console.error('Submit leave request error:', err);
      const msg = err.response?.data?.message || 'Gagal mengirim pengajuan. Periksa isian Anda.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50/50 p-4 pb-8 min-h-screen">
      {/* 1. HEADER SECTION (SESUAI PENGAJUAN_KARYAWAN_MOBILE.PNG) */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 mb-3">
        <h1 className="text-lg font-extrabold text-slate-800 tracking-tight">
          Pengajuan Perizinan
        </h1>
        <span className="text-sm font-bold text-blue-600 bg-blue-50/80 px-2.5 py-1 rounded-lg border border-blue-100">
          Kuota Cuti: {annualLeaveBalance} Hari
        </span>
      </div>

      {/* Success Notification Banner */}
      {successToast && (
        <div className="mb-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800 animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <span className="text-sm">✓</span>
            <span className="font-semibold">{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            className="text-emerald-600 hover:text-emerald-800 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. SEGMENTED FILTER BUTTONS (TABS) */}
      <div className="bg-white p-1 rounded-2xl flex items-center justify-between mb-3.5 border border-slate-200/80 shadow-2xs">
        <button
          type="button"
          onClick={() => setFilterType('all')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all text-center cursor-pointer ${
            filterType === 'all'
              ? 'bg-[#2563eb] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 font-semibold'
          }`}
        >
          Semua
        </button>
        <button
          type="button"
          onClick={() => setFilterType('sakit')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all text-center cursor-pointer ${
            filterType === 'sakit'
              ? 'bg-[#2563eb] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 font-semibold'
          }`}
        >
          Sakit
        </button>
        <button
          type="button"
          onClick={() => setFilterType('cuti')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all text-center cursor-pointer ${
            filterType === 'cuti'
              ? 'bg-[#2563eb] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 font-semibold'
          }`}
        >
          Cuti
        </button>
        <button
          type="button"
          onClick={() => setFilterType('dinas')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all text-center cursor-pointer ${
            filterType === 'dinas'
              ? 'bg-[#2563eb] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 font-semibold'
          }`}
        >
          Dinas Luar
        </button>
      </div>

      {/* 3. DASHED ACTION BUTTON (+ AJUKAN BARU) */}
      <button
        type="button"
        onClick={() => {
          handleResetForm();
          setShowModal(true);
        }}
        className="w-full border-2 border-dashed border-blue-400 bg-blue-50/50 hover:bg-blue-50/90 text-blue-700 font-bold py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 active:scale-[0.99] transition shadow-2xs mb-4 cursor-pointer"
      >
        <span className="text-xl leading-none font-bold text-blue-600">+</span>
        <span className="text-xs sm:text-sm tracking-wide">Ajukan Izin</span>
      </button>

      {/* 4. LIST CARD PENGAJUAN */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-100 shadow-2xs">
            <p className="text-xs text-slate-400">Memuat riwayat pengajuan...</p>
          </div>
        ) : error ? (
          <div className="p-6 text-center bg-white rounded-2xl border border-rose-100 shadow-2xs">
            <p className="text-xs text-rose-600 font-medium mb-2">{error}</p>
            <button
              type="button"
              onClick={fetchLeaveRequests}
              className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-xl"
            >
              Coba Lagi
            </button>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-100 shadow-2xs">
            <div className="w-12 h-12 rounded-full bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-xs font-bold text-slate-700">Belum Ada Pengajuan</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-xs mx-auto">
              Tidak ada data pengajuan {filterType !== 'all' ? `kategori ${filterType}` : ''}. Silakan gunakan tombol di atas untuk membuat permohonan baru.
            </p>
          </div>
        ) : (
          filteredList.map((item) => {
            // Badges Config
            let typeLabel = 'Izin Sakit';
            let typeBadgeStyle = 'bg-purple-50 text-purple-700 border-purple-200/80';
            if (item.type === 'cuti') {
              typeLabel = item.leave_type_name || 'Cuti Tahunan';
              typeBadgeStyle = 'bg-blue-50 text-blue-700 border-blue-200/80';
            } else if (item.type === 'dinas') {
              typeLabel = 'Dinas Lapangan';
              typeBadgeStyle = 'bg-cyan-50 text-cyan-700 border-cyan-200/80';
            }

            let statusLabel = 'Menunggu Verifikasi';
            let statusBadgeStyle = 'bg-amber-50 text-amber-700 border-amber-200';
            if (item.status === 'disetujui') {
              statusLabel = item.approver?.name ? 'Disetujui Atasan' : 'Disetujui';
              statusBadgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            } else if (item.status === 'ditolak') {
              statusLabel = 'Ditolak';
              statusBadgeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
            }

            // Date Range Display
            const isSingleDay = item.start_date === item.end_date;
            const dateRangeText = isSingleDay
              ? `${formatIndoDate(item.start_date)} (${item.total_days} Hari)`
              : `${formatIndoDate(item.start_date)} - ${formatIndoDate(item.end_date)} (${item.total_days} Hari)`;

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs space-y-2.5 transition-all hover:border-slate-200"
              >
                {/* Baris 1: Tipe Badge & Status Badge */}
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${typeBadgeStyle}`}>
                    {typeLabel}
                  </span>
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${statusBadgeStyle}`}>
                    {statusLabel}
                  </span>
                </div>

                {/* Baris 2: Rentang Tanggal & Durasi Hari */}
                <div className="text-sm font-extrabold text-slate-800 tracking-tight">
                  {dateRangeText}
                </div>

                {/* Baris 3: Alasan / Keterangan */}
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.reason}
                </p>

                {/* Baris 4: Divider & Metadata Footer */}
                <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                  <div className="truncate max-w-[210px] text-slate-500 font-medium">
                    {item.status === 'disetujui' && item.approver?.name ? (
                      <span>Disetujui oleh: {item.approver.name}</span>
                    ) : item.attachment_path ? (
                      <span className="flex items-center gap-1 text-blue-600">
                        <span>📎</span>
                        <span className="truncate">{getAttachmentFileName(item.attachment_path)}</span>
                      </span>
                    ) : item.status === 'ditolak' && item.rejection_reason ? (
                      <span className="text-rose-600 font-medium">Alasan: {item.rejection_reason}</span>
                    ) : item.type === 'dinas' && item.destination ? (
                      <span>Tujuan: {item.destination}</span>
                    ) : (
                      <span>-</span>
                    )}
                  </div>

                  <span className="text-slate-400 font-medium whitespace-nowrap ml-2">
                    Diajukan {formatSubmissionDate(item.created_at)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 5. BOTTOM SHEET MODAL (SESUAI FORM_PENGAJUAN_KARYAWAN_MOBILE.PNG) */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end justify-center p-0">
          <div className="w-full max-w-md bg-white rounded-t-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in slide-in-from-bottom duration-200 max-h-[92vh] overflow-y-auto">
            {/* Grabber Handle */}
            <div className="w-12 h-1 bg-slate-300 rounded-full mx-auto" />

            {/* Modal Header */}
            <div className="flex items-center justify-between pb-1">
              <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                Buat Permohonan Izin
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setFormError(null);
                }}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-xs transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Error Alert inside Modal */}
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 leading-snug">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitForm} className="space-y-3.5">
              {/* Field 1: Jenis Pengajuan */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Jenis Pengajuan
                </label>
                <div className="relative">
                  <select
                    value={formType}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      setFormType(nextType);
                      if (nextType === 'cuti') {
                        setLeaveTypeName('Cuti Tahunan');
                        setAttachmentFile(null);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none pr-8 cursor-pointer"
                  >
                    <option value="sakit">Izin Sakit (Surat Dokter Wajib)</option>
                    <option value="cuti">Izin Cuti</option>
                    <option value="dinas">Tugas Dinas Luar</option>
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
                    ▼
                  </div>
                </div>
              </div>

              {/* Jenis Cuti: Tahunan / Cuti Besar / Cuti Melahirkan */}
              {formType === 'cuti' && (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Jenis Cuti
                  </label>
                  <div className="relative">
                    <select
                      value={leaveTypeName}
                      onChange={(e) => {
                        const nextLeaveType = e.target.value;
                        setLeaveTypeName(nextLeaveType);
                        if (nextLeaveType !== 'Cuti Melahirkan') {
                          setAttachmentFile(null);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none pr-8 cursor-pointer"
                    >
                      <option value="Cuti Tahunan">Cuti Tahunan (Jatah 12 hari/thn)</option>
                      <option value="Cuti Besar">Cuti Besar (60 hari · Min. kerja 5 tahun)</option>
                      <option value="Cuti Melahirkan">Cuti Melahirkan (Maks. 90 hari · Wajib surat dokter)</option>
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
                      ▼
                    </div>
                  </div>
                </div>
              )}

              {/* Field 2: Tanggal Mulai & Tanggal Selesai (2 Kolom) */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (endDate && new Date(e.target.value) > new Date(endDate)) {
                        setEndDate(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              {/* Khusus Dinas Luar: Kota / Destinasi */}
              {formType === 'dinas' && (
                <div className="animate-in fade-in duration-150">
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Kota / Destinasi
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Bekasi Barat"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* Field 3: Alasan / Keterangan */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Alasan / Keterangan
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tuliskan keterangan detail pengajuan..."
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  required
                />
              </div>

              {/* Field 4: Unggah Surat / Dokumen Pendukung (Wajib untuk Sakit, Dinas, dan Cuti Melahirkan) */}
              {(formType !== 'cuti' || leaveTypeName === 'Cuti Melahirkan') && (
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    {formType === 'sakit' || leaveTypeName === 'Cuti Melahirkan'
                      ? 'Unggah Surat Keterangan Dokter'
                      : 'Unggah Berkas SPT / Surat Tugas'}
                    <span className="text-rose-500 ml-1">*</span>
                  </label>
                  <div className="relative border border-slate-200 rounded-xl px-3 py-2.5 bg-white flex items-center justify-between text-xs">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          if (file.size > 2 * 1024 * 1024) {
                            setFormError('Ukuran file melebihi batas 2MB.');
                            e.target.value = '';
                            return;
                          }
                          setAttachmentFile(file);
                          setFormError(null);
                        }
                      }}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                    />
                    <div className="flex items-center gap-2 truncate">
                      <span className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-2.5 py-1 rounded-lg border border-slate-200 whitespace-nowrap">
                        Choose File
                      </span>
                      <span className="text-slate-500 truncate">
                        {attachmentFile ? attachmentFile.name : 'No file chosen'}
                      </span>
                    </div>
                    {attachmentFile && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAttachmentFile(null);
                        }}
                        className="text-slate-400 hover:text-rose-500 font-bold ml-1 text-sm z-10"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Format: PDF, JPG, PNG (Maks. 2MB)
                  </p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-[#2563eb] hover:bg-blue-700 active:scale-[0.99] text-white font-bold rounded-xl shadow-lg shadow-blue-500/25 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50 cursor-pointer mt-2"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Mengirimkan...</span>
                  </>
                ) : (
                  <span>Kirimkan Pengajuan ke Atasan</span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
