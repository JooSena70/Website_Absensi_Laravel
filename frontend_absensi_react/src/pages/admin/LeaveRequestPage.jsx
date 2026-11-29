import { useState, useMemo, useRef } from 'react';
import AppLayout from '../../components/AppLayout';
import useLeaveRequests from '../../hooks/useLeaveRequests';
import leaveRequestService from '../../api/leaveRequestService';
import { formatTruncatedName } from './MasterDataPage';

export const LeaveRequestPage = () => {
  const {
    leaveRequests,
    activeType,
    setActiveType,
    activeStatus,
    setActiveStatus,
    search,
    setSearch,
    selectedDivision,
    setSelectedDivision,
    summary,
    pagination,
    divisions,
    employees,
    loading,
    error,
    setError,
    successMessage,
    setSuccessMessage,
    fetchLeaveRequests,
  } = useLeaveRequests();

  // Modal States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null); // for detail modal
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingApproval, setProcessingApproval] = useState(false);
  const [downloadingAttachment, setDownloadingAttachment] = useState(false);

  // Form State untuk Tambah Pengajuan
  const [formData, setFormData] = useState({
    user_id: '',
    leave_type_name: 'Cuti Tahunan',
    start_date: '',
    end_date: '',
    reason: '',
    destination: '',
  });
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const fileInputRef = useRef(null);

  // Auto-fill divisi saat karyawan dipilih di Tambah Pengajuan
  const selectedEmployeeObj = useMemo(() => {
    return employees.find((e) => String(e.id) === String(formData.user_id));
  }, [employees, formData.user_id]);

  const openCreateModal = () => {
    setFormError(null);
    setAttachmentFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    const today = new Date().toISOString().slice(0, 10);
    setFormData({
      user_id: employees[0]?.id || '',
      leave_type_name: 'Cuti Tahunan',
      start_date: today,
      end_date: today,
      reason: '',
      destination: '',
    });
    setIsCreateOpen(true);
  };

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    setFormError(null);
    setAttachmentFile(null);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const isCutiMelahirkan = activeType === 'cuti' && formData.leave_type_name === 'Cuti Melahirkan';
    if ((activeType === 'sakit' || activeType === 'dinas' || isCutiMelahirkan) && !attachmentFile) {
      setFormError(
        activeType === 'sakit'
          ? 'Pengajuan izin sakit wajib mengunggah surat dokter.'
          : activeType === 'dinas'
          ? 'Pengajuan izin dinas wajib mengunggah berkas SPT/Surat Tugas.'
          : 'Pengajuan cuti melahirkan wajib mengunggah surat keterangan dokter.'
      );
      return;
    }
    setFormSubmitting(true);
    setFormError(null);

    try {
      const payload = new FormData();
      payload.append('type', activeType);
      payload.append('user_id', formData.user_id);
      payload.append('start_date', formData.start_date);
      payload.append('end_date', formData.end_date);
      payload.append('reason', formData.reason);

      if (activeType === 'cuti') {
        payload.append('leave_type_name', formData.leave_type_name || 'Cuti Tahunan');
      }

      if (activeType === 'dinas' && formData.destination) {
        payload.append('destination', formData.destination);
      }

      if ((activeType !== 'cuti' || isCutiMelahirkan) && attachmentFile) {
        payload.append('attachment', attachmentFile);
      }

      await leaveRequestService.createLeaveRequest(payload);
      setSuccessMessage('Pengajuan perizinan berhasil diajukan.');
      closeCreateModal();
      fetchLeaveRequests(1);
    } catch (err) {
      console.error('Gagal mengajukan izin:', err);
      setFormError(err.response?.data?.message || 'Gagal menyimpan pengajuan.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Buka Modal Detail
  const openDetailModal = async (req) => {
    try {
      const res = await leaveRequestService.getLeaveRequestDetail(req.id);
      setSelectedRequest(res.data?.data || req);
    } catch {
      setSelectedRequest(req);
    }
    setIsDetailOpen(true);
  };

  // Proses Approval (Setuju / Tolak)
  const handleApproval = async (status, reason = null) => {
    if (!selectedRequest) return;
    setProcessingApproval(true);
    try {
      const payload = { status };
      if (status === 'ditolak') {
        payload.rejection_reason = reason || rejectionReason;
      }

      await leaveRequestService.approveOrRejectLeaveRequest(selectedRequest.id, payload);
      setSuccessMessage(
        status === 'disetujui'
          ? 'Pengajuan berhasil disetujui. Kehadiran telah diperbarui.'
          : 'Pengajuan telah ditolak.'
      );
      setIsDetailOpen(false);
      setIsRejectOpen(false);
      setRejectionReason('');
      fetchLeaveRequests(pagination.current_page);
    } catch (err) {
      console.error('Gagal memproses approval:', err);
      alert(err.response?.data?.message || 'Gagal memperbarui status pengajuan.');
    } finally {
      setProcessingApproval(false);
    }
  };

  // Unduh Berkas Lampiran
  const handleDownloadAttachment = async (req) => {
    if (!req) return;
    setDownloadingAttachment(true);
    try {
      const res = await leaveRequestService.downloadAttachment(req.id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      const originalExt = req.attachment_path ? req.attachment_path.split('.').pop() : 'pdf';
      const cleanName = (req.user?.name || 'karyawan').replace(/[^a-zA-Z0-9]/g, '_');
      link.setAttribute('download', `Lampiran_${req.type}_${cleanName}.${originalExt}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Gagal unduh lampiran:', err);
      if (req.attachment_path) {
        // Fallback unduh langsung jika server static file
        const directUrl = `http://localhost:8000/storage/${req.attachment_path}`;
        const link = document.createElement('a');
        link.href = directUrl;
        link.setAttribute('download', req.attachment_path.split('/').pop() || 'lampiran.pdf');
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        alert('Gagal mendownload berkas lampiran.');
      }
    } finally {
      setDownloadingAttachment(false);
    }
  };

  // Ekspor CSV
  const handleExportCsv = async () => {
    try {
      const params = { type: activeType };
      if (activeStatus) params.status = activeStatus;
      if (selectedDivision) params.division_id = selectedDivision;
      const res = await leaveRequestService.exportLeaveRequestsCsv(params);

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `pengajuan_${activeType}_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Gagal ekspor CSV:', err);
      alert('Gagal mengekspor data CSV.');
    }
  };

  // Helper formatting
  const formatDateRange = (start, end) => {
    if (!start) return '-';
    const s = new Date(start).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    if (!end || start === end) return s;
    const e = new Date(end).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${s} - ${e}`;
  };

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const getTypeLabel = (type) => {
    if (type === 'sakit') return 'Izin Sakit';
    if (type === 'cuti') return 'Izin Cuti';
    if (type === 'dinas') return 'Izin Dinas';
    return 'Pengajuan';
  };

  return (
    <AppLayout title="Pengajuan Karyawan">
      <div className="space-y-5">
        {/* Notifikasi Sukses / Error Global */}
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

        {/* Header Action: Judul, Export & Tambah Pengajuan */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Pengajuan Karyawan</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl transition shadow-2xs"
            >
              <span>Export</span>
              <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0070ba] hover:bg-[#005ea6] text-white text-sm font-medium rounded-xl transition shadow-2xs"
            >
              <span>Tambah Pengajuan</span>
              <span className="text-lg leading-none">+</span>
            </button>
          </div>
        </div>

        {/* Card Kontainer Utama */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          {/* Top Filter Bar */}
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Kiri: Search & Tab Pill Sub-kategori */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
              {/* Search Bar */}
              <div className="relative w-full sm:w-72">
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

              {/* Pill Sub-Tabs: Izin Sakit, Izin Cuti, Izin Dinas */}
              <div className="inline-flex items-center bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setActiveType('sakit')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition ${
                    activeType === 'sakit'
                      ? 'bg-blue-100 text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Izin Sakit
                </button>
                <button
                  type="button"
                  onClick={() => setActiveType('cuti')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition ${
                    activeType === 'cuti'
                      ? 'bg-blue-100 text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Izin Cuti
                </button>
                <button
                  type="button"
                  onClick={() => setActiveType('dinas')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition ${
                    activeType === 'dinas'
                      ? 'bg-blue-100 text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Izin Dinas
                </button>
              </div>
            </div>

            {/* Kanan: Filter Divisi */}
            <div className="w-full sm:w-48">
              <select
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              >
                <option value="">Semua divisi</option>
                {divisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Filter Status Pills dengan Live Counts */}
          <div className="px-4 sm:px-5 py-3 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveStatus('')}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                activeStatus === ''
                  ? 'bg-blue-500 text-white font-semibold shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
              }`}
            >
              <span>Semua</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === '' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {summary.total}
              </span>
            </button>

            <button
              onClick={() => setActiveStatus('menunggu')}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                activeStatus === 'menunggu'
                  ? 'bg-amber-500 text-white font-semibold shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
              }`}
            >
              <span>Menunggu</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'menunggu' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {summary.menunggu}
              </span>
            </button>

            <button
              onClick={() => setActiveStatus('disetujui')}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                activeStatus === 'disetujui'
                  ? 'bg-emerald-600 text-white font-semibold shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
              }`}
            >
              <span>Disetujui</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'disetujui' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {summary.disetujui}
              </span>
            </button>

            <button
              onClick={() => setActiveStatus('ditolak')}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${
                activeStatus === 'ditolak'
                  ? 'bg-rose-500 text-white font-semibold shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'
              }`}
            >
              <span>Ditolak</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[11px] ${activeStatus === 'ditolak' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {summary.ditolak}
              </span>
            </button>
          </div>

          {/* Table Pengajuan - Single Page No Horizontal Scroll */}
          <div className="w-full overflow-hidden">
            <table className="table-fixed w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500 tracking-wider">
                  <th className="py-3 px-3 w-[18%]">NAMA</th>
                  <th className="py-3 px-2 w-[11%]">DIVISI</th>
                  <th className="py-3 px-2 w-[22%]">KETERANGAN</th>
                  <th className="py-3 px-2 w-[11%]">DIAJUKAN</th>
                  <th className="py-3 px-2 w-[9%] text-center">DURASI</th>
                  <th className="py-3 px-2 w-[16%]">TANGGAL</th>
                  <th className="py-3 px-2 w-[8%] text-center">STATUS</th>
                  <th className="py-3 px-2 w-[5%] text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-400 text-xs">
                      Memuat data pengajuan...
                    </td>
                  </tr>
                ) : leaveRequests.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-400">
                      Tidak ada data pengajuan yang sesuai.
                    </td>
                  </tr>
                ) : (
                  leaveRequests.map((item) => {
                    const employeeName = item.user?.name || '-';
                    const employeeNik = item.user?.employee_id || '-';
                    const divisionName = item.user?.division?.name || '-';
                    const durationText = `${item.total_days} Hari`;
                    const dateRangeText = formatDateRange(item.start_date, item.end_date);
                    const submissionDateText = formatDateDisplay(item.created_at);

                    // Formulasi Keterangan (jika dinas: "Tujuan, Alasan")
                    let descriptionText = item.reason || '-';
                    if (item.type === 'dinas' && item.destination) {
                      descriptionText = `${item.destination}, ${item.reason}`;
                    } else if (item.type === 'cuti' && item.leave_type_name) {
                      descriptionText = `[${item.leave_type_name}] ${item.reason || '-'}`;
                    }

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition">
                        {/* Nama & NIK (Maks 18 Karakter per PRD) */}
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-900 truncate" title={employeeName}>
                            {formatTruncatedName(employeeName, 18)}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {employeeNik}
                          </div>
                        </td>

                        {/* Divisi */}
                        <td className="py-3 px-2 text-slate-600 truncate" title={divisionName}>
                          {divisionName}
                        </td>

                        {/* Keterangan */}
                        <td className="py-3 px-2 text-slate-600 truncate" title={descriptionText}>
                          {descriptionText}
                        </td>

                        {/* Diajukan */}
                        <td className="py-3 px-2 text-slate-600 whitespace-nowrap">
                          {submissionDateText}
                        </td>

                        {/* Durasi */}
                        <td className="py-3 px-2 text-slate-700 font-medium text-center whitespace-nowrap">
                          {durationText}
                        </td>

                        {/* Rentang Tanggal */}
                        <td className="py-3 px-2 text-slate-600 text-[11px] whitespace-nowrap">
                          {dateRangeText}
                        </td>

                        {/* Status Badge */}
                        <td className="py-3 px-2 text-center whitespace-nowrap">
                          {item.status === 'disetujui' && (
                            <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Disetujui
                            </span>
                          )}
                          {item.status === 'menunggu' && (
                            <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                              Menunggu
                            </span>
                          )}
                          {item.status === 'ditolak' && (
                            <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                              Ditolak
                            </span>
                          )}
                        </td>

                        {/* Aksi (Detail Eye Icon) */}
                        <td className="py-3 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => openDetailModal(item)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Lihat Detail Pengajuan"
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
          </div>

          {/* Footer Pagination */}
          <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Menampilkan {leaveRequests.length} baris data dari total {pagination.total} data
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={pagination.current_page <= 1}
                onClick={() => fetchLeaveRequests(1)}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
              >
                «
              </button>
              <button
                type="button"
                disabled={pagination.current_page <= 1}
                onClick={() => fetchLeaveRequests(pagination.current_page - 1)}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
              >
                ‹
              </button>
              <span className="w-7 h-7 flex items-center justify-center rounded-lg bg-blue-600 text-white font-medium text-xs">
                {pagination.current_page}
              </span>
              <button
                type="button"
                disabled={pagination.current_page >= pagination.last_page}
                onClick={() => fetchLeaveRequests(pagination.current_page + 1)}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
              >
                ›
              </button>
              <button
                type="button"
                disabled={pagination.current_page >= pagination.last_page}
                onClick={() => fetchLeaveRequests(pagination.last_page)}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs"
              >
                »
              </button>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MODAL TAMBAH PENGAJUAN (Sakit, Cuti, Dinas)              */}
        {/* ======================================================== */}
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-800">
                  Tambah Pengajuan {getTypeLabel(activeType)}
                </h3>
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 text-xs">
                {formError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs">
                    {formError}
                  </div>
                )}

                {/* Nama & Divisi (Grid 2 Kolom) */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama</label>
                    <select
                      value={formData.user_id}
                      onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}
                      required
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="">Pilih Karyawan</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.employee_id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Divisi</label>
                    <input
                      type="text"
                      readOnly
                      value={selectedEmployeeObj?.division?.name || '-'}
                      className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-600 cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Khusus Izin Cuti: Pilihan Jenis Cuti */}
                {activeType === 'cuti' && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Jenis Cuti</label>
                    <select
                      value={formData.leave_type_name || 'Cuti Tahunan'}
                      onChange={(e) => {
                        const nextLeaveType = e.target.value;
                        setFormData({ ...formData, leave_type_name: nextLeaveType });
                        if (nextLeaveType !== 'Cuti Melahirkan') {
                          setAttachmentFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="Cuti Tahunan">Cuti Tahunan (Jatah 12 hari/thn, min. kerja 12 bulan)</option>
                      <option value="Cuti Besar">Cuti Besar (Jatah 60 hari, min. kerja 5 tahun)</option>
                      <option value="Cuti Melahirkan">Cuti Melahirkan (Jatah 90 hari, wajib surat dokter)</option>
                    </select>
                  </div>
                )}

                {/* Tanggal Mulai & Tanggal Selesai */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
                    <input
                      type="date"
                      required
                      value={formData.start_date}
                      onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
                    <input
                      type="date"
                      required
                      min={formData.start_date}
                      value={formData.end_date}
                      onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                {/* Khusus Izin Dinas: Tempat Tujuan */}
                {activeType === 'dinas' && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Tempat Tujuan</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Jakarta"
                      value={formData.destination}
                      onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                )}

                {/* Keterangan / Alasan */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {activeType === 'dinas' ? 'Tugas / Keterangan' : activeType === 'cuti' ? 'Keterangan Cuti' : 'Keterangan'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={
                      activeType === 'sakit'
                        ? 'Contoh: Demam tinggi dan flu'
                        : activeType === 'cuti'
                        ? 'Contoh: Urusan keluarga dan istirahat tahunan'
                        : 'Contoh: Rapat koordinasi dinas luar daerah'
                    }
                    value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {/* Upload Lampiran File (Sakit, Dinas, dan Cuti Melahirkan) */}
                {(activeType !== 'cuti' || formData.leave_type_name === 'Cuti Melahirkan') && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      {activeType === 'sakit' && 'Lampiran Surat Dokter'}
                      {activeType === 'cuti' && 'Lampiran Surat Keterangan Dokter (Cuti Melahirkan)'}
                      {activeType === 'dinas' && 'Lampiran Berkas (Scan SPT/Surat Tugas)'}
                      <span className="text-rose-500 ml-1">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        required
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => setAttachmentFile(e.target.files[0] || null)}
                        className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-medium file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer border border-slate-200 rounded-xl bg-slate-50"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">PDF, JPG atau PNG (Maks 5MB)</p>
                  </div>
                )}

                {/* Actions Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeCreateModal}
                    className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-medium transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={formSubmitting}
                    className="px-5 py-2 bg-[#0070ba] hover:bg-[#005ea6] text-white rounded-xl text-xs font-semibold transition disabled:opacity-50"
                  >
                    {formSubmitting ? 'Mengirim...' : 'Kirim'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL DETAIL PENGAJUAN (Sakit, Cuti, Dinas)              */}
        {/* ======================================================== */}
        {isDetailOpen && selectedRequest && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              {/* Header Modal */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900">
                  Detail {getTypeLabel(selectedRequest.type)} {selectedRequest.user?.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsDetailOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Konten Detail */}
              <div className="p-6 space-y-5 text-xs">
                {/* Info Karyawan & Status Badge */}
                <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Karyawan</span>
                    <h4 className="text-base font-bold text-slate-900 leading-tight">
                      {selectedRequest.user?.name}
                    </h4>
                    <span className="text-xs font-mono text-slate-500">
                      {selectedRequest.user?.employee_id}
                    </span>
                  </div>
                  <div>
                    {selectedRequest.status === 'disetujui' && (
                      <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200">
                        Disetujui
                      </span>
                    )}
                    {selectedRequest.status === 'menunggu' && (
                      <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-600 border border-amber-200">
                        Menunggu
                      </span>
                    )}
                    {selectedRequest.status === 'ditolak' && (
                      <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                        Ditolak
                      </span>
                    )}
                  </div>
                </div>

                {/* Grid Info Form Field */}
                <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Diajukan</span>
                    <span className="font-semibold text-slate-800">
                      {formatDateDisplay(selectedRequest.created_at)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Keterangan</span>
                    <span className="font-semibold text-slate-800">
                      {selectedRequest.reason || '-'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Dari Tanggal</span>
                    <span className="font-semibold text-slate-800">
                      {formatDateDisplay(selectedRequest.start_date)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Sampai Tanggal</span>
                    <span className="font-semibold text-slate-800">
                      {formatDateDisplay(selectedRequest.end_date)}
                    </span>
                  </div>

                  {selectedRequest.type === 'cuti' && (
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">Jenis Cuti</span>
                      <span className="font-semibold text-slate-800">
                        {selectedRequest.leave_type_name || 'Cuti Tahunan'}
                      </span>
                    </div>
                  )}

                  {selectedRequest.type === 'dinas' && (
                    <div>
                      <span className="text-[11px] text-slate-400 block mb-0.5">Lokasi</span>
                      <span className="font-semibold text-slate-800">
                        {selectedRequest.destination || '-'}
                      </span>
                    </div>
                  )}

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Atasan Langsung</span>
                    <span className="font-semibold text-slate-800">
                      {selectedRequest.user?.supervisor?.name || selectedRequest.approver?.name || 'Rika Tio Sadewi'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-slate-400 block mb-0.5">Divisi</span>
                    <span className="font-semibold text-slate-800">
                      {selectedRequest.user?.division?.name || '-'}
                    </span>
                  </div>
                </div>

                {/* Kotak Lampiran Berkas / Surat */}
                {(selectedRequest.type !== 'cuti' || selectedRequest.leave_type_name === 'Cuti Melahirkan' || selectedRequest.attachment_path) && (
                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 block mb-1.5">
                      {selectedRequest.type === 'sakit' && 'Lampiran Surat Dokter'}
                      {selectedRequest.type === 'cuti' && 'Lampiran Surat Keterangan Dokter'}
                      {selectedRequest.type === 'dinas' && 'Lampiran Berkas SPT / Surat Tugas'}
                    </span>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-2 text-slate-700 font-mono text-xs">
                        <svg className="w-5 h-5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span>
                          {selectedRequest.attachment_path
                            ? selectedRequest.attachment_path.split('/').pop()
                            : selectedRequest.type === 'sakit'
                            ? 'surat_dokter.pdf'
                            : 'surat_tugas.pdf'}
                        </span>
                      </div>
                      {selectedRequest.attachment_path ? (
                        <button
                          type="button"
                          disabled={downloadingAttachment}
                          onClick={() => handleDownloadAttachment(selectedRequest)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 hover:text-blue-700 font-semibold rounded-lg text-xs transition border border-blue-200 disabled:opacity-50 cursor-pointer ml-3 shadow-2xs"
                          title="Download Berkas Lampiran"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          <span>{downloadingAttachment ? 'Mengunduh...' : 'Download'}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400 text-xs italic ml-3">Tidak ada berkas</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Stepper Progress Visual (Mockup Process) */}
                <div className="pt-2">
                  <span className="text-[11px] font-semibold text-slate-700 block mb-3">Proses</span>
                  <div className="flex items-center justify-between relative px-6">
                    {/* Garis Horizontal Penghubung */}
                    <div className="absolute left-10 right-10 top-3.5 h-0.5 bg-slate-200 -z-0" />

                    {/* Step 1: Diajukan */}
                    <div className="flex flex-col items-center relative z-10">
                      <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                        ✓
                      </div>
                      <span className="text-[11px] text-slate-600 mt-1.5 font-medium">Diajukan</span>
                    </div>

                    {/* Step 2: Diperiksa */}
                    <div className="flex flex-col items-center relative z-10">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shadow-2xs ${
                        selectedRequest.status !== 'menunggu'
                          ? 'bg-emerald-500 text-white'
                          : 'bg-blue-100 text-blue-700 border border-blue-400'
                      }`}>
                        {selectedRequest.status !== 'menunggu' ? '✓' : '2'}
                      </div>
                      <span className="text-[11px] text-slate-600 mt-1.5 font-medium">Diperiksa</span>
                    </div>

                    {/* Step 3: Status Akhir */}
                    <div className="flex flex-col items-center relative z-10">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shadow-2xs ${
                        selectedRequest.status === 'disetujui'
                          ? 'bg-emerald-500 text-white'
                          : selectedRequest.status === 'ditolak'
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-100 text-amber-700 border border-amber-300'
                      }`}>
                        {selectedRequest.status === 'disetujui'
                          ? '✓'
                          : selectedRequest.status === 'ditolak'
                          ? '✕'
                          : '3'}
                      </div>
                      <span className="text-[11px] text-slate-600 mt-1.5 font-medium capitalize">
                        {selectedRequest.status === 'menunggu' ? 'Menunggu' : selectedRequest.status}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Jika Ditolak: Tampilkan Catatan Penolakan */}
                {selectedRequest.status === 'ditolak' && selectedRequest.rejection_reason && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs">
                    <span className="font-semibold block mb-0.5">Alasan Penolakan:</span>
                    <span>{selectedRequest.rejection_reason}</span>
                  </div>
                )}

                {/* Yellow Warning Notice Box (Tepat seperti pada Mockup!) */}
                <div className="p-3 bg-amber-50/80 border border-amber-200/90 text-amber-800 rounded-xl text-[11px] leading-relaxed">
                  <span className="font-semibold text-amber-900">PERHATIAN,</span> Jika setuju maka catatan kehadiran karyawan akan tercatat sebagai{' '}
                  <span className="font-medium text-amber-900">
                    {getTypeLabel(selectedRequest.type)}
                  </span>, apabila ditolak maka catatan kehadiran karyawan akan tercatat sebagai{' '}
                  <span className="font-semibold text-rose-700">Alpha</span>.
                </div>

                {/* Tombol Aksi: Setuju, Tolak, Kembali */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  {selectedRequest.status === 'menunggu' && (
                    <>
                      <button
                        type="button"
                        disabled={processingApproval}
                        onClick={() => handleApproval('disetujui')}
                        className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-xl text-xs font-semibold transition disabled:opacity-50"
                      >
                        {processingApproval ? 'Memproses...' : 'Setuju'}
                      </button>
                      <button
                        type="button"
                        disabled={processingApproval}
                        onClick={() => setIsRejectOpen(true)}
                        className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-xl text-xs font-semibold transition disabled:opacity-50"
                      >
                        Tolak
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsDetailOpen(false)}
                    className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium transition"
                  >
                    Kembali
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODAL PROMPT ALASAN PENOLAKAN                            */}
        {/* ======================================================== */}
        {isRejectOpen && (
          <div className="fixed inset-0 z-60 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Alasan Penolakan Pengajuan</h3>
              <p className="text-xs text-slate-500">
                Silakan berikan alasan penolakan yang jelas agar dapat dilihat oleh pemohon.
              </p>
              <textarea
                rows="3"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Contoh: Beban kerja divisi sedang padat atau berkas kurang lengkap."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRejectOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-200 text-slate-600 rounded-xl text-xs font-medium hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!rejectionReason.trim() || processingApproval}
                  onClick={() => handleApproval('ditolak', rejectionReason)}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold disabled:opacity-50 transition"
                >
                  {processingApproval ? 'Menolak...' : 'Konfirmasi Tolak'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default LeaveRequestPage;
