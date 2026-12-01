import { useState, useCallback, useEffect } from 'react';
import masterDataService from '../api/masterDataService';

export const useMasterData = (activeTab = 'divisions') => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Data states
  const [divisions, setDivisions] = useState([]);
  const [locations, setLocations] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [dashboardUsers, setDashboardUsers] = useState([]);
  const [leaders, setLeaders] = useState([]);

  // Fetch helpers
  const fetchDivisions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await masterDataService.getDivisions();
      setDivisions(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat data divisi.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLocations = useCallback(async () => {
    try {
      setLoading(true);
      const res = await masterDataService.getLocations();
      setLocations(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat data lokasi kantor.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchShifts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await masterDataService.getShifts();
      setShifts(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat data shift.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHolidays = useCallback(async () => {
    try {
      setLoading(true);
      const res = await masterDataService.getHolidays();
      setHolidays(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat data hari libur.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDashboardUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await masterDataService.getDashboardUsers();
      setDashboardUsers(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat data pengguna dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLeaders = useCallback(async () => {
    try {
      const res = await masterDataService.getLeaders();
      setLeaders(res.data?.data || []);
    } catch (err) {
      console.error('Gagal mengambil daftar kandidat kepala divisi:', err);
    }
  }, []);

  // Fetch data on active tab switch
  useEffect(() => {
    setError(null);
    setSuccessMessage(null);
    if (activeTab === 'divisions') {
      fetchDivisions();
      fetchLeaders();
    } else if (activeTab === 'locations') {
      fetchLocations();
    } else if (activeTab === 'shifts') {
      fetchShifts();
    } else if (activeTab === 'holidays') {
      fetchHolidays();
    } else if (activeTab === 'dashboardUsers') {
      fetchDashboardUsers();
      fetchDivisions();
      fetchLocations();
    }
  }, [activeTab, fetchDivisions, fetchLocations, fetchShifts, fetchHolidays, fetchDashboardUsers, fetchLeaders]);

  return {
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
    fetchLeaders,
  };
};

export default useMasterData;
