import React, { useState, useEffect, useCallback } from 'react';
import announcementService from '../../../api/announcementService';

export default function PresenceAnnouncementTab({ onBack }) {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await announcementService.getAnnouncements();
      setAnnouncements(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat pengumuman.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T00:00:00` : dateStr;
    return new Date(normalized).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-full">
      {/* Header Biru Konsisten dengan Halaman Presensi Mobile */}
      <div className="bg-gradient-to-b from-[#1e40af] to-[#2563eb] text-white px-4 pt-5 pb-5 rounded-b-3xl shadow-md">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-sm font-bold text-white transition-colors cursor-pointer"
            title="Kembali ke Beranda"
          >
            ←
          </button>
          <h1 className="text-base font-extrabold tracking-tight">Pengumuman</h1>
          <span className="text-[11px] font-semibold bg-white/15 px-2.5 py-0.5 rounded-full">
            {announcements.length}
          </span>
        </div>
        <p className="text-center text-[11px] text-blue-100 mt-1.5">
          Informasi resmi kedinasan untuk Anda
        </p>
      </div>

      {/* Daftar Feed Pengumuman (Non-Tabel) */}
      <div className="p-4 space-y-3 flex-1">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-slate-400">
            Memuat pengumuman...
          </div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-center space-y-2">
            <p className="text-xs text-rose-700 font-medium">{error}</p>
            <button
              type="button"
              onClick={fetchAnnouncements}
              className="px-3.5 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : announcements.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-1">
            <p className="text-xs font-semibold text-slate-700">Belum ada pengumuman</p>
            <p className="text-[11px] text-slate-400">
              Pengumuman dari admin akan muncul di sini.
            </p>
          </div>
        ) : (
          announcements.map((item) => {
            const isGlobal = !item.target_division_id;
            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 leading-snug">{item.title}</h2>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                      isGlobal
                        ? 'bg-teal-50 text-teal-700 border border-teal-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {isGlobal ? 'Semua Karyawan' : item.target_division?.name || 'Divisi'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {item.content}
                </p>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-400">
                  <span>Terbit {formatDate(item.published_at || item.created_at)}</span>
                  {item.author?.name && <span>Oleh {item.author.name}</span>}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
