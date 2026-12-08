import { useState, useEffect, useCallback } from 'react';
import dashboardService from '../api/dashboardService';
import { useAuth } from '../context/AuthContext';

export const useDashboard = () => {
  const { user } = useAuth();
  const getTodayString = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const [date, setDate] = useState(getTodayString());
  const [divisionId, setDivisionId] = useState(
    user?.role === 'atasan' ? (user.division_id || '') : ''
  );
  const [summary, setSummary] = useState(null);
  const [divisions, setDivisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = { date };
      if (divisionId) {
        params.division_id = divisionId;
      }

      const res = await dashboardService.getSummary(params);
      setSummary(res.data || res);
    } catch (err) {
      console.error('Gagal mengambil data dashboard:', err);
      setError(err.response?.data?.message || err.message || 'Gagal memuat ringkasan dashboard.');
    } finally {
      setLoading(false);
    }
  }, [date, divisionId]);

  useEffect(() => {
    if (user?.role === 'atasan') return;
    // Muat daftar divisi untuk filter (hanya Super Admin & Admin)
    const loadDivisions = async () => {
      try {
        const res = await dashboardService.getDivisions();
        const items = res.data || res || [];
        setDivisions(Array.isArray(items) ? items : []);
      } catch (err) {
        console.warn('Gagal memuat daftar divisi:', err);
      }
    };
    loadDivisions();
  }, [user?.role]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  return {
    summary,
    loading,
    error,
    date,
    setDate,
    divisionId,
    setDivisionId,
    divisions,
    setDivisions,
    refresh: fetchSummary,
  };
};

export default useDashboard;
