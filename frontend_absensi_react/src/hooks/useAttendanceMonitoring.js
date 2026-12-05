import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import attendanceMonitoringService from '../api/attendanceMonitoringService';

export const useAttendanceMonitoring = () => {
  const [searchParams] = useSearchParams();
  const initialDate = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const initialTab = searchParams.get('tab');
  const initialFilter = searchParams.get('filter');
  let initialStatus = '';
  if (initialFilter === 'suspicious') initialStatus = 'mencurigakan';
  else if (initialFilter === 'manual') initialStatus = 'presensi_manual';
  else if (initialFilter === 'belum_pulang') initialStatus = 'belum_absen_pulang';
  else if (initialFilter) initialStatus = initialFilter;

  const [activeTab, setActiveTab] = useState(
    ['harian', 'bulanan', 'koreksi'].includes(initialTab) ? initialTab : 'harian'
  ); // 'harian' | 'bulanan' | 'koreksi'
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedMonth, setSelectedMonth] = useState(initialDate.slice(0, 7));
  const [activeStatus, setActiveStatus] = useState(initialStatus);
  const [correctionStatus, setCorrectionStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedDivision, setSelectedDivision] = useState(searchParams.get('division_id') || '');

  // Data Harian
  const [dailyAttendances, setDailyAttendances] = useState([]);
  const [dailySummary, setDailySummary] = useState({
    semua: 0,
    tepat_waktu: 0,
    terlambat: 0,
    belum_absen_pulang: 0,
    presensi_manual: 0,
    mencurigakan: 0,
    sakit: 0,
    cuti: 0,
    dinas: 0,
    belum_absen: 0,
    alpha: 0,
  });
  const [dailyPagination, setDailyPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });

  // Data Bulanan
  const [monthlyRecords, setMonthlyRecords] = useState([]);

  // Data Usulan Koreksi
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [correctionSummary, setCorrectionSummary] = useState({
    total: 0,
    menunggu: 0,
    disetujui: 0,
    ditolak: 0,
  });
  const [correctionPagination, setCorrectionPagination] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
  });

  // Referensi
  const [divisions, setDivisions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Ambil referensi divisi
  useEffect(() => {
    attendanceMonitoringService.getDivisions()
      .then((res) => setDivisions(res.data?.data || []))
      .catch((err) => console.error('Gagal ambil divisi:', err));
  }, []);

  // Fetch Kehadiran Harian
  const fetchDailyAttendances = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page,
          per_page: 10,
          date: selectedDate,
        };
        if (activeStatus) params.status = activeStatus;
        if (selectedDivision) params.division_id = selectedDivision;
        if (search) params.search = search;

        const res = await attendanceMonitoringService.getDailyAttendances(params);
        setDailyAttendances(res.data?.data || []);
        if (res.data?.summary) setDailySummary(res.data.summary);
        if (res.data?.pagination) setDailyPagination(res.data.pagination);
      } catch (err) {
        console.error('Gagal memuat kehadiran harian:', err);
        setError(err.response?.data?.message || 'Gagal memuat data kehadiran harian.');
      } finally {
        setLoading(false);
      }
    },
    [selectedDate, activeStatus, selectedDivision, search]
  );

  // Fetch Rekap Bulanan
  const fetchMonthlyReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        month: selectedMonth,
      };
      if (selectedDivision) params.division_id = selectedDivision;
      if (search) params.search = search;

      const res = await attendanceMonitoringService.getMonthlyReport(params);
      setMonthlyRecords(res.data?.data || []);
    } catch (err) {
      console.error('Gagal memuat rekap bulanan:', err);
      setError(err.response?.data?.message || 'Gagal memuat rekap kehadiran bulanan.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedDivision, search]);

  // Fetch Usulan Koreksi
  const fetchCorrectionRequests = useCallback(
    async (page = 1, showLoader = true) => {
      if (showLoader) {
        setLoading(true);
        setError(null);
      }
      try {
        const params = { page, per_page: 15 };
        if (correctionStatus) params.status = correctionStatus;
        if (selectedDivision) params.division_id = selectedDivision;
        if (search) params.search = search;

        const res = await attendanceMonitoringService.getCorrectionRequests(params);
        setCorrectionRequests(res.data?.data || []);
        if (res.data?.summary) setCorrectionSummary(res.data.summary);
        if (res.data?.pagination) setCorrectionPagination(res.data.pagination);
      } catch (err) {
        if (showLoader) {
          console.error('Gagal memuat usulan koreksi:', err);
          setError(err.response?.data?.message || 'Gagal memuat daftar usulan koreksi.');
        }
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [correctionStatus, selectedDivision, search]
  );

  // Ambil ringkasan badge koreksi agar tetap akurat saat di tab Harian/Bulanan
  useEffect(() => {
    fetchCorrectionRequests(1, false);
  }, [fetchCorrectionRequests]);

  useEffect(() => {
    if (activeTab === 'harian') {
      fetchDailyAttendances(1);
    } else if (activeTab === 'bulanan') {
      fetchMonthlyReport();
    } else if (activeTab === 'koreksi') {
      fetchCorrectionRequests(1, true);
    }
  }, [activeTab, fetchDailyAttendances, fetchMonthlyReport, fetchCorrectionRequests]);

  return {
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
  };
};

export default useAttendanceMonitoring;
