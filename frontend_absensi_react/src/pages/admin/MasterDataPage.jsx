import { useState, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import useMasterData from '../../hooks/useMasterData';
import masterDataService from '../../api/masterDataService';
import { useAuth } from '../../context/AuthContext';

// Helper pemotong karakter sesuai ketentuan PRD & User Rules
export const formatTruncatedName = (name, max = 18) => {
  if (!name) return '-';
  const str = String(name).trim();
  return str.length > max ? `${str.slice(0, max)}...` : str;
};

export const formatTruncatedAddress = (addr, max = 30) => {
  if (!addr) return '-';
  const str = String(addr).trim();
  return str.length > max ? `${str.slice(0, max)}...` : str;
};

// Helper pemformat hari kerja (mengubah 1,2,3,4,5 menjadi Senin - Jumat)
export const formatWorkDays = (workDays) => {
  if (!workDays) return 'Senin - Jumat';
  if (/[a-zA-Z]/.test(workDays)) {
    return workDays;
  }
  const dayNames = {
    '1': 'Senin',
    '2': 'Selasa',
    '3': 'Rabu',
    '4': 'Kamis',
    '5': 'Jumat',
    '6': 'Sabtu',
    '7': 'Minggu',
  };
  const parts = String(workDays).split(/[,-]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return 'Senin - Jumat';
  if (parts.length === 1) return dayNames[parts[0]] || parts[0];
  const first = dayNames[parts[0]] || parts[0];
  const last = dayNames[parts[parts.length - 1]] || parts[parts.length - 1];
  return `${first} - ${last}`;
};

export const MasterDataPage = () => {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('divisions'); // divisions, locations, shifts, holidays, dashboardUsers
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const {
    loading,
    error,
    setError,
    successMessage,
    setSuccessMessage,
    divisions,
    locations,
    shifts,
    holidays,
    dashboardUsers,
    leaders,
    fetchDivisions,
    fetchLocations,
    fetchShifts,
    fetchHolidays,
    fetchDashboardUsers,
  } = useMasterData(activeTab);

  // Modal States
  const [modalType, setModalType] = useState(null); // 'division', 'location', 'shift', 'holiday', 'dashboardUser'
  const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({});
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Delete Confirmation Modal State
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    item: null,
    type: null, // 'division', 'location', 'holiday', 'dashboardUser'
    title: '',
  });

  // Credential Modal State (untuk user baru)
  const [credentialModal, setCredentialModal] = useState({
    isOpen: false,
    nik: '',
    email: '',
    name: '',
    password: '',
    copied: false,
  });

  // Reset pagination saat ganti tab
  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    setCurrentPage(1);
    setError(null);
    setSuccessMessage(null);
  };

  // ----------------------------------------------------
  // Handlers Buka Modal Form
  // ----------------------------------------------------
  const openCreateModal = () => {
    setFormError(null);
    setModalMode('create');
    setEditingItem(null);

    if (activeTab === 'divisions') {
      setFormData({
        name: '',
        code: '',
        leader_id: '',
        is_active: true,
      });
      setModalType('division');
    } else if (activeTab === 'locations') {
      setFormData({
        name: '',
        address: '',
        latitude: '',
        longitude: '',
        radius_m: 100,
        is_active: true,
      });
      setModalType('location');
    } else if (activeTab === 'shifts') {
      setFormData({
        name: '',
        is_off: false,
        start_time: '08:00',
        end_time: '16:00',
        first_day: 'Senin',
        last_day: 'Jumat',
        late_tolerance_min: 15,
        is_active: true,
      });
      setModalType('shift');
    } else if (activeTab === 'holidays') {
      setFormData({
        date: '',
        name: '',
      });
      setModalType('holiday');
    } else if (activeTab === 'dashboardUsers') {
      setFormData({
        name: '',
        email: '',
        role: currentUser?.role === 'super_admin' ? 'admin' : 'atasan',
        division_id: '',
        office_location_id: '',
        is_active: true,
      });
      setModalType('dashboardUser');
    }
  };

  const openEditModal = (item) => {
    setFormError(null);
    setModalMode('edit');
    setEditingItem(item);

    if (activeTab === 'divisions') {
      setFormData({
        name: item.name || '',
        code: item.code || '',
        leader_id: item.leader_id || '',
        is_active: Boolean(item.is_active),
      });
      setModalType('division');
    } else if (activeTab === 'locations') {
      setFormData({
        name: item.name || '',
        address: item.address || '',
        latitude: item.latitude || '',
        longitude: item.longitude || '',
        radius_m: item.radius_m || 100,
        is_active: Boolean(item.is_active),
      });
      setModalType('location');
    } else if (activeTab === 'shifts') {
      const formattedDays = formatWorkDays(item.work_days || 'Senin - Jumat');
      const parts = formattedDays.split('-').map((s) => s.trim());
      setFormData({
        name: item.name || '',
        is_off: Boolean(item.is_off),
        start_time: item.start_time?.slice(0, 5) || '08:00',
        end_time: item.end_time?.slice(0, 5) || '16:00',
        first_day: parts[0] || 'Senin',
        last_day: parts[1] || 'Jumat',
        late_tolerance_min: item.late_tolerance_min ?? 15,
        is_active: item.is_active ?? true,
      });
      setModalType('shift');
    } else if (activeTab === 'dashboardUsers') {
      setFormData({
        name: item.name || '',
        email: item.email || '',
        role: item.role || 'admin',
        division_id: item.division_id || '',
        office_location_id: item.office_location_id || '',
        is_active: Boolean(item.is_active),
      });
      setModalType('dashboardUser');
    }
  };

  const closeModal = () => {
    setModalType(null);
    setEditingItem(null);
    setFormData({});
    setFormError(null);
  };

  // ----------------------------------------------------
  // Submit Form (Create / Update)
  // ----------------------------------------------------
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormSubmitting(true);
    setFormError(null);

    try {
      if (modalType === 'division') {
        if (modalMode === 'create') {
          await masterDataService.createDivision(formData);
          setSuccessMessage('Divisi berhasil ditambahkan.');
        } else {
          await masterDataService.updateDivision(editingItem.id, {
            name: formData.name,
            leader_id: formData.leader_id || null,
            is_active: formData.is_active,
          });
          setSuccessMessage('Divisi berhasil diperbarui.');
        }
        await fetchDivisions();
      } else if (modalType === 'location') {
        if (modalMode === 'create') {
          await masterDataService.createLocation(formData);
          setSuccessMessage('Lokasi kantor berhasil ditambahkan.');
        } else {
          await masterDataService.updateLocation(editingItem.id, formData);
          setSuccessMessage('Lokasi kantor berhasil diperbarui.');
        }
        await fetchLocations();
      } else if (modalType === 'shift') {
        const isOff = Boolean(formData.is_off);
        const payload = {
          name: (formData.name || '').trim(),
          is_off: isOff,
          start_time: isOff ? null : formData.start_time,
          end_time: isOff ? null : formData.end_time,
          work_days: isOff ? 'Fleksibel' : `${formData.first_day || 'Senin'} - ${formData.last_day || 'Jumat'}`,
          late_tolerance_min: isOff ? 0 : Number(formData.late_tolerance_min ?? 15),
          is_active: formData.is_active ?? true,
        };
        if (modalMode === 'create') {
          await masterDataService.createShift(payload);
          setSuccessMessage('Template shift baru berhasil ditambahkan.');
        } else {
          await masterDataService.updateShift(editingItem.id, payload);
          setSuccessMessage('Shift kerja berhasil diperbarui.');
        }
        await fetchShifts();
      } else if (modalType === 'holiday') {
        await masterDataService.createHoliday(formData);
        setSuccessMessage('Hari libur berhasil ditambahkan.');
        await fetchHolidays();
      } else if (modalType === 'dashboardUser') {
        const payload = {
          ...formData,
          division_id: formData.division_id || null,
          office_location_id: formData.office_location_id || null,
        };
        if (modalMode === 'create') {
          const res = await masterDataService.createDashboardUser(payload);
          setSuccessMessage('Pengguna dashboard berhasil ditambahkan.');
          // Tampilkan pop up kredensial awal
          setCredentialModal({
            isOpen: true,
            nik: res.data?.data?.employee_id || '',
            name: res.data?.data?.name || formData.name,
            email: res.data?.data?.email || formData.email,
            password: res.data?.initial_password || '',
            copied: false,
          });
        } else {
          await masterDataService.updateDashboardUser(editingItem.id, payload);
          setSuccessMessage('Data pengguna dashboard berhasil diperbarui.');
        }
        await fetchDashboardUsers();
      }

      closeModal();
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
        (err.response?.data?.errors ? Object.values(err.response.data.errors).flat().join(' ') : 'Terjadi kesalahan.')
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  // ----------------------------------------------------
  // Delete Confirmation Handlers
  // ----------------------------------------------------
  const promptDelete = (item, type, title) => {
    setDeleteModal({
      isOpen: true,
      item,
      type,
      title,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.item) return;
    setFormSubmitting(true);
    setError(null);

    try {
      const { item, type } = deleteModal;
      if (type === 'division') {
        await masterDataService.deleteDivision(item.id);
        setSuccessMessage(`Divisi "${item.name}" berhasil dihapus.`);
        await fetchDivisions();
      } else if (type === 'location') {
        await masterDataService.deleteLocation(item.id);
        setSuccessMessage(`Lokasi kantor "${item.name}" berhasil dihapus.`);
        await fetchLocations();
      } else if (type === 'shift') {
        await masterDataService.deleteShift(item.id);
        setSuccessMessage(`Template shift "${item.name}" berhasil dihapus.`);
        await fetchShifts();
      } else if (type === 'holiday') {
        await masterDataService.deleteHoliday(item.id);
        setSuccessMessage('Hari libur berhasil dihapus.');
        await fetchHolidays();
      } else if (type === 'dashboardUser') {
        await masterDataService.deleteDashboardUser(item.id);
        setSuccessMessage(`Pengguna "${item.name}" berhasil dihapus.`);
        await fetchDashboardUsers();
      }
      setDeleteModal({ isOpen: false, item: null, type: null, title: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus data.');
      setDeleteModal({ isOpen: false, item: null, type: null, title: '' });
    } finally {
      setFormSubmitting(false);
    }
  };

  // ----------------------------------------------------
  // Filter & Pagination Logic
  // ----------------------------------------------------
  const currentList = useMemo(() => {
    switch (activeTab) {
      case 'divisions':
        return divisions;
      case 'locations':
        return locations;
      case 'shifts':
        return shifts;
      case 'holidays':
        return holidays;
      case 'dashboardUsers':
        return dashboardUsers;
      default:
        return [];
    }
  }, [activeTab, divisions, locations, shifts, holidays, dashboardUsers]);

  const totalItems = currentList.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return currentList.slice(start, start + itemsPerPage);
  }, [currentList, currentPage]);

  const startEntry = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endEntry = Math.min(currentPage * itemsPerPage, totalItems);

  // Tab dynamic title for Add button
  const getAddButtonText = () => {
    switch (activeTab) {
      case 'divisions':
        return 'Tambah Divisi +';
      case 'locations':
        return 'Tambah Kantor +';
      case 'shifts':
        return 'Tambah Shift +';
      case 'holidays':
        return 'Tambah Hari Libur +';
      case 'dashboardUsers':
        return 'Tambah Pengguna +';
      default:
        return null;
    }
  };

  return (
    <AppLayout title="Master Data">
      <div className="w-full space-y-4">
        {/* Header Section */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Master Data</h1>
          {getAddButtonText() && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white text-sm font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              {getAddButtonText()}
            </button>
          )}
        </div>

        {/* Feedback Alerts */}
        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-sm flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 font-bold ml-2">
              ✕
            </button>
          </div>
        )}
        {successMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-sm flex items-center justify-between">
            <span>{successMessage}</span>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700 font-bold ml-2">
              ✕
            </button>
          </div>
        )}

        {/* Main Card with Tabs and Table */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          {/* Tab Navigation Bar */}
          <div className="p-4 border-b border-slate-200/80 bg-white">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'divisions', label: 'Divisi' },
                { id: 'locations', label: 'Lokasi Kantor' },
                { id: 'shifts', label: 'Shift Kerja' },
                { id: 'holidays', label: 'Hari Libur' },
                { id: 'dashboardUsers', label: 'Dashboard User' },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs'
                        : 'bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Table Container - FIXED TO 1 PAGE (Zero horizontal scrollbar) */}
          <div className="w-full">
            {loading ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                Memuat data master...
              </div>
            ) : paginatedItems.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-sm">
                Belum ada data pada kategori ini.
              </div>
            ) : (
              <table className="table-fixed w-full text-left text-xs text-slate-600">
                {/* 1. Tab Divisi */}
                {activeTab === 'divisions' && (
                  <>
                    <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4 w-[24%]">Divisi</th>
                        <th className="py-3 px-4 w-[12%]">Kode</th>
                        <th className="py-3 px-4 w-[26%]">Kepala Divisi</th>
                        <th className="py-3 px-4 w-[16%]">Jumlah Karyawan</th>
                        <th className="py-3 px-4 w-[12%]">Status</th>
                        <th className="py-3 px-4 w-[10%] text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedItems.map((div) => (
                        <tr key={div.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-medium text-slate-900 truncate" title={div.name}>
                            {div.name}
                          </td>
                          <td className="py-3 px-4 text-slate-600 font-mono">{div.code}</td>
                          <td className="py-3 px-4 text-slate-800 truncate" title={div.leader?.name || '-'}>
                            {formatTruncatedName(div.leader?.name, 18)}
                          </td>
                          <td className="py-3 px-4 text-slate-700">{div.users_count ?? 0}</td>
                          <td className="py-3 px-4">
                            {div.is_active ? (
                              <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => openEditModal(div)}
                                className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                                title="Edit Divisi"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => promptDelete(div, 'division', div.name)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Hapus Divisi"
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
                  </>
                )}

                {/* 2. Tab Lokasi Kantor */}
                {activeTab === 'locations' && (
                  <>
                    <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4 w-[22%]">Nama Kantor</th>
                        <th className="py-3 px-4 w-[30%]">Alamat</th>
                        <th className="py-3 px-4 w-[20%]">Koordinat</th>
                        <th className="py-3 px-4 w-[12%]">Radius Presensi</th>
                        <th className="py-3 px-4 w-[8%]">Status</th>
                        <th className="py-3 px-4 w-[8%] text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedItems.map((loc) => (
                        <tr key={loc.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-medium text-slate-900 truncate" title={loc.name}>
                            {loc.name}
                          </td>
                          <td className="py-3 px-4 text-slate-700 truncate" title={loc.address || '-'}>
                            {formatTruncatedAddress(loc.address, 30)}
                          </td>
                          <td className="py-3 px-4 text-slate-600 font-mono text-[11px] truncate">
                            {loc.latitude}, {loc.longitude}
                          </td>
                          <td className="py-3 px-4 text-slate-700">{loc.radius_m} Meter</td>
                          <td className="py-3 px-4">
                            {loc.is_active ? (
                              <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => openEditModal(loc)}
                                className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                                title="Edit Kantor"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => promptDelete(loc, 'location', loc.name)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Hapus Kantor"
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
                  </>
                )}

                {/* 3. Tab Shift Kerja (Template Global) */}
                {activeTab === 'shifts' && (
                  <>
                    <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4 w-[28%]">Nama Shift</th>
                        <th className="py-3 px-4 w-[16%]">Jam Masuk</th>
                        <th className="py-3 px-4 w-[16%]">Jam Pulang</th>
                        <th className="py-3 px-4 w-[16%]">Toleransi</th>
                        <th className="py-3 px-4 w-[12%]">Status</th>
                        <th className="py-3 px-4 w-[12%] text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedItems.map((shift) => (
                        <tr key={shift.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                                shift.is_off
                                  ? 'bg-slate-100 text-slate-700 border-slate-200'
                                  : 'bg-sky-50 text-sky-700 border-sky-200'
                              }`}
                            >
                              {shift.name}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-800 font-mono">
                            {shift.is_off ? 'Libur / Off' : `${shift.start_time?.slice(0, 5)} WIB`}
                          </td>
                          <td className="py-3 px-4 text-slate-800 font-mono">
                            {shift.is_off ? '-' : `${shift.end_time?.slice(0, 5)} WIB`}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {shift.is_off ? '-' : `${shift.late_tolerance_min ?? 15} menit`}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                shift.is_active
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {shift.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => openEditModal(shift)}
                                className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                                title="Edit Shift"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => promptDelete(shift, 'shift', `Hapus Template Shift "${shift.name}"?`)}
                                className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Hapus Shift"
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
                  </>
                )}

                {/* 4. Tab Hari Libur */}
                {activeTab === 'holidays' && (
                  <>
                    <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4 w-[30%]">Tanggal</th>
                        <th className="py-3 px-4 w-[60%]">Keterangan</th>
                        <th className="py-3 px-4 w-[10%] text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedItems.map((hol) => (
                        <tr key={hol.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {new Date(hol.date).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3 px-4 text-slate-700">{hol.name}</td>
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => promptDelete(hol, 'holiday', hol.name)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                              title="Hapus Hari Libur"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}

                {/* 5. Tab Dashboard User */}
                {activeTab === 'dashboardUsers' && (
                  <>
                    <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-700 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-4 w-[24%]">Nama</th>
                        <th className="py-3 px-4 w-[14%]">NIK</th>
                        <th className="py-3 px-4 w-[12%]">Peran</th>
                        <th className="py-3 px-4 w-[18%]">Divisi</th>
                        <th className="py-3 px-4 w-[16%]">Lokasi Kantor</th>
                        <th className="py-3 px-4 w-[8%]">Status</th>
                        <th className="py-3 px-4 w-[8%] text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedItems.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900 truncate" title={u.name}>
                              {formatTruncatedName(u.name, 18)}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">{u.email}</div>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700">{u.employee_id}</td>
                          <td className="py-3 px-4 text-slate-800 capitalize">
                            {u.role === 'super_admin' ? 'Super Admin' : u.role === 'admin' ? 'Admin' : 'Atasan'}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {u.division?.name || '-'}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {u.office_location?.name || '-'}
                          </td>
                          <td className="py-3 px-4">
                            {u.is_active ? (
                              <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {/* Admin tidak boleh mengedit Super Admin */}
                              {!(currentUser?.role === 'admin' && u.role === 'super_admin') && (
                                <button
                                  onClick={() => openEditModal(u)}
                                  className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                                  title="Edit Pengguna"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                              )}
                              {/* Tidak boleh menghapus diri sendiri atau Admin menghapus Super Admin */}
                              {currentUser?.id !== u.id && !(currentUser?.role === 'admin' && u.role === 'super_admin') && (
                                <button
                                  onClick={() => promptDelete(u, 'dashboardUser', u.name)}
                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                  title="Hapus Pengguna"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                )}
              </table>
            )}
          </div>

          {/* Table Footer with Pagination */}
          <div className="p-3.5 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Menampilkan <span className="font-semibold text-slate-700">{startEntry}</span> baris data dari{' '}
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
      {/* MODAL 1: Tambah / Edit Divisi */}
      {/* ==================================================== */}
      {modalType === 'division' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">
                {modalMode === 'create' ? 'Tambah Divisi' : 'Edit Divisi'}
              </h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nama Divisi</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: Keamanan"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Kode Divisi</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      disabled={modalMode === 'edit'}
                      maxLength={10}
                      value={formData.code || ''}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      placeholder="Tidak boleh sama"
                      className={`w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                        modalMode === 'edit' ? 'bg-slate-100 text-slate-500 cursor-not-allowed pr-8' : ''
                      }`}
                    />
                    {modalMode === 'edit' && (
                      <span className="absolute right-2.5 top-2.5 text-slate-400 text-xs" title="Kode permanen">
                        🔒
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Kepala Divisi</label>
                <select
                  value={formData.leader_id || ''}
                  onChange={(e) => setFormData({ ...formData, leader_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                >
                  <option value="">-- Pilih Kepala Divisi --</option>
                  {leaders.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.name} ({lead.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="div_is_active"
                  checked={Boolean(formData.is_active)}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <label htmlFor="div_is_active" className="font-medium text-slate-700 cursor-pointer">
                  Status Aktif
                </label>
              </div>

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
      {/* MODAL 2: Tambah / Edit Lokasi Kantor */}
      {/* ==================================================== */}
      {modalType === 'location' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">
                {modalMode === 'create' ? 'Tambah Kantor' : 'Edit Kantor'}
              </h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nama Kantor</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Kantor Pusat"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Alamat</label>
                <input
                  type="text"
                  required
                  value={formData.address || ''}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Jl. ABC..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.latitude || ''}
                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                    placeholder="-6.910372"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.longitude || ''}
                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                    placeholder="107.615727"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Radius Presensi (Dalam Meter)</label>
                <input
                  type="number"
                  required
                  min={10}
                  max={5000}
                  value={formData.radius_m || ''}
                  onChange={(e) => setFormData({ ...formData, radius_m: e.target.value })}
                  placeholder="100"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="loc_is_active"
                  checked={Boolean(formData.is_active)}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <label htmlFor="loc_is_active" className="font-medium text-slate-700 cursor-pointer">
                  Status Aktif
                </label>
              </div>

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
      {/* MODAL 3: Tambah / Edit Template Shift */}
      {/* ==================================================== */}
      {modalType === 'shift' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">
                {modalMode === 'create' ? 'Tambah Template Shift' : 'Edit Template Shift'}
              </h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nama Shift (Unik)</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Shift Pagi atau Libur"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(formData.is_off)}
                  onChange={(e) => setFormData({ ...formData, is_off: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Template Hari Libur / Off (tanpa jam kerja wajib)</span>
              </label>

              {!formData.is_off && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Jam Masuk</label>
                      <input
                        type="time"
                        required
                        value={formData.start_time || ''}
                        onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Jam Pulang</label>
                      <input
                        type="time"
                        required
                        value={formData.end_time || ''}
                        onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Toleransi Keterlambatan (Menit)</label>
                    <input
                      type="number"
                      min="0"
                      max="120"
                      required
                      value={formData.late_tolerance_min ?? 15}
                      onChange={(e) => setFormData({ ...formData, late_tolerance_min: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                </>
              )}

              <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_active ?? true}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Status Aktif</span>
              </label>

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
      {/* MODAL 4: Tambah Hari Libur */}
      {/* ==================================================== */}
      {modalType === 'holiday' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">Tambah Hari Libur</h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={formData.date || ''}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Keterangan</label>
                <input
                  type="text"
                  required
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Hari Raya Idul Fitri"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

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
      {/* MODAL 5: Tambah / Edit Dashboard User */}
      {/* ==================================================== */}
      {modalType === 'dashboardUser' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900">
                {modalMode === 'create' ? 'Tambah Dashboard User' : 'Edit Dashboard User'}
              </h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer">
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nama</label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Nama Lengkap"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={formData.email || ''}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@instansi.go.id"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Peran</label>
                <select
                  value={formData.role || (currentUser?.role === 'super_admin' ? 'admin' : 'atasan')}
                  disabled={currentUser?.role === 'admin' && modalMode === 'edit' && editingItem?.role === 'admin'}
                  onChange={(e) => {
                    setFormData({
                      ...formData,
                      role: e.target.value,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white disabled:bg-slate-100 disabled:text-slate-500"
                >
                  {/* Super Admin dapat memilih Super Admin, Admin, Atasan. Admin hanya dapat membuat peran Atasan. */}
                  {currentUser?.role === 'super_admin' && (
                    <option value="super_admin">Super Admin</option>
                  )}
                  {(currentUser?.role === 'super_admin' || (modalMode === 'edit' && editingItem?.role === 'admin')) && (
                    <option value="admin">Admin</option>
                  )}
                  <option value="atasan">Atasan</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Divisi *</label>
                  <select
                    required
                    value={formData.division_id || ''}
                    onChange={(e) => setFormData({ ...formData, division_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">-- Pilih Divisi --</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Lokasi Kantor *</label>
                  <select
                    required
                    value={formData.office_location_id || ''}
                    onChange={(e) => setFormData({ ...formData, office_location_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">-- Pilih Lokasi --</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="user_is_active"
                  checked={Boolean(formData.is_active)}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <label htmlFor="user_is_active" className="font-medium text-slate-700 cursor-pointer">
                  Status Aktif
                </label>
              </div>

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
      {/* MODAL 6: Pop Up Kredensial Awal User Baru */}
      {/* ==================================================== */}
      {credentialModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 text-center">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Pengguna Baru Berhasil Dibuat!</h3>
            <p className="text-xs text-slate-500 mb-4">
              Harap salin dan berikan kredensial berikut kepada pengguna yang bersangkutan.
            </p>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-left space-y-2 text-xs mb-4">
              <div>
                <span className="text-slate-400 block text-[11px]">Nama:</span>
                <span className="font-semibold text-slate-800">{credentialModal.name}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">NIK (Nomor Induk 9 Digit):</span>
                <span className="font-mono font-bold text-blue-600 text-sm">{credentialModal.nik}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Email:</span>
                <span className="text-slate-700">{credentialModal.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Password Awal:</span>
                <span className="font-mono font-bold text-rose-600 text-sm tracking-wider">
                  {credentialModal.password}
                </span>
              </div>
            </div>

            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] mb-4 text-left">
              ⚠️ Pengguna diwajibkan mengganti password pada saat pertama kali login ke sistem.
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
      {/* MODAL 7: Konfirmasi Hapus Data */}
      {/* ==================================================== */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-6 text-center">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Konfirmasi Hapus</h3>
            <p className="text-xs text-slate-500 mb-5">
              Apakah Anda yakin ingin menghapus <span className="font-semibold text-slate-800">"{deleteModal.title}"</span>? Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, item: null, type: null, title: '' })}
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
    </AppLayout>
  );
};

export default MasterDataPage;