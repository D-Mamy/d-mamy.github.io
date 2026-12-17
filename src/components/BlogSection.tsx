import React, { useState } from 'react';
import { BookOpen, ImagePlus, Pencil, PenSquare, Plus, Trash2, X } from 'lucide-react';
import type { BlogCategory, BlogPost, MembershipStatus } from '../types/app';
import { compressAndUploadImage } from '../utils/imageUpload';
import { SmartImage } from './SmartImage';

interface BlogSectionProps {
  posts: BlogPost[];
  isSignedIn: boolean;
  isApprovedMember: boolean;
  currentUserId?: string;
  isAdmin?: boolean;
  membershipStatus?: MembershipStatus;
  onRequireAuth: () => void;
  onOpenMemberRegister: () => void;
  onCreatePost: (post: Omit<BlogPost, 'id' | 'authorId' | 'authorName' | 'authorLogoUrl' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdatePost: (postId: string, post: Omit<BlogPost, 'id' | 'authorId' | 'authorName' | 'authorLogoUrl' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
}

const BLOG_CATEGORIES: ('Semua' | BlogCategory)[] = [
  'Semua',
  'Kegiatan',
  'Event',
  'Tips & Trik',
  'Pola',
  'Hakpen',
  'Benang',
  'Cerita Rajut',
];

export const BlogSection: React.FC<BlogSectionProps> = ({
  posts,
  isSignedIn,
  isApprovedMember,
  currentUserId,
  isAdmin = false,
  membershipStatus,
  onRequireAuth,
  onOpenMemberRegister,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [activePost, setActivePost] = useState<BlogPost | null>(null);
  const [showComposer, setShowComposer] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BlogCategory>('Tips & Trik');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInlinePhoto, setUploadingInlinePhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [imgErrorIds, setImgErrorIds] = useState<Record<string, boolean>>({});

  const canModifyPost = (post: BlogPost) =>
    Boolean(isSignedIn && (isAdmin || (isApprovedMember && currentUserId && post.authorId === currentUserId)));

  const filteredPosts =
    selectedCategory === 'Semua'
      ? posts
      : posts.filter((p) => p.category === selectedCategory);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError(null);
    setUploadingCover(true);
    try {
      const url = await compressAndUploadImage(file, 'posts', 1000);
      setCoverImage(url);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengunggah foto sampul.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleInlinePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError(null);
    setUploadingInlinePhoto(true);
    try {
      const url = await compressAndUploadImage(file, 'posts', 1000);
      setContent((prev) => `${prev ? `${prev.trimEnd()}\n\n` : ''}![Foto rajutan](${url})\n`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengunggah foto isi artikel.');
    } finally {
      setUploadingInlinePhoto(false);
      e.target.value = '';
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const cleanTitle = title.trim();
    const cleanExcerpt = excerpt.trim();
    const cleanContent = content.trim();

    if (cleanTitle.length < 2) {
      setSubmitError('Judul artikel minimal 2 karakter.');
      return;
    }
    if (cleanExcerpt.length < 2) {
      setSubmitError('Ringkasan singkat minimal 2 karakter.');
      return;
    }
    if (cleanContent.length < 3) {
      setSubmitError('Isi artikel minimal 3 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        category,
        title: cleanTitle,
        excerpt: cleanExcerpt,
        content: cleanContent,
        coverImage: coverImage || undefined,
        readMinutes: Math.max(2, Math.ceil(cleanContent.split(/\s+/).length / 160)),
      };
      if (editingPost) {
        await onUpdatePost(editingPost.id, payload);
      } else {
        await onCreatePost(payload);
      }
      setTitle('');
      setExcerpt('');
      setContent('');
      setCoverImage('');
      setEditingPost(null);
      setSubmitError(null);
      setShowComposer(false);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Gagal menyimpan artikel.';
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed?.error) msg = parsed.error;
      } catch {
        // Keep plain message
      }
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenComposer = () => {
    if (!isSignedIn) {
      onRequireAuth();
      return;
    }
    if (!isApprovedMember) {
      onOpenMemberRegister();
      return;
    }
    setEditingPost(null);
    setTitle('');
    setCategory('Tips & Trik');
    setExcerpt('');
    setContent('');
    setCoverImage('');
    setSubmitError(null);
    setShowComposer(true);
  };

  const handleOpenEdit = (post: BlogPost) => {
    setActivePost(null);
    setEditingPost(post);
    setTitle(post.title);
    setCategory(post.category);
    setExcerpt(post.excerpt);
    setContent(post.content);
    setCoverImage(post.coverImage || '');
    setSubmitError(null);
    setShowComposer(true);
  };

  const handleConfirmDelete = async (postId: string) => {
    setDeletingId(postId);
    try {
      await onDeletePost(postId);
      setConfirmDeleteId(null);
      if (activePost?.id === postId) setActivePost(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6D438E] tracking-wide">
            Blog Resmi Komunitas · Kegiatan, Event, Pola, Hakpen, Benang &amp; Cerita Rajut
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1A1421]">
            Jurnal Komunitas D&apos;mamy Crochet
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1ECF5] rounded-lg overflow-x-auto max-w-full">
            {BLOG_CATEGORIES.map((cat) => (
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
            onClick={handleOpenComposer}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#6D438E] text-white text-xs font-medium hover:bg-[#593575] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {!isSignedIn
                ? 'Tulis Artikel'
                : isApprovedMember
                ? 'Tulis Artikel'
                : membershipStatus === 'pending'
                ? 'Menunggu Approval'
                : 'Daftar Anggota'}
            </span>
          </button>
        </div>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-2xl p-10 sm:p-14 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5EFF9] text-[#6D438E] flex items-center justify-center">
            <PenSquare className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="font-display text-xl font-semibold text-[#1A1421]">
              Blog Komunitas Masih Kosong
            </h3>
            <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
              Ruang ini khusus untuk anggota terdaftar D&apos;mamy Crochet yang telah disetujui Super Admin untuk berbagi kegiatan, event, tips &amp; trik rajut, hakpen, benang, serta pola favorit.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenComposer}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {!isSignedIn
                ? 'Masuk Google & Daftar Anggota'
                : isApprovedMember
                ? 'Tulis Artikel Pertama'
                : membershipStatus === 'pending'
                ? 'Cek Status Persetujuan Admin'
                : 'Daftar Anggota untuk Menulis'}
            </span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredPosts.map((post) => {
            const imgKey = `${post.id}:${post.coverImage || ''}`;
            const hasImgError = imgErrorIds[imgKey];
            return (
              <article
                key={post.id}
                onClick={() => setActivePost(post)}
                className="group bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:border-[#6D438E]/40 transition-colors"
              >
                <div className="aspect-[4/3] bg-neutral-100 overflow-hidden">
                  {post.coverImage && !hasImgError ? (
                    <SmartImage
                      src={post.coverImage}
                      alt={post.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgErrorIds((prev) => ({ ...prev, [imgKey]: true }))}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F5EFF9] text-[#6D438E] p-6 text-center">
                      <BookOpen className="w-8 h-8 mb-2 opacity-75" />
                      <span className="text-xs font-medium">{post.category}</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <span className="font-medium text-[#6D438E]">{post.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{post.readMinutes} mnt baca</span>
                  </div>

                  <h3 className="mt-2 font-display text-lg font-semibold text-[#1A1421] leading-snug group-hover:text-[#6D438E] transition-colors">
                    {post.title}
                  </h3>

                  <p className="mt-2 text-sm text-neutral-600 line-clamp-3 leading-relaxed">
                    {post.excerpt}
                  </p>

                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs text-neutral-500 border-t border-neutral-100">
                    <div className="flex items-center gap-2 min-w-0">
                      {post.authorLogoUrl && (
                        <img
                          src={post.authorLogoUrl}
                          alt={post.authorName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover shrink-0"
                        />
                      )}
                      <span className="truncate">{post.authorName}</span>
                    </div>
                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canModifyPost(post) && (
                        confirmDeleteId === post.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === post.id}
                              onClick={() => handleConfirmDelete(post.id)}
                              className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                            >
                              {deletingId === post.id ? 'Hapus...' : 'Ya, Hapus'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-neutral-300 text-neutral-600 text-[11px] font-medium hover:bg-neutral-50 cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(post)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 text-neutral-700 hover:border-[#6D438E] hover:text-[#6D438E] transition-colors cursor-pointer"
                              title="Edit artikel"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(post.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 text-red-700 hover:border-red-300 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Hapus artikel"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          </>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => setActivePost(post)}
                        className="font-medium text-[#6D438E] cursor-pointer pl-1"
                      >
                        Baca
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Article Reader Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePost(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto border border-neutral-200"
            onClick={(e) => e.stopPropagation()}
          >
            {activePost.coverImage && (
              <div className="aspect-[16/9] bg-neutral-100">
                <SmartImage
                  src={activePost.coverImage}
                  alt={activePost.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <span className="font-medium text-[#6D438E]">{activePost.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePost.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activePost.readMinutes} menit baca</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePost(null)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-neutral-100 text-neutral-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <h2 className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-[#1A1421]">
                {activePost.title}
              </h2>

              <div className="mt-5 space-y-4 text-sm sm:text-base text-neutral-700 leading-relaxed">
                {activePost.content.split('\n').map((line, idx) => {
                  const imgMatch = line.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
                  if (imgMatch) {
                    return (
                      <figure key={idx} className="my-3">
                        <SmartImage
                          src={imgMatch[2]}
                          alt={imgMatch[1] || activePost.title}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[420px] object-cover rounded-xl border border-neutral-200"
                        />
                      </figure>
                    );
                  }
                  if (!line.trim()) {
                    return <div key={idx} className="h-1" />;
                  }
                  return <p key={idx}>{line}</p>;
                })}
              </div>

              {canModifyPost(activePost) && (
                <div className="mt-6 pt-4 border-t border-neutral-200 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(activePost)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#6D438E] text-[#6D438E] text-xs font-medium hover:bg-[#F5EFF9] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Artikel</span>
                  </button>
                  {confirmDeleteId === activePost.id ? (
                    <>
                      <button
                        type="button"
                        disabled={deletingId === activePost.id}
                        onClick={() => handleConfirmDelete(activePost.id)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        {deletingId === activePost.id ? 'Menghapus...' : 'Konfirmasi Hapus'}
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
                      onClick={() => setConfirmDeleteId(activePost.id)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-medium hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Artikel</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Article Composer / Editor Modal */}
      {showComposer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setShowComposer(false);
            setEditingPost(null);
          }}
        >
          <form
            onSubmit={handlePublish}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 border border-neutral-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-[#1A1421]">
                {editingPost ? "Edit Artikel Komunitas D'mamy" : "Tulis Artikel Komunitas D'mamy"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowComposer(false);
                  setEditingPost(null);
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Topik Rajut</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BlogCategory)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
              >
                {BLOG_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-neutral-700">Foto Sampul (Opsional)</label>
                {coverImage && (
                  <button
                    type="button"
                    onClick={() => setCoverImage('')}
                    className="text-[11px] text-red-700 hover:underline cursor-pointer"
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
              <label className="flex items-center gap-3 p-3 rounded-lg border border-dashed border-neutral-300 cursor-pointer hover:border-[#6D438E]">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleCoverUpload}
                  className="hidden"
                />
                {coverImage ? (
                  <SmartImage
                    src={coverImage}
                    alt="Preview foto sampul"
                    className="w-16 h-16 rounded-lg object-cover border border-neutral-200 shrink-0"
                  />
                ) : (
                  <ImagePlus className="w-5 h-5 text-[#6D438E] shrink-0" />
                )}
                <span className="text-xs text-neutral-700">
                  {uploadingCover
                    ? 'Mengunggah foto...'
                    : coverImage
                    ? 'Foto sampul terpasang (ketuk untuk ganti)'
                    : 'Upload foto kegiatan / pola / benang'}
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Judul Artikel *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Memilih Ukuran Hakpen Tulip untuk Benang Milk Cotton"
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Ringkasan Singkat *</label>
              <input
                type="text"
                required
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Ringkasan 1-2 kalimat untuk kartu artikel"
                className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1 gap-2">
                <label className="block text-xs font-medium text-neutral-700">Isi Artikel *</label>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D438E] hover:underline cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingInlinePhoto ? 'Mengunggah foto...' : 'Sisipkan Foto ke Isi Artikel'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleInlinePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                required
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Bagikan pengalaman merajut, pola tusuk, tips hakpen, atau jadwal event komunitas..."
                className="w-full p-3 rounded-lg border border-neutral-300 text-sm"
              />
            </div>

            {submitError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {submitError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowComposer(false);
                  setEditingPost(null);
                }}
                className="px-4 py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || uploadingCover || uploadingInlinePhoto}
                className="px-5 py-2.5 rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : editingPost ? 'Simpan Perubahan' : 'Publikasikan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
