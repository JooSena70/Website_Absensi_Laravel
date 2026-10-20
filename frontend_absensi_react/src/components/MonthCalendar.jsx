import './MonthCalendar.css';

/**
 * Komponen Kalender Grid Bulanan:
 * Props:
 * - days: array data hari dari backend (date, status, schedule, attendance, is_holiday, holiday_name)
 * - monthStr: string "YYYY-MM"
 * - onSelectAttendance: function(attendance) -> callback saat tanggal berstatus absen diklik
 */
export const MonthCalendar = ({ days = [], monthStr, onSelectAttendance }) => {
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  if (!days.length) {
    return <div className="calendar-wrapper"><p>Memuat kalender...</p></div>;
  }

  // Cari tahu hari pertama di bulan ini jatuh pada hari apa (0 = Minggu, 1 = Senin, dst)
  const firstDate = new Date(days[0].date);
  const startDayIndex = firstDate.getDay();

  // Kotak kosong sebelum tanggal 1
  const emptyPrefixSlots = Array.from({ length: startDayIndex });

  // Class helper warna status
  const getStatusClass = (day) => {
    if (day.status === 'hadir') return 'cal-hadir';
    if (day.status === 'telat') return 'cal-telat';
    if (day.status === 'alpa') return 'cal-alpa';
    if (['izin', 'sakit', 'cuti'].includes(day.status)) return 'cal-izin';
    if (day.is_holiday || day.status === 'libur') return 'cal-libur';
    if (day.status === 'tidak ada jadwal') return 'cal-none';
    return 'cal-waiting';
  };

  return (
    <div className="calendar-wrapper">
      <div className="calendar-grid">
        {/* Header Nama Hari */}
        {dayNames.map((name, i) => (
          <div key={i} className="calendar-header-day">{name}</div>
        ))}

        {/* Slot Kosong Awal Bulan */}
        {emptyPrefixSlots.map((_, i) => (
          <div key={`empty-${i}`} className="calendar-cell-empty" />
        ))}

        {/* Kotak-Kotak Tanggal 1 sampai Akhir Bulan */}
        {days.map((day) => {
          const dateNumber = parseInt(day.date.split('-')[2], 10);
          const hasAttendance = !!day.attendance;
          const statusClass = getStatusClass(day);

          return (
            <div
              key={day.date}
              className={`calendar-cell ${statusClass} ${hasAttendance ? 'calendar-cell-clickable' : ''}`}
              onClick={() => hasAttendance && onSelectAttendance && onSelectAttendance(day.attendance)}
              title={day.is_holiday ? day.holiday_name : (day.schedule?.shift?.name || '')}
            >
              <div>
                <div className="calendar-date-number">{dateNumber}</div>
                {day.schedule?.shift && (
                  <div className="calendar-shift-text">{day.schedule.shift.name}</div>
                )}
                {day.is_holiday && (
                  <div className="calendar-shift-text" style={{ color: '#be185d', fontWeight: 'bold' }}>
                    {day.holiday_name || 'Libur'}
                  </div>
                )}
              </div>

              <div>
                {day.status !== 'tidak ada jadwal' && (
                  <span className="calendar-status-badge">
                    {day.status === 'telat' && day.attendance?.late_minutes
                      ? `Telat ${day.attendance.late_minutes}m`
                      : day.status}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legenda Warna */}
      <div className="calendar-legend">
        <div className="legend-item"><span className="legend-color" style={{ background: '#22c55e' }} /> Hadir</div>
        <div className="legend-item"><span className="legend-color" style={{ background: '#f59e0b' }} /> Telat</div>
        <div className="legend-item"><span className="legend-color" style={{ background: '#ef4444' }} /> Alpa</div>
        <div className="legend-item"><span className="legend-color" style={{ background: '#8b5cf6' }} /> Izin / Sakit / Cuti</div>
        <div className="legend-item"><span className="legend-color" style={{ background: '#ec4899' }} /> Hari Libur</div>
        <div className="legend-item"><span className="legend-color" style={{ background: '#94a3b8' }} /> Tidak Ada Jadwal</div>
      </div>
    </div>
  );
};

export default MonthCalendar;
