import { useState, useCallback, useEffect } from 'react';
import employeeService from '../api/employeeService';
import { useAuth } from '../context/AuthContext';

export const useEmployees = () => {
  const { user } = useAuth();
  const isAtasan = user?.role === 'atasan';

  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState({ total: 0, tetap: 0, kontrak: 0, nonaktif: 0 });
  const [divisions, setDivisions] = useState([]);
  const [locations, setLocations] = useState([]);
  const [supervisors, setSupervisors] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filter States
  const [search, setSearch] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [activeTabFilter, setActiveTabFilter] = useState('all'); // 'all', 'tetap', 'kontrak', 'nonaktif'

  // Fetch Karyawan
  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {};
      if (search) params.search = search;
      if (selectedDivision) params.division_id = selectedDivision;

      if (activeTabFilter === 'tetap') {
        params.employment_status = 'tetap';
        params.is_active = true;
      } else if (activeTabFilter === 'kontrak') {
        params.employment_status = 'kontrak';
        params.is_active = true;
      } else if (activeTabFilter === 'nonaktif') {
        params.is_active = false;
      }

      const res = await employeeService.getEmployees(params);
      setEmployees(res.data?.data || []);
      if (res.data?.summary) {
        setSummary(res.data.summary);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat daftar karyawan.');
    } finally {
      setLoading(false);
    }
  }, [search, selectedDivision, activeTabFilter]);

  // Fetch Referensi Dropdown (khusus Admin & Super Admin karena endpoint terproteksi)
  const fetchReferences = useCallback(async () => {
    if (isAtasan) return;
    try {
      const [divRes, locRes, supRes] = await Promise.all([
        employeeService.getDivisions(),
        employeeService.getLocations(),
        employeeService.getSupervisors(),
      ]);
      setDivisions(divRes.data?.data || []);
      setLocations(locRes.data?.data || []);
      setSupervisors(supRes.data?.data || []);
    } catch (err) {
      console.error('Gagal memuat referensi master:', err);
    }
  }, [isAtasan]);

  useEffect(() => {
    fetchReferences();
  }, [fetchReferences]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEmployees();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchEmployees]);

  return {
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
    activeTabFilter,
    setActiveTabFilter,
    fetchEmployees,
  };
};

export default useEmployees;
