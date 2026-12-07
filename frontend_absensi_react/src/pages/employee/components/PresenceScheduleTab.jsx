import { useEffect, useMemo, useState } from 'react';
import { presenceService } from '../../../api/presenceService';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function getCurrentMonthJakarta() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7);
}

function getTodayJakarta() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function buildCalendarCells(monthStr) {
  const [yStr, mStr] = monthStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDow = new Date(year, month - 1, 1).getDay();

  const cells = [];
  for (let i = 0; i < firstDow; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    cells.push({
      date: `${yStr}-${mStr}-${dd}`,
      dayNum: d,
      dayShort: WEEKDAYS[new Date(year, month - 1, d).getDay()],
    });
  }
  return cells;
}

export default function PresenceScheduleTab() {
  const todayStr = getTodayJakarta();
  const [month, setMonth] = useState(getCurrentMonthJakarta);
  const [viewMode, setViewMode] = useState('weekly'); // 'weekly' | 'calendar'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState({ schedules: [], holidays: [], leaves: [] });
  const [selectedDate, setSelectedDate] = useState(todayStr);

  useEffect(() => {
    let active = true;
    presenceService
      .getMySchedules(month)
      .then((res) => {
        if (!active) return;
        setData(res.data || { schedules: [], holidays: [], leaves: [] });
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Gagal memuat jadwal pribadi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

  const scheduleMap = useMemo(() => {
    const map = new Map();
    for (const sc of data.schedules || []) {
      map.set(sc.date, sc);
    }
    return map;
  }, [data.schedules]);

  const holidayMap = useMemo(() => {
    const map = new Map();
    for (const h of data.holidays || []) {
      map.set(h.date, h.name);
    }
    return map;
  }, [data.holidays]);

  const leaveMap = useMemo(() => {
    const map = new Map();
    for (const lv of data.leaves || []) {
      const start = new Date(`${lv.start_date}T00:00:00Z`);
      const end = new Date(`${lv.end_date}T00:00:00Z`);
      for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        const key = d.toISOString().slice(0, 10);
        map.set(key, lv);
      }
    }
    return map;
  }, [data.leaves]);

  const calendarCells = useMemo(() => buildCalendarCells(month), [month]);

  // 7-day rolling window centered from today (or first 7 days of chosen month)
  const weeklyDays = useMemo(() => {
    const validDays = calendarCells.filter(Boolean);
    const idx = validDays.findIndex((c) => c.date === todayStr);
    const startIdx = idx >= 0 ? Math.max(0, Math.min(idx, validDays.length - 7)) : 0;
    return validDays.slice(startIdx, startIdx + 7);
  }, [calendarCells, todayStr]);

  const selectedSchedule = scheduleMap.get(selectedDate);
  const selectedHoliday = holidayMap.get(selectedDate);
  const selectedLeave = leaveMap.get(selectedDate);

  const changeMonth = (nextMonth) => {
    if (!nextMonth) return;
    setLoading(true);
    setMonth(nextMonth);
    setSelectedDate(`${nextMonth}-01`);
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 pb-8">
      {/* Header */}
      <div className="bg-gradient-to-br from-[#1e3a8a] to-[#2563eb] text-white px-4 pt-5 pb-6 rounded-b-3xl shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">Jadwal Kerja Saya</h1>
            <p className="text-xs text-blue-100 mt-0.5">
              Pantau jadwal shift harian, libur, serta cuti atau dinas Anda.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-white/15 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                viewMode === 'weekly' ? 'bg-white text-blue-700' : 'text-blue-100'
              }`}
            >
              Mingguan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                viewMode === 'calendar' ? 'bg-white text-blue-700' : 'text-blue-100'
              }`}
            >
              Bulanan
            </button>
          </div>
        </div>

        <input
          type="month"
          value={month}
          onChange={(e) => changeMonth(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-white/95 text-slate-800 text-xs font-semibold focus:outline-none"
        />
      </div>

      <div className="px-4 -mt-3 space-y-4">
        {loading ? (
          <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-400 border border-slate-100 shadow-sm">
            Memuat jadwal pribadi...
          </div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-700">
            {error}
          </div>
        ) : viewMode === 'weekly' ? (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-100">
            {weeklyDays.map((d) => {
              const sc = scheduleMap.get(d.date);
              const shift = sc?.shift;
              const holiday = holidayMap.get(d.date);
              const leave = leaveMap.get(d.date);
              const isToday = d.date === todayStr;

              return (
                <div
                  key={d.date}
                  className={`flex items-center justify-between px-4 py-3 ${
                    isToday ? 'bg-blue-50/70' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        {d.dayShort}, {d.dayNum}
                      </span>
                      {isToday && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                          Hari Ini
                        </span>
                      )}
                      {holiday && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-semibold">
                          {holiday}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{d.date}</div>
                  </div>

                  <div className="text-right">
                    {leave ? (
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold uppercase">
                        {leave.leave_type_name || leave.type}
                      </span>
                    ) : shift ? (
                      shift.is_off ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold">
                          {shift.name}
                        </span>
                      ) : (
                        <div>
                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold">
                            {shift.name}
                          </span>
                          <div className="text-[10.5px] text-slate-500 mt-0.5">
                            {shift.start_time?.slice(0, 5)} - {shift.end_time?.slice(0, 5)} WIB
                          </div>
                        </div>
                      )
                    ) : (
                      <span className="text-[11px] text-slate-400">Belum ada jadwal</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Mini Calendar Grid */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3.5">
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-2">
                {WEEKDAYS.map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <div key={`empty_${idx}`} />;
                  const sc = scheduleMap.get(cell.date);
                  const shift = sc?.shift;
                  const leave = leaveMap.get(cell.date);
                  const holiday = holidayMap.get(cell.date);
                  const isSelected = cell.date === selectedDate;
                  const isToday = cell.date === todayStr;

                  let pillCls = 'bg-slate-50 text-slate-400 border-slate-100';
                  let shortLabel = '-';
                  if (leave) {
                    pillCls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    shortLabel = leave.type === 'dinas' ? 'Dinas' : leave.type === 'sakit' ? 'Sakit' : 'Cuti';
                  } else if (shift) {
                    if (shift.is_off) {
                      pillCls = 'bg-slate-100 text-slate-600 border-slate-200';
                      shortLabel = 'Off';
                    } else {
                      pillCls = 'bg-blue-50 text-blue-700 border-blue-200';
                      shortLabel = shift.name.replace(/^Shift\s+/i, '').slice(0, 6);
                    }
                  } else if (holiday) {
                    pillCls = 'bg-rose-50 text-rose-500 border-rose-200';
                    shortLabel = 'Libur';
                  }

                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => setSelectedDate(cell.date)}
                      className={`rounded-xl p-1.5 border text-center transition-all ${pillCls} ${
                        isSelected ? 'ring-2 ring-blue-600' : ''
                      } ${isToday ? 'font-extrabold' : ''}`}
                    >
                      <div className="text-[11px]">{cell.dayNum}</div>
                      <div className="text-[9px] truncate mt-0.5">{shortLabel}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Date Detail Card */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Detail Jadwal ({selectedDate})</span>
                {selectedHoliday && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-semibold">
                    {selectedHoliday}
                  </span>
                )}
              </div>
              {selectedLeave ? (
                <p className="text-emerald-700 font-semibold">
                  Disetujui {selectedLeave.leave_type_name || selectedLeave.type} (presensi tidak diwajibkan)
                </p>
              ) : selectedSchedule?.shift ? (
                selectedSchedule.shift.is_off ? (
                  <p className="text-slate-600 font-semibold">
                    {selectedSchedule.shift.name} (Hari Libur terjadwal)
                  </p>
                ) : (
                  <p className="text-blue-700 font-semibold">
                    {selectedSchedule.shift.name} &bull;{' '}
                    {selectedSchedule.shift.start_time?.slice(0, 5)} -{' '}
                    {selectedSchedule.shift.end_time?.slice(0, 5)} WIB
                  </p>
                )
              ) : (
                <p className="text-slate-400">Belum ada jadwal shift pada tanggal ini.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
