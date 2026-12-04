import React from 'react';

function getInitials(name) {
  if (!name) return '--';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatJoinDate(dateStr) {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatShiftLabel(shift) {
  if (!shift) return '-';
  const start = shift.start_time ? shift.start_time.slice(0, 5) : '';
  const end = shift.end_time ? shift.end_time.slice(0, 5) : '';
  if (shift.name?.includes('(') || !start || !end) return shift.name || '-';
  return `${shift.name} (${start} - ${end})`;
}

export default function PresenceProfileTab({
  userData,
  shiftData,
  onChangePassword,
  onOpenDashboard,
  onLogout,
}) {
  const canAccessDashboard = ['super_admin', 'admin', 'atasan'].includes(userData?.role);
  const leaveQuota = userData?.leave_quota;
  const eligible = leaveQuota ? leaveQuota.eligible : true;
  const totalQuota = leaveQuota ? leaveQuota.total : 12;
  const remaining = leaveQuota ? leaveQuota.remaining : (userData?.annual_leave_balance ?? 0);
  const used = leaveQuota ? leaveQuota.used : Math.max(0, totalQuota - remaining);
  const progressPercent = totalQuota > 0 ? Math.min(100, Math.round((remaining / totalQuota) * 100)) : 0;

  const employmentLabel = userData?.employment_status === 'kontrak'
    ? 'Karyawan Kontrak'
    : 'Karyawan Tetap';
  const isActive = userData?.is_active !== false;

  const supervisorName = userData?.supervisor?.name
    ? `${userData.supervisor.name}${userData.supervisor.role === 'atasan' ? ' (Kepala Divisi)' : ''}`
    : '-';

  return (
    <div className="flex-1 flex flex-col bg-slate-50 p-4 pb-8">
      {/* Header Profil */}
      <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-2xs text-center mb-3">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] text-white font-bold text-xl flex items-center justify-center mx-auto mb-2.5 shadow-sm">
          {getInitials(userData?.name)}
        </div>
        <h2 className="text-base font-bold text-slate-900">{userData?.name || '-'}</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          NIK: {userData?.employee_id || '-'} • {userData?.division?.name || '-'}
        </p>
        <div className="mt-2.5 flex justify-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            {employmentLabel}
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
              isActive
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            {isActive ? 'Aktif' : 'Nonaktif'}
          </span>
        </div>
      </div>

      {/* Kuota Cuti Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm mb-3">
        <div className="flex justify-between items-center text-xs mb-2">
          <span className="text-slate-300">Hak Cuti Tahunan</span>
          <span className={`font-bold ${eligible ? 'text-cyan-400' : 'text-amber-400'}`}>
            {eligible ? `${remaining} Hari Tersisa` : 'Belum Memenuhi Syarat'}
          </span>
        </div>
        <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-cyan-400 rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-slate-400 mt-1.5">
          <span>{eligible ? `Terpakai: ${used} Hari` : 'Masa kerja minimal 12 bulan'}</span>
          <span>Total Kuota: {totalQuota} Hari</span>
        </div>
      </div>

      {/* Detail Pegawai Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-2xs divide-y divide-slate-100 text-xs text-slate-700 mb-3">
        <div className="p-3 flex justify-between gap-3">
          <span className="text-slate-500 shrink-0">Lokasi Kerja</span>
          <span className="font-semibold text-slate-900 text-right">
            {userData?.office_location?.name || '-'}
          </span>
        </div>
        <div className="p-3 flex justify-between gap-3">
          <span className="text-slate-500 shrink-0">Shift Kerja</span>
          <span className="font-semibold text-slate-900 text-right">
            {formatShiftLabel(shiftData)}
          </span>
        </div>
        <div className="p-3 flex justify-between gap-3">
          <span className="text-slate-500 shrink-0">Atasan Langsung</span>
          <span className="font-semibold text-slate-900 text-right">
            {supervisorName}
          </span>
        </div>
        <div className="p-3 flex justify-between gap-3">
          <span className="text-slate-500 shrink-0">Tanggal Bergabung</span>
          <span className="font-semibold text-slate-900 text-right">
            {formatJoinDate(userData?.join_date)}
          </span>
        </div>
      </div>

      {/* Aksi Akun */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-2xs divide-y divide-slate-100 text-xs">
        {canAccessDashboard && onOpenDashboard && (
          <button
            type="button"
            onClick={onOpenDashboard}
            className="w-full p-3 flex justify-between items-center text-blue-700 hover:bg-blue-50/70 text-left cursor-pointer"
          >
            <span className="font-semibold">Buka Dashboard Admin</span>
            <span>›</span>
          </button>
        )}
        <button
          type="button"
          onClick={onChangePassword}
          className="w-full p-3 flex justify-between items-center text-slate-700 hover:bg-slate-50 text-left cursor-pointer"
        >
          <span className="font-semibold">Ganti Kata Sandi</span>
          <span>›</span>
        </button>
        <div className="p-3 flex justify-between text-slate-500">
          <span>Versi Sistem</span>
          <span>v2.0.4 (PWA)</span>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full p-3 flex justify-between items-center text-rose-600 hover:bg-rose-50 text-left font-semibold cursor-pointer"
        >
          <span>Keluar Akun</span>
          <span>›</span>
        </button>
      </div>
    </div>
  );
}
