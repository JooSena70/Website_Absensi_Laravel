import { useState, useMemo, useRef } from 'react';
import AppLayout from '../../components/AppLayout';
import useEmployees from '../../hooks/useEmployees';
import employeeService from '../../api/employeeService';
import { formatTruncatedName } from './MasterDataPage';

export const EmployeePage = () => {
  const {
    employees,
    summary,
    divisions,
    locations,
    supervisors,
    loading,
    error,
    setError,
    successMessage,
    setSuccessMessage,
    search,
    setSearch,
    selectedDivision,
    setSelectedDivision,
    selectedStatus,
    setSelectedStatus,
    activeTabFilter,
    setActiveTabFilter,
    fetchEmployees,
  } = useEmployees();

  const fileInputRef = useRef(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modal States
  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit' | 'detail' | null
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [formData, setFormData] = useState({});
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [nikPreview, setNikPreview] = useState('');

  // Delete Confirmation Modal
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    employee: null,
  });

  // Credential Modal State (untuk karyawan baru tunggal)
  const [credentialModal, setCredentialModal] = useState({
    isOpen: false,
    nik: '',
    email: '',
    name: '',
    password: '',
    copied: false,
  });

  // Import Modal State (Impor massal dari CSV)
  const [importModal, setImportModal] = useState({
    isOpen: false,
    file: null,
    fileName: '',
    submitting: false,
    downloadingTemplate: false,
    result: null, // { message, imported_count, skipped_count, errors, imported_users }
    error: null,
  });
  const modalFileInputRef = useRef(null);

  // Filter Atasan Langsung: hanya yang memiliki peran 'atasan' dan sesuai divisi form
  const availableSupervisors = useMemo(() => {
    if (!formData.division_id) return [];
    return supervisors.filter(
      (s) => s.role === 'atasan' && String(s.division_id) === String(formData.division_id)
    );
  }, [supervisors, formData.division_id]);

  // Update NIK preview saat Divisi atau Tanggal Bergabung berubah di Tambah Karyawan
  const handleDivOrDateChange = async (newDivisionId, newJoinDate) => {
    if (newDivisionId && newJoinDate) {
      try {
        const res = await employeeService.generateNikPreview(newDivisionId, newJoinDate);
        setNikPreview(res.data?.data?.nik || '');
      } catch (err) {
        console.error('Gagal generate preview NIK:', err);
      }
    } else {
      setNikPreview('');
    }
  };

  // Buka Modal Tambah
  const openCreateModal = () => {
    setFormError(null);
    setNikPreview('');
    const today = new Date().toISOString().slice(0, 10);
    const defaultDiv = divisions[0]?.id || '';
    setFormData({
      name: '',
      email: '',
      phone: '',
      supervisor_id: '',
      office_location_id: locations[0]?.id || '',
      division_id: defaultDiv,
      employment_status: 'tetap',
      join_date: today,
    });
    setModalMode('create');
    handleDivOrDateChange(defaultDiv, today);
  };

  // Buka Modal Edit
  const openEditModal = (emp) => {
    setFormError(null);
    setSelectedEmployee(emp);
    setFormData({
      name: emp.name || '',
      email: emp.email || '',
      phone: emp.phone || '',
      supervisor_id: emp.supervisor_id || '',
      office_location_id: emp.office_location_id || '',
      division_id: emp.division_id || '',
      employment_status: emp.employment_status || 'tetap',
      join_date: emp.join_date ? emp.join_date.slice(0, 10) : '',
      is_active: Boolean(emp.is_active),
    });
    setModalMode('edit');
  };

  // Buka Modal Detail
  const openDetailModal = async (emp) => {
    setFormError(null);
    try {
      const res = await employeeService.getEmployeeDetail(emp.id);
      setSelectedEmployee(res.data?.data || emp);
      setModalMode('detail');
    } catch (err) {
      setSelectedEmployee(emp);
      setModalMode('detail');
    }
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedEmployee(null);
    setFormData({});
    setFormError(null);
  };

  // Submit Tambah / Edit Karyawan
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormSubmitting(true);
    setFormError(null);

    try {
      if (modalMode === 'create') {
        const res = await employeeService.createEmployee(formData);
        setSuccessMessage('Karyawan baru berhasil ditambahkan.');
        setCredentialModal({
          isOpen: true,
          nik: res.data?.data?.employee_id || '',
          name: res.data?.data?.name || formData.name,
          email: res.data?.data?.email || formData.email,
          password: res.data?.initial_password || '',
          copied: false,
        });
        closeModal();
      } else if (modalMode === 'edit') {
        await employeeService.updateEmployee(selectedEmployee.id, formData);
        setSuccessMessage('Data karyawan berhasil diperbarui.');
        closeModal();
      }
      await fetchEmployees();
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
        (err.response?.data?.errors ? Object.values(err.response.data.errors).flat().join(' ') : 'Terjadi kesalahan.')
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  // Toggle Aktif/Nonaktif dari Modal Edit
  const handleToggleActiveFromModal = async () => {
    if (!selectedEmployee) return;
    setFormSubmitting(true);
    try {
      const newStatus = !formData.is_active;
      await employeeService.toggleEmployeeActive(selectedEmployee.id, newStatus);
      setSuccessMessage(newStatus ? 'Akun karyawan berhasil diaktifkan.' : 'Akun karyawan berhasil dinonaktifkan.');
      closeModal();
      await fetchEmployees();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Gagal mengubah status akun.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Eksekusi Hapus Karyawan
  const handleConfirmDelete = async () => {
    if (!deleteModal.employee) return;
    setFormSubmitting(true);
    try {
      await employeeService.deleteEmployee(deleteModal.employee.id);
      setSuccessMessage(`Karyawan "${deleteModal.employee.name}" berhasil dihapus.`);
      setDeleteModal({ isOpen: false, employee: null });
      await fetchEmployees();
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus karyawan.');
      setDeleteModal({ isOpen: false, employee: null });
    } finally {
      setFormSubmitting(false);
    }
  };

  // Ekspor CSV
  const handleExportCsv = async () => {
    try {
      const res = await employeeService.exportEmployeesCsv();
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `data_karyawan_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setSuccessMessage('Data karyawan berhasil diekspor.');
    } catch (err) {
      setError('Gagal mengunduh file ekspor CSV.');
    }
  };

  // Unduh Template Impor CSV
  const handleDownloadTemplate = async () => {
    try {
      setImportModal((prev) => ({ ...prev, downloadingTemplate: true, error: null }));
      const res = await employeeService.downloadImportTemplate();
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'template_impor_karyawan.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setImportModal((prev) => ({ ...prev, error: 'Gagal mengunduh template CSV.' }));
    } finally {
      setImportModal((prev) => ({ ...prev, downloadingTemplate: false }));
    }
  };

  // Pilih berkas untuk Impor di Modal
  const handleImportModalFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImportModal((prev) => ({
        ...prev,
        file: file,
        fileName: file.name,
        error: null,
      }));
    }
  };

  // Submit Impor CSV dari Modal
  const handleSubmitImport = async () => {
    if (!importModal.file) {
      setImportModal((prev) => ({ ...prev, error: 'Silakan pilih berkas CSV terlebih dahulu.' }));
      return;
    }

    try {
      setImportModal((prev) => ({ ...prev, submitting: true, error: null }));
      const res = await employeeService.importEmployeesCsv(importModal.file);
      setImportModal((prev) => ({
        ...prev,
        submitting: false,
        result: res.data,
      }));
      setSuccessMessage(res.data?.message || 'Impor data karyawan berhasil diproses.');
      await fetchEmployees();
    } catch (err) {
      setImportModal((prev) => ({
        ...prev,
        submitting: false,
        error: err.response?.data?.message || 'Gagal memproses impor CSV.',
      }));
    }
  };

  // Unduh Rekap Kredensial Baru hasil impor
  const handleDownloadImportCredentials = () => {
    if (!importModal.result?.imported_users?.length) return;
    const users = importModal.result.imported_users;
    let csvContent = "\uFEFFNama Lengkap,NIK,Email,Password Sementara,Divisi\n";
    users.forEach((u) => {
      csvContent += `"${u.name}","${u.employee_id}","${u.email}","${u.initial_password}","${u.division || '-'}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `rekap_kredensial_karyawan_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // Buka Modal Impor
  const openImportModal = () => {
    setImportModal({
      isOpen: true,
      file: null,
      fileName: '',
      submitting: false,
      downloadingTemplate: false,
      result: null,
      error: null,
    });
  };

  // Tutup Modal Impor
  const closeImportModal = () => {
    setImportModal({
      isOpen: false,
      file: null,
      fileName: '',
      submitting: false,
      downloadingTemplate: false,
      result: null,
      error: null,
    });
    if (modalFileInputRef.current) modalFileInputRef.current.value = '';
  };

  // Pagination Logic
  const totalItems = employees.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return employees.slice(start, start + itemsPerPage);
  }, [employees, currentPage]);

  const startEntry = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endEntry = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <AppLayout title="Manajemen Karyawan">
      <div className="w-full space-y-4">
        {/* Header Section */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Manajemen Karyawan</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={openImportModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <span>Import</span>
              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </button>

            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <span>Export</span>
              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>

            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <span>Tambah Karyawan</span>
              <span className="text-sm font-bold">+</span>
            </button>
          </div>
        </div>

        {/* Feedback Alerts */}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 font-bold ml-2">✕</button>
          </div>
        )}
        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-xs flex items-center justify-between">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700 font-bold ml-2">✕</button>
          </div>
        )}

        {/* Main Card with Filters and Table */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          {/* Filter Bar (Sesuai Mockup Manajemen_Karyawan.png) */}
          <div className="p-4 border-b border-slate-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Search Bar */}
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari nama atau NIK"
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Dropdowns */}
              <div className="flex items-center gap-2">
                <select
                  value={selectedDivision}
                  onChange={(e) => {
                    setSelectedDivision(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="">Semua divisi</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedStatus}
                  onChange={(e) => {
                    setSelectedStatus(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="">Semua status</option>
                  <option value="tetap">Karyawan Tetap</option>
                  <option value="kontrak">Karyawan Kontrak</option>
                </select>
              </div>
            </div>

            {/* Quick Filter Status Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {[
                { id: 'all', label: 'Semua', count: summary.total },
                { id: 'tetap', label: 'Karyawan tetap', count: summary.tetap },
                { id: 'kontrak', label: 'Karyawan kontrak', count: summary.kontrak },
                { id: 'nonaktif', label: 'Akun nonaktif', count: summary.nonaktif },
              ].map((pill) => {
                const isActive = activeTabFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    onClick={() => {
                      setActiveTabFilter(pill.id);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>{pill.label}</span> <span className="font-bold ml-1">{pill.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Table Container - FIXED TO 1 PAGE (Zero horizontal scrollbar) */}
          <div className="w-full">
            {loading ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                <div className="inline-block animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full mb-2"></div>
                <div>Memuat data karyawan...</div>
              </div>
            ) : paginatedEmployees.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                Tidak ada data karyawan yang cocok dengan kriteria pencarian.
              </div>
            ) : (
              <table className="table-fixed w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4 w-[18%]">Nama</th>
                    <th className="py-3 px-4 w-[11%]">NIK</th>
                    <th className="py-3 px-4 w-[14%]">Divisi</th>
                    <th className="py-3 px-4 w-[14%]">Lokasi kerja</th>
                    <th className="py-3 px-4 w-[17%]">Atasan</th>
                    <th className="py-3 px-4 w-[8%]">Status</th>
                    <th className="py-3 px-4 w-[8%]">Akun</th>
                    <th className="py-3 px-4 w-[10%] text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Nama + Email */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 truncate" title={emp.name}>
                          {formatTruncatedName(emp.name, 18)}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate" title={emp.email}>
                          {emp.email}
                        </div>
                      </td>

                      {/* NIK */}
                      <td className="py-3 px-4 font-mono text-slate-700">{emp.employee_id}</td>

                      {/* Divisi */}
                      <td className="py-3 px-4 text-slate-800 truncate" title={emp.division?.name || '-'}>
                        {emp.division?.name || '-'}
                      </td>

                      {/* Lokasi Kerja */}
                      <td className="py-3 px-4 text-slate-700 truncate" title={emp.office_location?.name || '-'}>
                        {emp.office_location?.name || '-'}
                      </td>

                      {/* Atasan + Email */}
                      <td className="py-3 px-4">
                        <div className="text-slate-800 font-medium truncate" title={emp.supervisor?.name || '-'}>
                          {formatTruncatedName(emp.supervisor?.name, 18)}
                        </div>
                        {emp.supervisor?.email && (
                          <div className="text-[11px] text-slate-400 truncate" title={emp.supervisor.email}>
                            {emp.supervisor.email}
                          </div>
                        )}
                      </td>

                      {/* Status Kepegawaian (Tetap / Kontrak) */}
                      <td className="py-3 px-4">
                        {emp.employment_status === 'tetap' ? (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            Tetap
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            Kontrak
                          </span>
                        )}
                      </td>

                      {/* Status Akun (Aktif / Nonaktif) */}
                      <td className="py-3 px-4">
                        {emp.is_active ? (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            Nonaktif
                          </span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          {/* Eye: Detail */}
                          <button
                            onClick={() => openDetailModal(emp)}
                            className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                            title="Detail Karyawan"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          </button>

                          {/* Pencil: Edit */}
                          <button
                            onClick={() => openEditModal(emp)}
                            className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                            title="Edit Karyawan"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>

                          {/* Trash: Hapus */}
                          <button
                            onClick={() => setDeleteModal({ isOpen: true, employee: emp })}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                            title="Hapus Karyawan"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Table Footer with Pagination */}
          <div className="p-3.5 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Menampilkan <span className="font-semibold text-slate-700">{startEntry}</span> -{' '}
              <span className="font-semibold text-slate-700">{endEntry}</span> baris data dari{' '}
              <span className="font-semibold text-slate-700">{totalItems}</span> data
            </div>

            <div className="flex items-center gap-1">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage(1)}
                className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                «
              </button>
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                ‹
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  onClick={() => setCurrentPage(num)}
                  className={`w-7 h-7 flex items-center justify-center rounded text-xs font-semibold cursor-pointer ${
                    currentPage === num
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {num}
                </button>
              ))}

              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                ›
              </button>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(totalPages)}
                className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                »
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================== */}
      {/* MODAL 1: Tambah Karyawan (Sesuai Tambah_Karyawan.png) */}
      {/* ==================================================== */}
      {modalMode === 'create' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Tambah Karyawan</h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">✕</button>
            </div>

            {formError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              {/* Row 1: NIK (Otomatis terisi) & Nama Lengkap */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">NIK (Otomatis terisi)</label>
                  <input
                    type="text"
                    disabled
                    value={nikPreview || ''}
                    placeholder="Contoh: 0102260021"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-600 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Nama Lengkap"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Email & Nomor Telepon */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={formData.email || ''}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@example.com"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nomor Telepon</label>
                  <input
                    type="text"
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="Contoh: +62 821 xxx"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Atasan Langsung & Lokasi Kantor */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Atasan Langsung</label>
                  <select
                    value={formData.supervisor_id || ''}
                    onChange={(e) => setFormData({ ...formData, supervisor_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">
                      {availableSupervisors.length > 0 ? '-- Pilih Atasan --' : '-- Belum Ada Atasan di Divisi Ini --'}
                    </option>
                    {availableSupervisors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {availableSupervisors.length === 0 && formData.division_id && (
                    <p className="text-[10px] text-amber-600 mt-1">
                      Belum ada atasan terdaftar di divisi ini.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Lokasi Kantor</label>
                  <select
                    value={formData.office_location_id || ''}
                    onChange={(e) => setFormData({ ...formData, office_location_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">-- Pilih Kantor --</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 4: Divisi, Status Karyawan, Tanggal Bergabung */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Divisi</label>
                  <select
                    required
                    value={formData.division_id || ''}
                    onChange={(e) => {
                      const divId = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        division_id: divId,
                        supervisor_id: '', // Reset atasan saat divisi berubah
                      }));
                      handleDivOrDateChange(divId, formData.join_date);
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">-- Pilih Divisi --</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Status Karyawan</label>
                  <select
                    value={formData.employment_status || 'tetap'}
                    onChange={(e) => setFormData({ ...formData, employment_status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="tetap">Tetap</option>
                    <option value="kontrak">Kontrak</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Tanggal Bergabung</label>
                  <input
                    type="date"
                    required
                    value={formData.join_date || ''}
                    onChange={(e) => {
                      const dt = e.target.value;
                      setFormData({ ...formData, join_date: dt });
                      handleDivOrDateChange(formData.division_id, dt);
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {formSubmitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 2: Edit Karyawan (Sesuai Edit_Karyawan.png)     */}
      {/* ==================================================== */}
      {modalMode === 'edit' && selectedEmployee && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Edit Data Karyawan</h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">✕</button>
            </div>

            {formError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              {/* Row 1: NIK & Nama Lengkap */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">NIK</label>
                  <input
                    type="text"
                    disabled
                    value={selectedEmployee.employee_id}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-100 text-slate-500 font-mono cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Email & Nomor Telepon */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={formData.email || ''}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nomor Telepon</label>
                  <input
                    type="text"
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Atasan Langsung & Lokasi Kantor */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Atasan Langsung</label>
                  <select
                    value={formData.supervisor_id || ''}
                    onChange={(e) => setFormData({ ...formData, supervisor_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">
                      {availableSupervisors.length > 0 ? '-- Pilih Atasan --' : '-- Belum Ada Atasan di Divisi Ini --'}
                    </option>
                    {availableSupervisors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {availableSupervisors.length === 0 && formData.division_id && (
                    <p className="text-[10px] text-amber-600 mt-1">
                      Belum ada atasan terdaftar di divisi ini.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Lokasi Kantor</label>
                  <select
                    value={formData.office_location_id || ''}
                    onChange={(e) => setFormData({ ...formData, office_location_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">-- Pilih Kantor --</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 4: Divisi, Status Karyawan, Tanggal Bergabung */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Divisi</label>
                  <select
                    required
                    value={formData.division_id || ''}
                    onChange={(e) => {
                      const divId = e.target.value;
                      setFormData((prev) => {
                        const isCurrentValid = supervisors.some(
                          (s) => String(s.id) === String(prev.supervisor_id) && String(s.division_id) === String(divId) && s.role === 'atasan'
                        );
                        return {
                          ...prev,
                          division_id: divId,
                          supervisor_id: isCurrentValid ? prev.supervisor_id : '',
                        };
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Status Karyawan</label>
                  <select
                    value={formData.employment_status || 'tetap'}
                    onChange={(e) => setFormData({ ...formData, employment_status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="tetap">Tetap</option>
                    <option value="kontrak">Kontrak</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Tanggal Bergabung</label>
                  <input
                    type="date"
                    required
                    value={formData.join_date || ''}
                    onChange={(e) => setFormData({ ...formData, join_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Action Buttons: Batal, Nonaktifkan Akun, Simpan */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Batal
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={formSubmitting}
                    onClick={handleToggleActiveFromModal}
                    className={`px-3.5 py-2 rounded-lg font-semibold cursor-pointer border ${
                      formData.is_active
                        ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {formData.is_active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                  </button>

                  <button
                    type="submit"
                    disabled={formSubmitting}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    {formSubmitting ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 3: Detail Karyawan (Sesuai Detail_Karyawan.png)  */}
      {/* ==================================================== */}
      {modalMode === 'detail' && selectedEmployee && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Detail Karyawan</h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">✕</button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Header Nama & Badge */}
              <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                <span className="text-[11px] font-medium text-slate-400 block mb-0.5">Karyawan</span>
                <h3 className="text-lg font-bold text-slate-900">{selectedEmployee.name}</h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 capitalize">
                    Karyawan {selectedEmployee.employment_status || 'tetap'}
                  </span>
                  <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    selectedEmployee.is_active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}>
                    {selectedEmployee.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
              </div>

              {/* 2-Column Grid Fields */}
              <div className="grid grid-cols-2 gap-y-3.5 gap-x-4 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-slate-400 block text-[11px]">NIK</span>
                  <span className="font-mono font-medium text-slate-800">{selectedEmployee.employee_id}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Email</span>
                  <span className="text-slate-800 break-all">{selectedEmployee.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Nomor Telepon</span>
                  <span className="text-slate-800">{selectedEmployee.phone || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Atasan Langsung</span>
                  <span className="text-slate-800 font-medium">{selectedEmployee.supervisor?.name || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Lokasi Kantor</span>
                  <span className="text-slate-800">{selectedEmployee.office_location?.name || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Tanggal Bergabung</span>
                  <span className="text-slate-800">
                    {selectedEmployee.join_date
                      ? new Date(selectedEmployee.join_date).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Divisi</span>
                  <span className="text-slate-800 font-medium">{selectedEmployee.division?.name || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Jatah Cuti Tahunan Terpakai</span>
                  <span className="text-slate-800 font-medium">
                    {selectedEmployee.leave_entitlement?.status_label || 'Belum berhak cuti (Masa kerja < 12 bulan)'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(selectedEmployee)}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-xs cursor-pointer"
                >
                  Edit Data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 4: Pop Up Kredensial Karyawan Baru            */}
      {/* ==================================================== */}
      {credentialModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 text-center">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Karyawan Berhasil Didaftarkan!</h3>
            <p className="text-xs text-slate-500 mb-4">
              Harap salin dan berikan kredensial berikut kepada pegawai yang bersangkutan.
            </p>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-left space-y-2 text-xs mb-4">
              <div>
                <span className="text-slate-400 block text-[11px]">Nama Pegawai:</span>
                <span className="font-semibold text-slate-800">{credentialModal.name}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">NIK (Nomor Induk Pegawai 9 Digit):</span>
                <span className="font-mono font-bold text-blue-600 text-sm">{credentialModal.nik}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Email Resmi:</span>
                <span className="text-slate-700">{credentialModal.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Password Awal Sementara:</span>
                <span className="font-mono font-bold text-rose-600 text-sm tracking-wider">
                  {credentialModal.password}
                </span>
              </div>
            </div>

            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] mb-4 text-left">
              ⚠️ Pegawai diwajibkan mengganti password sementara pada saat pertama kali login ke sistem.
            </div>

            <button
              onClick={() => {
                const textToCopy = `Kredensial Presensi Kedinasan:\nNama: ${credentialModal.name}\nNIK: ${credentialModal.nik}\nEmail: ${credentialModal.email}\nPassword: ${credentialModal.password}`;
                navigator.clipboard.writeText(textToCopy);
                setCredentialModal((prev) => ({ ...prev, copied: true }));
                setTimeout(() => {
                  setCredentialModal({ isOpen: false, nik: '', email: '', name: '', password: '', copied: false });
                }, 1000);
              }}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs transition-colors cursor-pointer"
            >
              {credentialModal.copied ? '✓ Tersalin ke Clipboard!' : 'Salin Kredensial & Tutup'}
            </button>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 5: Konfirmasi Hapus Karyawan                  */}
      {/* ==================================================== */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-6 text-center">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Konfirmasi Hapus Karyawan</h3>
            <p className="text-xs text-slate-500 mb-5">
              Apakah Anda yakin ingin menghapus data pegawai <span className="font-semibold text-slate-800">"{deleteModal.employee?.name}"</span>? Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, employee: null })}
                className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={formSubmitting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {formSubmitting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 6: Impor Data Karyawan Massal dari CSV         */}
      {/* ==================================================== */}
      {importModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-xl w-full p-6 text-left space-y-4 my-8">
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">Impor Data Karyawan</h3>
              <button
                type="button"
                onClick={closeImportModal}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Deskripsi Kolom */}
            <p className="text-xs text-slate-600 leading-relaxed">
              Unggah berkas CSV dengan kolom: <span className="font-bold text-slate-800">nama, email, hp, divisi, lokasi, status, tanggal_bergabung (format DD/MM/YY), nik, nik_atasan</span>. Baris yang tidak valid akan dilewati dan dilaporkan.
            </p>

            {/* Kotak Upload & Tombol Unduh Template */}
            <div className="border border-dashed border-sky-300 bg-sky-50/20 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <input
                  type="file"
                  ref={modalFileInputRef}
                  onChange={handleImportModalFileSelect}
                  accept=".csv,text/csv"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => modalFileInputRef.current?.click()}
                  className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0"
                >
                  Choose File
                </button>
                <span className="text-xs text-slate-600 truncate max-w-[180px] sm:max-w-[240px]">
                  {importModal.fileName || 'No file chosen'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                disabled={importModal.downloadingTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>{importModal.downloadingTemplate ? 'Mengunduh...' : 'Unduh Template'}</span>
              </button>
            </div>

            {/* Error Message */}
            {importModal.error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start gap-2">
                <span className="font-bold">Error:</span>
                <span>{importModal.error}</span>
              </div>
            )}

            {/* Hasil Ringkasan Impor */}
            {importModal.result && (
              <div className="space-y-3 pt-1">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between flex-wrap gap-2">
                  <div className="text-xs text-emerald-800">
                    <p className="font-bold">✓ {importModal.result.imported_count} Karyawan Berhasil Diimpor</p>
                    <p className="text-[11px] text-emerald-700">Email sambutan & kredensial login telah otomatis dikirimkan ke masing-masing pegawai.</p>
                  </div>
                  {importModal.result.imported_users?.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadImportCredentials}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                      title="Unduh berkas CSV berisi NIK dan password sementara hasil impor"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Unduh Rekap Kredensial</span>
                    </button>
                  )}
                </div>

                {importModal.result.skipped_count > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-1.5">
                    <p className="font-bold">⚠️ {importModal.result.skipped_count} Baris Dilewati:</p>
                    <div className="max-h-28 overflow-y-auto space-y-1 pr-1 text-[11px]">
                      {importModal.result.errors?.map((err, i) => (
                        <div key={i} className="flex items-start gap-1 text-amber-900">
                          <span className="font-mono font-semibold">Baris {err.row}:</span>
                          <span>{err.reason} {err.name && err.name !== '-' ? `(${err.name})` : ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Footer Modal */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={closeImportModal}
                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={importModal.submitting || !importModal.file}
                onClick={handleSubmitImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold text-xs rounded-lg shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {importModal.submitting ? (
                  <>
                    <svg className="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>Impor Data</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default EmployeePage;
