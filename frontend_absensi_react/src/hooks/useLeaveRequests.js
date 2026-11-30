import { useState, useEffect, useCallback } from 'react';
import leaveRequestService from '../api/leaveRequestService';

export const useLeaveRequests = () => {
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [activeType, setActiveType] = useState('sakit'); // 'sakit' | 'cuti' | 'dinas'
  const [activeStatus, setActiveStatus] = useState(''); // '' | 'menunggu' | 'disetujui' | 'ditolak'
  const [search, setSearch] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [summary, setSummary] = useState({ total: 0, menunggu: 0, disetujui: 0, ditolak: 0 });
  const [pagination, setPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });

  const [divisions, setDivisions] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leavePolicy, setLeavePolicy] = useState({
    annual_leave_quota: 12,
    cuti_melahirkan_quota: 90,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Ambil data referensi (divisi & karyawan)
  const fetchMetadata = useCallback(async () => {
    try {
      const [divRes, empRes] = await Promise.all([
        leaveRequestService.getDivisions(),
        leaveRequestService.getEmployees(),
      ]);
      setDivisions(divRes.data?.data || []);
      setEmployees(empRes.data?.data || []);
    } catch (err) {
      console.error('Gagal memuat metadata divisi/karyawan:', err);
    }
  }, []);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  // Ambil data perizinan
  const fetchLeaveRequests = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page,
          per_page: 10,
          type: activeType,
        };
        if (activeStatus) params.status = activeStatus;
        if (selectedDivision) params.division_id = selectedDivision;
        if (search) params.search = search;

        const res = await leaveRequestService.getLeaveRequests(params);
        setLeaveRequests(res.data?.data || []);
        if (res.data?.summary) setSummary(res.data.summary);
        if (res.data?.leave_policy) setLeavePolicy(res.data.leave_policy);
        if (res.data?.pagination) setPagination(res.data.pagination);
      } catch (err) {
        console.error('Gagal memuat daftar pengajuan:', err);
        setError(err.response?.data?.message || 'Gagal memuat daftar pengajuan.');
      } finally {
        setLoading(false);
      }
    },
    [activeType, activeStatus, selectedDivision, search]
  );

  useEffect(() => {
    fetchLeaveRequests(1);
  }, [fetchLeaveRequests]);

  return {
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
    leavePolicy,
    loading,
    error,
    setError,
    successMessage,
    setSuccessMessage,
    fetchLeaveRequests,
  };
};

export default useLeaveRequests;
