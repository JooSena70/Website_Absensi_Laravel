import { useCallback, useEffect, useMemo, useState } from 'react';
import AppLayout from '../../components/AppLayout';
import adminApi from '../../api/admin';
import { useAuth } from '../../context/AuthContext';

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  atasan: 'Atasan',
  karyawan: 'Karyawan',
};

const ROLE_BADGES = {
  super_admin: 'bg-purple-50 text-purple-700 border-purple-200',
  admin: 'bg-blue-50 text-blue-700 border-blue-200',
  atasan: 'bg-amber-50 text-amber-700 border-amber-200',
  karyawan: 'bg-slate-100 text-slate-600 border-slate-200',
};

const SHIFT_TONES = [
  'bg-sky-50 text-sky-700 border-sky-200',
  'bg-amber-50 text-amber-700 border-amber-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-rose-50 text-rose-700 border-rose-200',
];

const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MIN_REST_HOURS = 8;
const ITEMS_PER_PAGE = 10;

function getTodayJakarta() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function getCurrentMonth() {
  return getTodayJakarta().slice(0, 7);
}

function getMonthDates(monthStr) {
  const [yStr, mStr] = monthStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const daysInMonth = new Date(year, month, 0).getDate();
  const list = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    const dow = new Date(year, month - 1, d).getDay();
    list.push({
      date: `${yStr}-${mStr}-${dd}`,
      dayNum: dd,
      dayShort: WEEKDAY_SHORT[dow],
      isWeekend: dow === 0 || dow === 6,
    });
  }
  return list;
}

function timeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function computeRestHours(prevShift, nextShift) {
  if (!prevShift || !nextShift || prevShift.is_off || nextShift.is_off) return null;
  if (!prevShift.start_time || !prevShift.end_time || !nextShift.start_time) return null;

  const prevStart = timeToMinutes(prevShift.start_time);
  let prevEnd = timeToMinutes(prevShift.end_time);
  if (prevEnd <= prevStart) prevEnd += 1440; // Overnight

  const nextStart = timeToMinutes(nextShift.start_time) + 1440; // Next day
  return (nextStart - prevEnd) / 60;
}

export default function AdminSchedulePage() {
  const { user: currentUser } = useAuth('admin');
  const isAtasan = currentUser?.role === 'atasan';
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const todayStr = getTodayJakarta();

  const [month, setMonth] = useState(getCurrentMonth);
  const [divisionId, setDivisionId] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [schedules, setSchedules] = useState([]);
  const [users, setUsers] = useState([]);
  const [attendances, setAttendances] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Client-side Draft Overrides (Opsi B): key `${userId}_${date}` -> shift_id | null
  const [draftOverrides, setDraftOverrides] = useState({});

  // Drag-select state
  const [dragAnchor, setDragAnchor] = useState(null); // { r, c }
  const [dragHover, setDragHover] = useState(null);   // { r, c }
  const [isDragging, setIsDragging] = useState(false);

  // Selected cells picker modal
  const [pickerTargets, setPickerTargets] = useState(null); // [{ user, date }]
  const [pickerShiftId, setPickerShiftId] = useState('');

  // Fast fill modal (Pola dasar Senin-Jumat)
  const [fastOpen, setFastOpen] = useState(false);
  const [fastShiftId, setFastShiftId] = useState('');
  const [fastWeekdaysOnly, setFastWeekdaysOnly] = useState(true);
  const [fastSkipHolidays, setFastSkipHolidays] = useState(true);

  // Rotation pattern modal
  const [rotOpen, setRotOpen] = useState(false);
  const [rotStartDate, setRotStartDate] = useState('');
  const [rotEndDate, setRotEndDate] = useState('');
  const [rotUserIds, setRotUserIds] = useState([]);
  const [rotSteps, setRotSteps] = useState([]); // [{ shift_id, days }]

  // Error inline untuk modal alasan masa lalu
  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [pastReason, setPastReason] = useState('');
  const [reasonModalError, setReasonModalError] = useState('');

  const monthDates = useMemo(() => getMonthDates(month), [month]);

  useEffect(() => {
    if (isAtasan) return undefined;
    let active = true;
    adminApi
      .getDivisions()
      .then((divRes) => {
        if (!active) return;
        setDivisions(divRes.data?.data || divRes.data || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAtasan]);

  const loadSchedules = useCallback(async () => {
    try {
      const res = await adminApi.getSchedules({ month });
      const activeShifts = (res.data?.shifts || []).filter((s) => s.is_active !== false);
      setSchedules(res.data?.data || []);
      setUsers(res.data?.users || []);
      setShifts(activeShifts);
      if (activeShifts.length > 0) {
        const firstNonOff = activeShifts.find((s) => !s.is_off) || activeShifts[0];
        setFastShiftId((p) => p || String(firstNonOff.id));
        setPickerShiftId((p) => p || String(firstNonOff.id));
      }
      setAttendances(res.data?.attendances || []);
      setLeaves(res.data?.leaves || []);
      setHolidays(res.data?.holidays || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Gagal memuat jadwal karyawan.',
      });
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    let active = true;
    adminApi
      .getSchedules({ month })
      .then((res) => {
        if (!active) return;
        const activeShifts = (res.data?.shifts || []).filter((s) => s.is_active !== false);
        setSchedules(res.data?.data || []);
        setUsers(res.data?.users || []);
        setShifts(activeShifts);
        if (activeShifts.length > 0) {
          const firstNonOff = activeShifts.find((s) => !s.is_off) || activeShifts[0];
          setFastShiftId((p) => p || String(firstNonOff.id));
          setPickerShiftId((p) => p || String(firstNonOff.id));
        }
        setAttendances(res.data?.attendances || []);
        setLeaves(res.data?.leaves || []);
        setHolidays(res.data?.holidays || []);
      })
      .catch((err) => {
        if (!active) return;
        setFeedback({
          type: 'error',
          text: err.response?.data?.message || 'Gagal memuat jadwal karyawan.',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (!isAtasan && divisionId && String(u.division_id) !== String(divisionId)) return false;
      if (!isAtasan && roleFilter && u.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = (u.name || '').toLowerCase().includes(q);
        const matchNik = (u.employee_id || '').toLowerCase().includes(q);
        if (!matchName && !matchNik) return false;
      }
      return true;
    });
  }, [users, isAtasan, divisionId, roleFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredUsers.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredUsers, safePage]);

  // Lookup maps
  const shiftById = useMemo(() => {
    const map = new Map();
    shifts.forEach((s) => map.set(s.id, s));
    return map;
  }, [shifts]);

  const shiftToneMap = useMemo(() => {
    const map = new Map();
    let workIdx = 0;
    shifts.forEach((s) => {
      if (s.is_off) {
        map.set(s.id, 'bg-slate-100 text-slate-600 border-slate-300');
      } else {
        map.set(s.id, SHIFT_TONES[workIdx % SHIFT_TONES.length]);
        workIdx++;
      }
    });
    return map;
  }, [shifts]);

  const savedMap = useMemo(() => {
    const map = new Map();
    for (const sc of schedules) {
      map.set(`${sc.user_id}_${sc.date}`, sc.shift_id);
    }
    return map;
  }, [schedules]);

  const attendanceMap = useMemo(() => {
    const map = new Map();
    for (const att of attendances) {
      map.set(`${att.user_id}_${att.date}`, att);
    }
    return map;
  }, [attendances]);

  const leaveMap = useMemo(() => {
    const map = new Map();
    for (const lv of leaves) {
      const start = new Date(`${lv.start_date}T00:00:00Z`);
      const end = new Date(`${lv.end_date}T00:00:00Z`);
      for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        const key = `${lv.user_id}_${d.toISOString().slice(0, 10)}`;
        const label = lv.type === 'dinas' ? 'Dinas' : lv.type === 'sakit' ? 'Sakit' : 'Cuti';
        map.set(key, label);
      }
    }
    return map;
  }, [leaves]);

  const holidayMap = useMemo(() => {
    const map = new Map();
    for (const h of holidays) {
      map.set(h.date, h.name);
    }
    return map;
  }, [holidays]);

  const getEffectiveShiftId = useCallback(
    (userId, dateStr) => {
      const key = `${userId}_${dateStr}`;
      if (Object.prototype.hasOwnProperty.call(draftOverrides, key)) {
        return draftOverrides[key];
      }
      return savedMap.get(key) ?? null;
    },
    [draftOverrides, savedMap]
  );

  const isCellDirty = useCallback(
    (userId, dateStr) => {
      const key = `${userId}_${dateStr}`;
      if (!Object.prototype.hasOwnProperty.call(draftOverrides, key)) return false;
      return (draftOverrides[key] ?? null) !== (savedMap.get(key) ?? null);
    },
    [draftOverrides, savedMap]
  );

  const isCellMutable = useCallback(
    (userId, dateStr) => {
      const key = `${userId}_${dateStr}`;
      if (leaveMap.has(key)) {
        return false;
      }
      const att = attendanceMap.get(key);
      if (att && (att.checked_in_at !== null || att.status !== 'belum_absen')) {
        return false;
      }
      if (dateStr < todayStr && !isSuperAdmin) {
        return false;
      }
      return true;
    },
    [attendanceMap, leaveMap, todayStr, isSuperAdmin]
  );

  // Finish drag on mouseup anywhere
  useEffect(() => {
    if (!isDragging) return;
    const handleMouseUp = () => {
      setIsDragging(false);
      if (!dragAnchor || !dragHover) return;

      const rMin = Math.min(dragAnchor.r, dragHover.r);
      const rMax = Math.max(dragAnchor.r, dragHover.r);
      const cMin = Math.min(dragAnchor.c, dragHover.c);
      const cMax = Math.max(dragAnchor.c, dragHover.c);

      const targets = [];
      for (let r = rMin; r <= rMax; r++) {
        for (let c = cMin; c <= cMax; c++) {
          const u = paginatedUsers[r];
          const d = monthDates[c];
          if (u && d && isCellMutable(u.id, d.date)) {
            targets.push({ user: u, date: d.date });
          }
        }
      }

      if (targets.length === 0) {
        setFeedback({
          type: 'error',
          text: 'Sel yang dipilih terkunci (sudah memiliki kehadiran, cuti/dinas disetujui, atau tanggal masa lalu).',
        });
      } else {
        setPickerTargets(targets);
        if (targets.length === 1) {
          const curId = getEffectiveShiftId(targets[0].user.id, targets[0].date);
          setPickerShiftId(curId ? String(curId) : '');
        }
      }
      setDragAnchor(null);
      setDragHover(null);
    };

    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, [isDragging, dragAnchor, dragHover, paginatedUsers, monthDates, isCellMutable, getEffectiveShiftId]);

  const inDragRect = (r, c) => {
    if (!isDragging || !dragAnchor || !dragHover) return false;
    return (
      r >= Math.min(dragAnchor.r, dragHover.r) &&
      r <= Math.max(dragAnchor.r, dragHover.r) &&
      c >= Math.min(dragAnchor.c, dragHover.c) &&
      c <= Math.max(dragAnchor.c, dragHover.c)
    );
  };

  // Real-time warnings across current draft (seluruh karyawan yang dimuat)
  const { shortRestKeys, shortRestCount, emptyWorkdayCount } = useMemo(() => {
    const restSet = new Set();
    let restWarnings = 0;
    let emptyWorkdays = 0;

    for (const u of filteredUsers) {
      for (let i = 0; i < monthDates.length; i++) {
        const d = monthDates[i];
        const key = `${u.id}_${d.date}`;
        const curShiftId = getEffectiveShiftId(u.id, d.date);
        const curShift = curShiftId ? shiftById.get(curShiftId) : null;

        if (!curShiftId && !d.isWeekend && !holidayMap.has(d.date) && !leaveMap.has(key)) {
          emptyWorkdays++;
        }

        if (i > 0 && curShift) {
          const prevDate = monthDates[i - 1].date;
          const prevShiftId = getEffectiveShiftId(u.id, prevDate);
          const prevShift = prevShiftId ? shiftById.get(prevShiftId) : null;
          const gap = computeRestHours(prevShift, curShift);
          if (gap !== null && gap < MIN_REST_HOURS) {
            restSet.add(key);
            restWarnings++;
          }
        }
      }
    }

    return {
      shortRestKeys: restSet,
      shortRestCount: restWarnings,
      emptyWorkdayCount: emptyWorkdays,
    };
  }, [filteredUsers, monthDates, getEffectiveShiftId, shiftById, holidayMap, leaveMap]);

  // Dirty changes payload
  const dirtyChanges = useMemo(() => {
    const list = [];
    for (const [key, val] of Object.entries(draftOverrides)) {
      const savedVal = savedMap.get(key) ?? null;
      if ((val ?? null) === savedVal) continue;
      const idx = key.lastIndexOf('_');
      const userId = Number(key.slice(0, idx));
      const dateStr = key.slice(idx + 1);
      list.push({ user_id: userId, date: dateStr, shift_id: val ?? null });
    }
    return list;
  }, [draftOverrides, savedMap]);

  const hasPastDirty = useMemo(
    () => dirtyChanges.some((c) => c.date < todayStr),
    [dirtyChanges, todayStr]
  );

  // Actions modifying ONLY draftOverrides
  const applyShiftToTargets = (shiftVal) => {
    if (!pickerTargets) return;
    setDraftOverrides((prev) => {
      const next = { ...prev };
      for (const t of pickerTargets) {
        next[`${t.user.id}_${t.date}`] = shiftVal ? Number(shiftVal) : null;
      }
      return next;
    });
    setPickerTargets(null);
  };

  const handleApplyFastFill = (e) => {
    e.preventDefault();
    if (!fastShiftId) return;
    let applied = 0;
    setDraftOverrides((prev) => {
      const next = { ...prev };
      for (const u of filteredUsers) {
        for (const d of monthDates) {
          if (fastWeekdaysOnly && d.isWeekend) continue;
          if (fastSkipHolidays && holidayMap.has(d.date)) continue;
          const key = `${u.id}_${d.date}`;
          if (leaveMap.has(key) || !isCellMutable(u.id, d.date)) continue;
          next[key] = Number(fastShiftId);
          applied++;
        }
      }
      return next;
    });
    setFastOpen(false);
    setFeedback({
      type: 'success',
      text: `${applied} sel diisi ke draft. Klik "Simpan Jadwal" untuk memberlakukan.`,
    });
  };

  const openRotationModal = () => {
    setRotStartDate(monthDates[0]?.date || '');
    setRotEndDate(monthDates[monthDates.length - 1]?.date || '');
    setRotUserIds(filteredUsers.map((u) => u.id));
    if (rotSteps.length === 0 && shifts.length > 0) {
      const pagi = shifts.find((s) => !s.is_off && s.name.toLowerCase().includes('pagi'));
      const siang = shifts.find((s) => !s.is_off && s.name.toLowerCase().includes('siang'));
      const malam = shifts.find((s) => !s.is_off && s.name.toLowerCase().includes('malam'));
      const libur = shifts.find((s) => s.is_off);
      const defaults = [pagi, siang, malam, libur]
        .filter(Boolean)
        .map((s) => ({ shift_id: String(s.id), days: 2 }));
      setRotSteps(defaults.length > 0 ? defaults : [{ shift_id: String(shifts[0].id), days: 2 }]);
    }
    setRotOpen(true);
  };

  const handleApplyRotation = (e) => {
    e.preventDefault();
    const cycle = [];
    for (const step of rotSteps) {
      const count = Math.max(1, Number(step.days) || 1);
      for (let i = 0; i < count; i++) {
        cycle.push(Number(step.shift_id));
      }
    }
    if (cycle.length === 0 || rotUserIds.length === 0 || !rotStartDate || !rotEndDate) return;

    const selectedSet = new Set(rotUserIds);
    const matchingDates = monthDates.filter((d) => d.date >= rotStartDate && d.date <= rotEndDate);
    let applied = 0;

    setDraftOverrides((prev) => {
      const next = { ...prev };
      for (const u of filteredUsers) {
        if (!selectedSet.has(u.id)) continue;
        matchingDates.forEach((d, dayIdx) => {
          const key = `${u.id}_${d.date}`;
          if (leaveMap.has(key) || !isCellMutable(u.id, d.date)) return;
          next[key] = cycle[dayIdx % cycle.length];
          applied++;
        });
      }
      return next;
    });

    setRotOpen(false);
    setFeedback({
      type: 'success',
      text: `Pola rotasi diterapkan ke ${applied} sel draft. Klik "Simpan Jadwal" untuk menyimpan.`,
    });
  };

  const executeBatchSave = async (reasonText = '') => {
    if (dirtyChanges.length === 0) return;
    setSaving(true);
    setFeedback(null);
    setReasonModalError('');
    try {
      const payload = { changes: dirtyChanges };
      if (reasonText.trim()) payload.reason = reasonText.trim();
      const res = await adminApi.batchSaveSchedules(payload);
      setDraftOverrides({});
      setReasonModalOpen(false);
      setPastReason('');
      setFeedback({
        type: 'success',
        text: res.data?.message || 'Jadwal berhasil disimpan dan berlaku.',
      });
      await loadSchedules();
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal menyimpan jadwal.';
      if (reasonModalOpen) {
        setReasonModalError(msg);
      } else {
        setFeedback({ type: 'error', text: msg });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (dirtyChanges.length === 0) return;
    if (hasPastDirty) {
      setPastReason('');
      setReasonModalError('');
      setReasonModalOpen(true);
      return;
    }
    executeBatchSave();
  };

  return (
    <AppLayout>
      <div className="space-y-4 select-none">
        {/* Header & Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Jadwal Karyawan</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {isAtasan
                ? 'Susun jadwal shift bulanan karyawan divisi Anda (Mode Draft sebelum disimpan).'
                : 'Susun jadwal shift bulanan lintas divisi & peran (klik atau seret sel untuk mengisi draft).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFastOpen(true)}
              disabled={shifts.length === 0 || filteredUsers.length === 0}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              Isi Cepat Pola Dasar
            </button>

            <button
              type="button"
              onClick={openRotationModal}
              disabled={shifts.length === 0 || filteredUsers.length === 0}
              className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50"
            >
              Pola Rotasi Tim
            </button>

            {dirtyChanges.length > 0 && (
              <button
                type="button"
                onClick={() => setDraftOverrides({})}
                disabled={saving}
                className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50"
              >
                Reset Draft ({dirtyChanges.length})
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveClick}
              disabled={dirtyChanges.length === 0 || saving}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold shadow-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {saving
                ? 'Menyimpan...'
                : dirtyChanges.length > 0
                ? `Simpan Jadwal (${dirtyChanges.length})`
                : 'Simpan Jadwal'}
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="ml-4 text-xs font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Warnings Panel (Jarak shift terlalu pendek & tanggal kosong) */}
        {!loading && filteredUsers.length > 0 && (shortRestCount > 0 || emptyWorkdayCount > 0 || dirtyChanges.length > 0) && (
          <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50/80 text-xs text-amber-900">
            {dirtyChanges.length > 0 && (
              <span className="font-semibold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
                {dirtyChanges.length} perubahan draft belum disimpan
              </span>
            )}
            {shortRestCount > 0 && (
              <span className="font-medium text-rose-700">
                &#9888; {shortRestCount} jadwal memiliki jarak antar-shift &lt; {MIN_REST_HOURS} jam (ditandai bingkai merah).
              </span>
            )}
            {emptyWorkdayCount > 0 && (
              <span>
                &#9432; {emptyWorkdayCount} sel hari kerja (Senin–Jumat non-libur) masih kosong pada bulan ini.
              </span>
            )}
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama atau NIK..."
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="month"
              value={month}
              onChange={(e) => {
                if (!e.target.value) return;
                if (
                  dirtyChanges.length > 0 &&
                  !window.confirm('Masih ada perubahan draft belum disimpan. Ganti bulan akan mereset draft. Lanjutkan?')
                ) {
                  return;
                }
                setLoading(true);
                setMonth(e.target.value);
                setCurrentPage(1);
                setDraftOverrides({});
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {!isAtasan ? (
              <select
                value={divisionId}
                onChange={(e) => {
                  setDivisionId(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Semua Divisi</option>
                {divisions.map((div) => (
                  <option key={div.id} value={div.id}>
                    {div.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600 flex items-center">
                Divisi Anda (Terkunci)
              </div>
            )}

            {!isAtasan && (
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Semua Peran</option>
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="atasan">Atasan</option>
                <option value="karyawan">Karyawan</option>
              </select>
            )}
          </div>
        </div>

        {/* Interactive Monthly Grid */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Memuat matriks jadwal...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Tidak ada pengguna aktif yang sesuai filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="sticky left-0 z-10 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-600 uppercase min-w-[220px] border-r border-slate-200">
                      Karyawan
                    </th>
                    {monthDates.map((d) => {
                      const holidayName = holidayMap.get(d.date);
                      return (
                        <th
                          key={d.date}
                          title={holidayName || ''}
                          className={`px-1 py-2 text-center border-r border-slate-100 last:border-r-0 min-w-[68px] ${
                            holidayName
                              ? 'bg-rose-100/70'
                              : d.isWeekend
                              ? 'bg-slate-100/80'
                              : ''
                          }`}
                        >
                          <div className="text-[10px] font-medium text-slate-500">{d.dayShort}</div>
                          <div
                            className={`text-xs font-bold ${
                              holidayName || d.isWeekend ? 'text-rose-600' : 'text-slate-800'
                            }`}
                          >
                            {d.dayNum}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedUsers.map((u, rIdx) => (
                    <tr key={u.id} className="hover:bg-slate-50/50">
                      <td className="sticky left-0 z-10 bg-white px-3.5 py-2.5 border-r border-slate-200 align-middle">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">{u.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {u.employee_id} &bull; {u.division?.name || '-'}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 px-1.5 py-0.5 text-[10px] font-semibold rounded-full border ${
                              ROLE_BADGES[u.role] || ROLE_BADGES.karyawan
                            }`}
                          >
                            {ROLE_LABELS[u.role] || u.role}
                          </span>
                        </div>
                      </td>

                      {monthDates.map((d, cIdx) => {
                        const key = `${u.id}_${d.date}`;
                        const effShiftId = getEffectiveShiftId(u.id, d.date);
                        const effShift = effShiftId ? shiftById.get(effShiftId) : null;
                        const att = attendanceMap.get(key);
                        const leaveLabel = leaveMap.get(key);
                        const mutable = isCellMutable(u.id, d.date);
                        const dirty = isCellDirty(u.id, d.date);
                        const shortRest = shortRestKeys.has(key);
                        const selected = inDragRect(rIdx, cIdx);
                        const holidayName = holidayMap.get(d.date);

                        return (
                          <td
                            key={d.date}
                            onMouseDown={(e) => {
                              if (e.button !== 0) return;
                              setIsDragging(true);
                              setDragAnchor({ r: rIdx, c: cIdx });
                              setDragHover({ r: rIdx, c: cIdx });
                            }}
                            onMouseEnter={() => {
                              if (isDragging) setDragHover({ r: rIdx, c: cIdx });
                            }}
                            title={
                              leaveLabel
                                ? `Disetujui ${leaveLabel}`
                                : !mutable
                                ? att
                                  ? `Terkunci (${att.status})`
                                  : 'Jadwal masa lalu terkunci'
                                : holidayName
                                ? `Libur Nasional: ${holidayName}`
                                : 'Klik atau seret untuk atur shift'
                            }
                            className={`p-1 text-center border-r border-slate-100 last:border-r-0 align-middle cursor-pointer transition-colors ${
                              selected
                                ? 'bg-blue-100 ring-1 ring-inset ring-blue-400'
                                : holidayName
                                ? 'bg-rose-50/40'
                                : d.isWeekend
                                ? 'bg-slate-50/70'
                                : ''
                            }`}
                          >
                            <div
                              className={`min-h-[34px] rounded-md px-1 py-1 flex flex-col items-center justify-center text-[10px] font-semibold leading-tight border ${
                                effShift
                                  ? shiftToneMap.get(effShift.id) || SHIFT_TONES[0]
                                  : 'border-dashed border-slate-200 text-slate-300 bg-white'
                              } ${dirty ? 'ring-2 ring-blue-500' : ''} ${
                                shortRest ? 'ring-2 ring-rose-500' : ''
                              } ${!mutable ? 'opacity-75 cursor-not-allowed' : ''}`}
                            >
                              <div className="flex items-center gap-0.5 max-w-[60px] truncate">
                                <span className="truncate">
                                  {effShift ? effShift.name.replace(/^Shift\s+/i, '') : '+'}
                                </span>
                                {!mutable && <span className="text-[9px]">&#128274;</span>}
                              </div>
                              {leaveLabel && (
                                <span className="mt-0.5 px-1 rounded bg-emerald-600 text-white text-[9px] font-bold">
                                  {leaveLabel}
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && filteredUsers.length > 0 && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
              <span>
                Menampilkan {(safePage - 1) * ITEMS_PER_PAGE + 1}&ndash;
                {Math.min(safePage * ITEMS_PER_PAGE, filteredUsers.length)} dari {filteredUsers.length} karyawan
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage(1)}
                    className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    aria-label="Halaman pertama"
                  >
                    &laquo;
                  </button>
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    aria-label="Halaman sebelumnya"
                  >
                    &lsaquo;
                  </button>
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                        safePage === pageNum
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    aria-label="Halaman berikutnya"
                  >
                    &rsaquo;
                  </button>
                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    aria-label="Halaman terakhir"
                  >
                    &raquo;
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span>Klik sel atau seret rentang beberapa sel untuk memilih shift ke draft.</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded border-2 border-blue-500 inline-block" /> Draft belum disimpan
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded border-2 border-rose-500 inline-block" /> Jeda antar-shift &lt; {MIN_REST_HOURS} jam
          </span>
          <span>&#128274; Terkunci (ada kehadiran / tanggal lampau)</span>
        </div>
      </div>

      {/* Picker Modal for Clicked / Dragged Cells */}
      {pickerTargets && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Pilih Shift ({pickerTargets.length} Sel)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {pickerTargets.length === 1
                    ? `${pickerTargets[0].user.name} • ${pickerTargets[0].date}`
                    : 'Diterapkan ke seluruh sel terpilih dalam draft.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerTargets(null)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-600"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-2">
              {shifts.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applyShiftToTargets(s.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors hover:brightness-95 ${
                    String(s.id) === pickerShiftId ? 'ring-2 ring-blue-500' : ''
                  } ${shiftToneMap.get(s.id) || 'bg-slate-50 border-slate-200 text-slate-800'}`}
                >
                  <span>{s.name}</span>
                  <span className="font-normal opacity-80">
                    {s.is_off
                      ? 'Libur / Off'
                      : `${s.start_time?.slice(0, 5)} - ${s.end_time?.slice(0, 5)}`}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => applyShiftToTargets(null)}
                className="w-full px-3.5 py-2 rounded-xl border border-dashed border-rose-300 text-rose-600 text-xs font-semibold hover:bg-rose-50"
              >
                Kosongkan Jadwal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fast Fill Modal */}
      {fastOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Isi Cepat Pola Dasar</h2>
              <button
                type="button"
                onClick={() => setFastOpen(false)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-600"
              >
                Tutup
              </button>
            </div>
            <form onSubmit={handleApplyFastFill} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Template Shift untuk {filteredUsers.length} Karyawan Tampil
                </label>
                <select
                  value={fastShiftId}
                  onChange={(e) => setFastShiftId(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.is_off ? '(Libur)' : `(${s.start_time?.slice(0, 5)} - ${s.end_time?.slice(0, 5)})`}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={fastWeekdaysOnly}
                  onChange={(e) => setFastWeekdaysOnly(e.target.checked)}
                />
                Hanya Hari Kerja (Senin – Jumat)
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={fastSkipHolidays}
                  onChange={(e) => setFastSkipHolidays(e.target.checked)}
                />
                Lewati Hari Libur Nasional
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFastOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
                >
                  Terapkan ke Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rotation Generator Modal */}
      {rotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">Generator Pola Rotasi</h2>
                <p className="text-xs text-slate-500">
                  Susun siklus rotasi berulang (misal: 2 Pagi, 2 Siang, 2 Malam, 2 Libur) ke draft.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRotOpen(false)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-600"
              >
                Tutup
              </button>
            </div>
            <form onSubmit={handleApplyRotation} className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={rotStartDate}
                    onChange={(e) => setRotStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={rotEndDate}
                    min={rotStartDate}
                    onChange={(e) => setRotEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {/* Urutan Pola */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Urutan Siklus Pola</span>
                  <button
                    type="button"
                    onClick={() =>
                      setRotSteps((prev) => [...prev, { shift_id: String(shifts[0]?.id || ''), days: 2 }])
                    }
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    + Tambah Langkah
                  </button>
                </div>
                {rotSteps.map((step, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-16 text-slate-500">Blok #{idx + 1}</span>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={step.days}
                      onChange={(e) =>
                        setRotSteps((prev) =>
                          prev.map((st, i) => (i === idx ? { ...st, days: Number(e.target.value) } : st))
                        )
                      }
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                    <span className="text-slate-500">hari</span>
                    <select
                      value={step.shift_id}
                      onChange={(e) =>
                        setRotSteps((prev) =>
                          prev.map((st, i) => (i === idx ? { ...st, shift_id: e.target.value } : st))
                        )
                      }
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      {shifts.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.is_off ? '(Libur)' : `(${s.start_time?.slice(0, 5)}-${s.end_time?.slice(0, 5)})`}
                        </option>
                      ))}
                    </select>
                    {rotSteps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRotSteps((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-600 font-semibold px-2"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Pilih Karyawan */}
              <div className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">
                    Karyawan Tim Rotasi ({rotUserIds.length} dipilih)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRotUserIds(filteredUsers.map((u) => u.id))}
                      className="text-blue-600 font-semibold"
                    >
                      Pilih Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotUserIds([])}
                      className="text-slate-500 font-semibold"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 bg-white rounded-lg border border-slate-200">
                  {filteredUsers.map((u) => (
                    <label key={u.id} className="flex items-center gap-2 px-3 py-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rotUserIds.includes(u.id)}
                        onChange={() =>
                          setRotUserIds((prev) =>
                            prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                          )
                        }
                      />
                      <span className="font-semibold text-slate-800">{u.name}</span>
                      <span className="text-slate-400">({u.division?.name || '-'})</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRotOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={rotUserIds.length === 0}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold disabled:opacity-50"
                >
                  Terapkan Pola ke Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Past-Date Mandatory Reason Modal (Super Admin) */}
      {reasonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Alasan Perubahan Jadwal Masa Lalu</h2>
            <p className="text-xs text-slate-600">
              Sebagian perubahan menyentuh tanggal sebelum hari ini. Wajib isi alasan audit untuk disimpan ke Riwayat Aktivitas.
            </p>
            {reasonModalError && (
              <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700">
                {reasonModalError}
              </div>
            )}
            <textarea
              rows={3}
              value={pastReason}
              onChange={(e) => setPastReason(e.target.value)}
              placeholder="Contoh: Koreksi jadwal hari libur operasional..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReasonModalOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!pastReason.trim() || saving}
                onClick={() => executeBatchSave(pastReason)}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan dengan Alasan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
