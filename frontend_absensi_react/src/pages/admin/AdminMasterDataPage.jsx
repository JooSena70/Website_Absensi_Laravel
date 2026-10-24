import { useState } from 'react';
import AppLayout from '../../components/AppLayout';
import DivisionTab from '../../components/master-data/DivisionTab';
import LocationTab from '../../components/master-data/LocationTab';
import ShiftTab from '../../components/master-data/ShiftTab';
import HolidayTab from '../../components/master-data/HolidayTab';
import SettingsTab from '../../components/master-data/SettingsTab';
import './AdminMasterDataPage.css';

export const AdminMasterDataPage = () => {
  // Tab aktif: 'divisions' | 'locations' | 'shifts' | 'holidays' | 'settings'
  const [activeTab, setActiveTab] = useState('divisions');

  return (
    <AppLayout title="Master Data (Administrator)">
      <div className="admin-master-container">
        {/* Navigasi Tab */}
        <div className="master-tabs">
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'divisions' ? 'active' : ''}`}
            onClick={() => setActiveTab('divisions')}
          >
            🏢 Divisi
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'locations' ? 'active' : ''}`}
            onClick={() => setActiveTab('locations')}
          >
            📍 Lokasi Kantor
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'shifts' ? 'active' : ''}`}
            onClick={() => setActiveTab('shifts')}
          >
            ⏰ Shift Kerja
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'holidays' ? 'active' : ''}`}
            onClick={() => setActiveTab('holidays')}
          >
            📅 Hari Libur
          </button>
          <button
            type="button"
            className={`master-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            ⚙️ Pengaturan Sistem
          </button>
        </div>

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
