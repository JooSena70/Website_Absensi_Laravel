import { useState, useEffect, useCallback, useMemo } from 'react';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../context/AuthContext';
import announcementService from '../../api/announcementService';
import masterDataService from '../../api/masterDataService';

const todayIsoLocal = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatPublishDate = (dateStr) => {
  if (!dateStr) return '-';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T00:00:00` : dateStr;
  return new Date(normalized).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

export const AnnouncementsPage = () => {
  const { user } = useAuth();
  const canManage = ['super_admin', 'admin'].includes(user?.role);

  const [announcements, setAnnouncements] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const [search, setSearch] = useState('');

  // Modal Tambah Pengumuman
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    target_division_id: '',
    published_at: todayIsoLocal(),
  });

  // Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await announcementService.getAnnouncements();
      setAnnouncements(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat daftar pengumuman.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnnouncements();
    if (canManage) {
      masterDataService
        .getDivisions()
        .then((res) => setDivisions(res.data?.data || []))
        .catch(() => {});
    }
  }, [fetchAnnouncements, canManage]);

  const filteredAnnouncements = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return announcements;
    return announcements.filter(
      (item) =>
        item.title?.toLowerCase().includes(q) ||
        item.content?.toLowerCase().includes(q) ||
        item.target_division?.name?.toLowerCase().includes(q)
    );
  }, [announcements, search]);

  const openCreateModal = () => {
    setFormError(null);
    setFormData({
      title: '',
      content: '',
      target_division_id: '',
      published_at: todayIsoLocal(),
    });
    setIsModalOpen(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await announcementService.createAnnouncement({
        title: formData.title,
        content: formData.content,
        target_division_id: formData.target_division_id ? Number(formData.target_division_id) : null,
        published_at: formData.published_at || todayIsoLocal(),
      });
      setIsModalOpen(false);
      setSuccessMessage('Pengumuman berhasil diterbitkan.');
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchAnnouncements();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Gagal menerbitkan pengumuman.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await announcementService.deleteAnnouncement(deleteTarget.id);
      setDeleteTarget(null);
      setSuccessMessage('Pengumuman berhasil dihapus.');
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchAnnouncements();
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal menghapus pengumuman.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout title="Informasi">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Informasi &amp; Pengumuman</h1>
            <p className="text-xs text-slate-500 mt-1">
              Terbitkan dan kelola pengumuman resmi untuk seluruh karyawan atau divisi tertentu.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <span>+ Tambah Pengumuman</span>
            </button>
          )}
        </div>

        {/* Notifikasi */}
        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium">
            {successMessage}
          </div>
        )}
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Pencarian Pengumuman */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">
            Menampilkan {filteredAnnouncements.length} pengumuman
          </span>

          <div className="relative w-full sm:w-72">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8" strokeWidth="2" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau isi pengumuman..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        {/* Feed Pengumuman (Non-Tabel, Layout Timeline Editorial Vertikal) */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-xs text-slate-400">
            Memuat pengumuman...
          </div>
        ) : filteredAnnouncements.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">Belum ada pengumuman</p>
            <p className="text-xs text-slate-400">
              {canManage
                ? 'Klik tombol "+ Tambah Pengumuman" untuk menerbitkan informasi baru.'
                : 'Belum ada informasi atau pengumuman yang ditujukan untuk Anda.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredAnnouncements.map((item) => {
              const isGlobal = !item.target_division_id;
              const publishedLabel = formatPublishDate(item.published_at || item.created_at);

              return (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 sm:p-5 flex flex-col md:flex-row gap-4 transition-colors hover:border-slate-300"
                >
                  {/* Kolom Target Penerima */}
                  <div className="md:w-36 shrink-0 flex items-start md:border-r md:border-slate-100 md:pr-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                        isGlobal
                          ? 'bg-teal-50 text-teal-700 border border-teal-200/80'
                          : 'bg-sky-50 text-sky-700 border border-sky-200/80'
                      }`}
                    >
                      {isGlobal ? 'Semua Karyawan' : item.target_division?.name || 'Divisi'}
                    </span>
                  </div>

                  {/* Konten Pengumuman */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <h2 className="text-base font-bold text-slate-900 leading-snug">{item.title}</h2>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {item.content}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>
                        Terbit {publishedLabel}
                        {item.author?.name ? ` · Oleh ${item.author.name}` : ''}
                      </span>

                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold transition-colors cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Tambah Pengumuman */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Tambah Pengumuman</h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Judul *</label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Contoh: Pemeliharaan Sistem Presensi"
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none text-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Penerima</label>
                  <select
                    value={formData.target_division_id}
                    onChange={(e) => setFormData({ ...formData, target_division_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white text-slate-800"
                  >
                    <option value="">Semua Karyawan</option>
                    {divisions.map((div) => (
                      <option key={div.id} value={div.id}>
                        Divisi: {div.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Terbit</label>
                  <input
                    type="date"
                    required
                    value={formData.published_at}
                    onChange={(e) => setFormData({ ...formData, published_at: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none bg-white text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Isi Pengumuman *</label>
                <textarea
                  rows="4"
                  required
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Tuliskan isi pengumuman secara lengkap..."
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500 focus:outline-none text-slate-800 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Menerbitkan...' : 'Terbitkan Pengumuman'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Hapus Pengumuman?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pengumuman <strong>"{deleteTarget.title}"</strong> akan dihapus permanen dan tidak lagi tampil di halaman presensi.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default AnnouncementsPage;
