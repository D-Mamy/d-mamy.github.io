import React, { useEffect, useState } from 'react';
import { Camera, Check, Clock, LogIn, Shield, UserCheck, UserPlus, XCircle } from 'lucide-react';
import { SUKABUMI_LOCATIONS } from '../data/sukabumi';
import type { UserProfile } from '../types/app';
import { compressAndUploadImage } from '../utils/imageUpload';

interface MemberProfileCardProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  onRequireAuth: () => void;
  onSaveProfile: (updates: {
    displayName: string;
    phone: string;
    logoUrl: string;
    bio: string;
    kecamatan: string;
    membershipNote: string;
    submitRegistration?: boolean;
  }) => Promise<void>;
  onOpenSuperAdmin?: () => void;
}

export const MemberProfileCard: React.FC<MemberProfileCardProps> = ({
  isSignedIn,
  isAdmin,
  userProfile,
  onRequireAuth,
  onSaveProfile,
  onOpenSuperAdmin,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [bio, setBio] = useState('');
  const [kecamatan, setKecamatan] = useState('Cikole');
  const [membershipNote, setMembershipNote] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setLogoUrl(userProfile.logoUrl || '');
      setBio(userProfile.bio || '');
      setKecamatan(userProfile.kecamatan || 'Cikole');
      setMembershipNote(userProfile.membershipNote || '');
    }
  }, [userProfile]);

  const status = isAdmin ? 'approved' : userProfile?.membershipStatus || 'unregistered';

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const url = await compressAndUploadImage(file, 'logos', 400);
      setLogoUrl(url);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent, submitRegistration = false) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
        logoUrl,
        bio: bio.trim(),
        kecamatan,
        membershipNote: membershipNote.trim(),
        submitRegistration,
      });
      setSavedToast(
        submitRegistration
          ? 'Pendaftaran anggota dikirim! Menunggu persetujuan Super Admin.'
          : 'Profil & logo berhasil disimpan!'
      );
      setTimeout(() => setSavedToast(null), 4000);
    } finally {
      setSaving(false);
    }
  };

  if (!isSignedIn) {
    return (
      <section className="bg-white border border-neutral-200 rounded-2xl p-8 sm:p-12 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F5EFF9] text-[#6D438E] flex items-center justify-center">
          <UserCheck className="w-7 h-7" />
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#1A1421]">
          Pendaftaran Anggota Komunitas D&apos;mamy Crochet
        </h2>
        <p className="text-sm text-neutral-600 max-w-lg mx-auto leading-relaxed">
          Untuk menulis artikel blog atau mengunggah foto hasil karya ke galeri, silakan masuk dengan Google lalu ajukan pendaftaran anggota agar disetujui oleh Super Admin.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] transition-colors inline-flex items-center gap-2 cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>Masuk dengan Google</span>
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-3xl mx-auto bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200">
        <div>
          <p className="text-xs font-medium text-[#6D438E]">
            Pendaftaran &amp; Identitas Anggota Komunitas
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#1A1421]">
            Profil, Logo &amp; Keanggotaan Perajut
          </h2>
        </div>

        {isAdmin && onOpenSuperAdmin && (
          <button
            type="button"
            onClick={onOpenSuperAdmin}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1A1421] text-white text-xs font-medium flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Shield className="w-4 h-4" />
            <span>Buka Panel Super Admin</span>
          </button>
        )}
      </div>

      {/* Membership Approval Status Notice */}
      {status === 'approved' ? (
        <div className="p-4 rounded-xl bg-[#F5EFF9] border border-[#DFCFEA] flex items-start gap-3">
          <Check className="w-5 h-5 text-[#6D438E] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#1A1421]">
              {isAdmin ? 'Super Admin & Kontributor Resmi' : 'Anggota Resmi Disetujui'}
            </p>
            <p className="text-xs text-neutral-700 mt-0.5 leading-relaxed">
              Akun Anda telah disetujui. Anda dapat menulis artikel di Blog D&apos;mamy Crochet dan mengunggah foto karya rajutan ke Galeri Komunitas.
            </p>
          </div>
        </div>
      ) : status === 'pending' ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Pendaftaran Sedang Menunggu Persetujuan Super Admin
            </p>
            <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
              Permohonan keanggotaan Anda sudah masuk ke daftar tinjauan Super Admin. Setelah disetujui, tombol tulis artikel dan upload karya akan aktif otomatis.
            </p>
          </div>
        </div>
      ) : status === 'rejected' ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
          <XCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">
              Pendaftaran Perlu Diperbaiki
            </p>
            <p className="text-xs text-red-800 mt-0.5 leading-relaxed">
              Mohon lengkapi nama perajut, nomor WhatsApp, serta catatan perkenalan rajut Anda di bawah, lalu ajukan pendaftaran ulang.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#FAF8FB] border border-neutral-200 flex items-start gap-3">
          <UserPlus className="w-5 h-5 text-[#6D438E] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#1A1421]">
              Belum Terdaftar sebagai Kontributor Komunitas
            </p>
            <p className="text-xs text-neutral-600 mt-0.5 leading-relaxed">
              Hanya anggota terdaftar yang disetujui Super Admin yang dapat menulis artikel blog dan mengunggah konten galeri. Lengkapi biodata di bawah dan klik <strong>Daftar Jadi Anggota Resmi</strong>.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => handleSubmit(e, status === 'unregistered' || status === 'rejected')}
        className="space-y-5"
      >
        {/* Member Logo Upload */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="w-24 h-24 rounded-2xl bg-[#F5EFF9] border border-neutral-200 overflow-hidden flex items-center justify-center shrink-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-2xl font-semibold text-[#6D438E]">
                {(displayName || 'D').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#1A1421]">
              Logo Pribadi / Sanggar Rajut Anggota
            </p>
            <p className="text-xs text-neutral-500">
              Logo ini akan tampil di artikel blog, kartu galeri karya, dan toko Anda saat marketplace dibuka.
            </p>
            <label className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg border border-[#6D438E] text-[#6D438E] text-xs font-medium hover:bg-[#6D438E] hover:text-white transition-colors cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>{uploadingLogo ? 'Mengunggah Logo...' : 'Upload Logo Anggota'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadLogo}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Nama Perajut / Nama Sanggar *
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Kecamatan (Sukabumi)
            </label>
            <select
              value={kecamatan}
              onChange={(e) => setKecamatan(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm bg-white"
            >
              {SUKABUMI_LOCATIONS.map((l) => (
                <option key={l.name} value={l.name}>
                  {l.name} — {l.type}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Nomor WhatsApp (Aktif untuk Verifikasi) *
          </label>
          <input
            type="tel"
            required={status === 'unregistered' || status === 'rejected'}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0812..."
            className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Bio Singkat &amp; Spesialisasi Rajutan
          </label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Contoh: Suka merajut tas granny square dan amigurumi dengan benang katun susu."
            className="w-full p-3 rounded-lg border border-neutral-300 text-sm"
          />
        </div>

        {!isAdmin && (
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Catatan Pendaftaran untuk Super Admin
            </label>
            <input
              type="text"
              value={membershipNote}
              onChange={(e) => setMembershipNote(e.target.value)}
              placeholder="Contoh: Anggota kopdar Cikole / ingin berbagi pola tas rajut pemula"
              className="w-full min-h-[44px] px-3 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {savedToast ? (
            <span className="text-xs font-medium text-[#6D438E] flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              {savedToast}
            </span>
          ) : (
            <span />
          )}

          {status === 'unregistered' || status === 'rejected' ? (
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] disabled:opacity-50 flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {saving
                  ? 'Mengirim...'
                  : status === 'rejected'
                  ? 'Ajukan Ulang Pendaftaran Anggota'
                  : 'Daftar Jadi Anggota Resmi'}
              </span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil Anggota'}
            </button>
          )}
        </div>
      </form>
    </section>
  );
};
