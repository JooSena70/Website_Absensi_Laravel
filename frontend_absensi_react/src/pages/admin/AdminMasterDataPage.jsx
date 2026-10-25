import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import AppLayout from '../../components/AppLayout';
import DivisionTab from '../../components/master-data/DivisionTab';
import LocationTab from '../../components/master-data/LocationTab';
import ShiftTab from '../../components/master-data/ShiftTab';
import HolidayTab from '../../components/master-data/HolidayTab';
import SettingsTab from '../../components/master-data/SettingsTab';
import './AdminMasterDataPage.css';

export const AdminMasterDataPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') || 'divisions';
  const [activeTab, setActiveTab] = useState(tabParam);

  // Sinkronkan tab aktif saat URL search params berubah
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && tab !== activeTab) {
      setActiveTab(tab);
    }
  }, [searchParams, activeTab]);


  const getPageTitle = () => {
    switch (activeTab) {
      case 'divisions':
        return 'Master Data Divisi';
      case 'locations':
        return 'Master Data Kantor';
      case 'shifts':
        return 'Master Data Shift';
      case 'holidays':
        return 'Master Data Hari Libur';
      case 'settings':
        return 'Setting Presensi';
      default:
        return 'Master Data Divisi';
    }
  };

  return (
    <AppLayout title={getPageTitle()}>
      <div className="admin-master-container">

        {/* Konten Tab Mandiri */}
        {activeTab === 'divisions' && <DivisionTab />}
        {activeTab === 'locations' && <LocationTab />}
        {activeTab === 'shifts' && <ShiftTab />}
        {activeTab === 'holidays' && <HolidayTab />}
        {activeTab === 'settings' && <SettingsTab />}
      </div>
    </AppLayout>
  );
};

export default AdminMasterDataPage;
