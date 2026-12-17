import React, { useState } from 'react';
import { Camera, Heart, ImagePlus, Pencil, Sparkles, Trash2, X } from 'lucide-react';
import type { GalleryCategory, GalleryItem, MembershipStatus } from '../types/app';
import { compressAndUploadImage } from '../utils/imageUpload';
import { SmartImage } from './SmartImage';

interface GallerySectionProps {
  items: GalleryItem[];
  isSignedIn: boolean;
  isApprovedMember: boolean;
  currentUserId?: string;
  isAdmin?: boolean;
  membershipStatus?: MembershipStatus;
  onRequireAuth: () => void;
  onOpenMemberRegister: () => void;
  onAddGalleryItem: (item: {
    title: string;
    category: GalleryCategory;
    yarnInfo: string;
    hookSize: string;
    caption: string;
    imageUrl: string;
  }) => Promise<void>;
  onUpdateGalleryItem: (
    itemId: string,
    item: {
      title: string;
      category: GalleryCategory;
      yarnInfo: string;
      hookSize: string;
      caption: string;
      imageUrl: string;
    }
  ) => Promise<void>;
  onDeleteGalleryItem: (itemId: string) => Promise<void>;
  onLikeItem: (itemId: string) => Promise<void>;
}

const GALLERY_CATEGORIES: ('Semua' | GalleryCategory)[] = [
  'Semua',
  'Tas Rajut',
  'Amigurumi',
  'Wearables',
  'Home Decor',
  'Granny Square',
  'Lainnya',
];

export const GallerySection: React.FC<GallerySectionProps> = ({
  items,
  isSignedIn,
  isApprovedMember,
  currentUserId,
  isAdmin = false,
  membershipStatus,
  onRequireAuth,
  onOpenMemberRegister,
  onAddGalleryItem,
  onUpdateGalleryItem,
  onDeleteGalleryItem,
  onLikeItem,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | GalleryCategory>('Semua');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);
  const [editingItem, setEditingItem] = useState<GalleryItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GalleryCategory>('Tas Rajut');
  const [yarnInfo, setYarnInfo] = useState('');
  const [hookSize, setHookSize] = useState('');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canModifyItem = (item: GalleryItem) =>
    Boolean(isSignedIn && (isAdmin || (isApprovedMember && currentUserId && item.authorId === currentUserId)));

  const filtered =
    selectedCategory === 'Semua'
      ? items
      : items.filter((i) => i.category === selectedCategory);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadingPhoto(true);
    try {
      const url = await compressAndUploadImage(file, 'gallery', 1200);
      setImageUrl(url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl) return;
    setUploadError(null);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        yarnInfo: yarnInfo.trim(),
        hookSize: hookSize.trim(),
        caption: caption.trim(),
        imageUrl,
      };
      if (editingItem) {
        await onUpdateGalleryItem(editingItem.id, payload);
      } else {
        await onAddGalleryItem(payload);
      }
      setTitle('');
      setYarnInfo('');
      setHookSize('');
      setCaption('');
      setImageUrl('');
      setEditingItem(null);
      setShowUploadModal(false);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Gagal menyimpan karya ke galeri.';
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed?.error) msg = parsed.error;
      } catch {
        // Keep plain message
      }
      setUploadError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenUpload = () => {
    if (!isSignedIn) {
      onRequireAuth();
      return;
    }
    if (!isApprovedMember) {
      onOpenMemberRegister();
      return;
    }
    setEditingItem(null);
    setTitle('');
    setCategory('Tas Rajut');
    setYarnInfo('');
    setHookSize('');
    setCaption('');
    setImageUrl('');
    setUploadError(null);
    setShowUploadModal(true);
  };

  const handleOpenEdit = (item: GalleryItem) => {
    setActiveItem(null);
    setEditingItem(item);
    setTitle(item.title);
    setCategory(item.category);
    setYarnInfo(item.yarnInfo || '');
    setHookSize(item.hookSize || '');
    setCaption(item.caption || '');
    setImageUrl(item.imageUrl);
    setUploadError(null);
    setShowUploadModal(true);
  };

  const handleConfirmDelete = async (itemId: string) => {
    setDeletingId(itemId);
    try {
      await onDeleteGalleryItem(itemId);
      setConfirmDeleteId(null);
      if (activeItem?.id === itemId) setActiveItem(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6D438E] tracking-wide">
            Etalase Karya Anggota · D&apos;mamy Crochet Community
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1A1421]">
            Galeri Hasil Karya Rajut
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1ECF5] rounded-lg overflow-x-auto max-w-full">
            {GALLERY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-[#1A1421] shadow-sm'
                    : 'text-neutral-600 hover:text-[#1A1421]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleOpenUpload}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs font-medium hover:bg-[#593575] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>
              {!isSignedIn
                ? 'Upload Foto Karya'
                : isApprovedMember
                ? 'Upload Foto Karya'
                : membershipStatus === 'pending'
                ? 'Menunggu Approval'
                : 'Daftar Anggota'}
            </span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 sm:p-14 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5EFF9] text-[#6D438E] flex items-center justify-center">
            <ImagePlus className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="font-display text-xl font-semibold text-[#1A1421]">
              Galeri Karya Masih Kosong
            </h3>
            <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
              Hanya anggota D&apos;mamy Crochet yang telah mendaftar dan disetujui Super Admin yang dapat mengunggah foto karya rajutan, jenis benang, dan ukuran hakpen di galeri ini.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenUpload}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>
              {!isSignedIn
                ? 'Masuk Google & Daftar Anggota'
                : isApprovedMember
                ? 'Upload Karya Pertama'
                : membershipStatus === 'pending'
                ? 'Menunggu Persetujuan Super Admin'
                : 'Daftar Anggota untuk Upload Karya'}
            </span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              onClick={() => setActiveItem(item)}
              className="group bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:border-[#6D438E]/40 transition-colors"
            >
              <div className="aspect-[4/3] bg-neutral-100 overflow-hidden">
                <SmartImage
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between text-xs text-neutral-500">
                  <span className="font-medium text-[#6D438E]">{item.category}</span>
                  {item.hookSize && <span className="font-mono">Hakpen {item.hookSize}</span>}
                </div>

                <h3 className="mt-1.5 font-display text-lg font-semibold text-[#1A1421] leading-snug">
                  {item.title}
                </h3>

                {item.yarnInfo && (
                  <p className="mt-1 text-xs text-neutral-600">Benang: {item.yarnInfo}</p>
                )}

                <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-neutral-100">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.authorLogoUrl ? (
                      <img
                        src={item.authorLogoUrl}
                        alt={item.authorName}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover border border-neutral-200 shrink-0"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-[#F1ECF5] text-[#6D438E] text-[10px] font-semibold flex items-center justify-center shrink-0">
                        {item.authorName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <span className="text-xs text-neutral-600 truncate">{item.authorName}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {canModifyItem(item) && (
                      confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleConfirmDelete(item.id)}
                            className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === item.id ? 'Hapus...' : 'Ya'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded border border-neutral-300 text-neutral-600 text-[11px] font-medium cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 text-xs text-neutral-700 hover:border-[#6D438E] hover:text-[#6D438E] cursor-pointer"
                            title="Edit karya"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 text-xs text-red-700 hover:border-red-300 hover:bg-red-50 cursor-pointer"
                            title="Hapus karya"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Hapus</span>
                          </button>
                        </>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => onLikeItem(item.id)}
                      className="inline-flex items-center gap-1 text-xs font-mono text-[#C2547D] hover:text-[#a13d63] cursor-pointer shrink-0 tabular-nums pl-1"
                    >
                      <Heart className="w-4 h-4" />
                      <span>{item.likesCount}</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Lightbox */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveItem(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden border border-neutral-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/3] bg-neutral-100">
              <SmartImage
                src={activeItem.imageUrl}
                alt={activeItem.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#6D438E]">{activeItem.category}</p>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[#1A1421]">
                    {activeItem.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-neutral-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-600">
                <span>Pembuat: {activeItem.authorName}</span>
                {activeItem.yarnInfo && <span>· Benang: {activeItem.yarnInfo}</span>}
                {activeItem.hookSize && <span>· Hakpen: {activeItem.hookSize}</span>}
              </div>
              {activeItem.caption && (
                <p className="text-sm text-neutral-700 leading-relaxed">{activeItem.caption}</p>
              )}

              {canModifyItem(activeItem) && (
                <div className="pt-3 border-t border-neutral-200 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(activeItem)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#6D438E] text-[#6D438E] text-xs font-medium hover:bg-[#F5EFF9] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Karya</span>
                  </button>
                  {confirmDeleteId === activeItem.id ? (
                    <>
                      <button
                        type="button"
                        disabled={deletingId === activeItem.id}
                        onClick={() => handleConfirmDelete(activeItem.id)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        {deletingId === activeItem.id ? 'Menghapus...' : 'Konfirmasi Hapus'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium text-neutral-700 cursor-pointer"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeItem.id)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-medium hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Karya</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload / Edit Gallery Modal */}
      {showUploadModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setShowUploadModal(false);
            setEditingItem(null);
          }}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 border border-neutral-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#1A1421]">
                {editingItem ? "Edit Karya Galeri D'mamy" : "Upload Karya ke Galeri D'mamy"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowUploadModal(false);
                  setEditingItem(null);
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Foto Hasil Karya Rajut *
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-neutral-300 rounded-xl p-5 cursor-pointer hover:border-[#6D438E] transition-colors bg-[#FAF8FB]">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {imageUrl ? (
                  <SmartImage
                    src={imageUrl}
                    alt="Preview karya"
                    className="max-h-48 rounded-lg object-cover"
                  />
                ) : (
                  <div className="text-center space-y-1">
                    <ImagePlus className="w-7 h-7 mx-auto text-[#6D438E]" />
                    <p className="text-xs font-medium text-[#1A1421]">
                      {uploadingPhoto ? 'Mengompresi & mengunggah foto...' : 'Ketuk untuk pilih foto dari galeri / kamera'}
                    </p>
                    <p className="text-[11px] text-neutral-500">JPG, PNG, atau WebP</p>
                  </div>
                )}
              </label>
              {uploadError && <p className="mt-1 text-xs text-red-700">{uploadError}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Judul Karya *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Tas Granny Square Lilac"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GalleryCategory)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
                >
                  {GALLERY_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Jenis Benang</label>
                <input
                  type="text"
                  value={yarnInfo}
                  onChange={(e) => setYarnInfo(e.target.value)}
                  placeholder="Mis. Milk Cotton 5-ply"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Ukuran Hakpen</label>
                <input
                  type="text"
                  value={hookSize}
                  onChange={(e) => setHookSize(e.target.value)}
                  placeholder="Mis. 3.5 mm / No. 6"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Cerita / Catatan Pola</label>
              <textarea
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Ceritakan inspirasi atau tips saat merajut karya ini..."
                className="w-full p-3 rounded-lg border border-neutral-300 text-sm"
              />
            </div>

            {uploadError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {uploadError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingPhoto || !imageUrl}
              className="w-full min-h-[46px] rounded-xl bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Menyimpan...'
                  : editingItem
                  ? 'Simpan Perubahan Karya'
                  : 'Bagikan ke Galeri Komunitas'}
              </span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
