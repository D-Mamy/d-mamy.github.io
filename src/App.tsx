import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { ArrowRight, Camera, LogIn, LogOut, Shield, UserCheck } from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider, testFirestoreConnection } from './firebase';
import { DMAMY_LOGO, SUKABUMI_CENTER, SUKABUMI_LOCATIONS, type CurrencyCode } from './data/sukabumi';
import {
  SEED_COUPONS,
  SEED_MERCHANTS,
  SEED_NOTIFICATIONS,
  SEED_ORDERS,
  SEED_PAYOUTS,
  SEED_POSTS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
} from './data/seedData';
import {
  createOrderInFirestore,
  DEFAULT_APP_SETTINGS,
  deleteGalleryItemFromFirestore,
  deletePostFromFirestore,
  ensureUserProfile,
  fetchAllMembersForAdmin,
  fetchAppSettings,
  fetchPublicCatalog,
  fetchUserOrdersAndPayouts,
  likeGalleryItemInFirestore,
  saveAppSettingsToFirestore,
  saveGalleryItemToFirestore,
  saveMerchantToFirestore,
  savePayoutToFirestore,
  savePostToFirestore,
  saveProductToFirestore,
  saveReviewToFirestore,
  syncSeedDataToFirestore,
  updateGalleryItemInFirestore,
  updateMemberApprovalInFirestore,
  updateOrderStatusInFirestore,
  updatePostInFirestore,
  updateUserProfileDetails,
} from './services/firestoreService';
import type {
  AppNotification,
  AppSettings,
  BlogPost,
  CartItem,
  Coupon,
  GalleryCategory,
  GalleryItem,
  Merchant,
  Order,
  Payout,
  Product,
  Review,
  ShippingOption,
  UserProfile,
} from './types/app';
import { TopBar, type ActiveTab } from './components/TopBar';
import { GeoRadarMap } from './components/GeoRadarMap';
import { BlogSection } from './components/BlogSection';
import { GallerySection } from './components/GallerySection';
import { MemberProfileCard } from './components/MemberProfileCard';
import { MemberChatSection } from './components/MemberChatSection';
import { MarketplaceSection } from './components/MarketplaceSection';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { OrdersTrackingView } from './components/OrdersTrackingView';
import { AdminMerchantDashboard } from './components/AdminMerchantDashboard';
import { ChatbotWidget } from './components/ChatbotWidget';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import { triggerLocalPushNotification } from './hooks/usePWAInstall';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('beranda');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Progressive Module Visibility (Controlled by Super Admin via Firestore)
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  // Sukabumi Geo-Radius State
  const [selectedKecamatan, setSelectedKecamatan] = useState('Cikole');
  const [userLat, setUserLat] = useState(SUKABUMI_CENTER.lat);
  const [userLng, setUserLng] = useState(SUKABUMI_CENTER.lng);
  const [maxRadiusKm, setMaxRadiusKm] = useState(25);
  const [currency, setCurrency] = useState<CurrencyCode>('IDR');

  // Clean Empty Start (Populated dynamically from Firestore or user uploads)
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [allMembers, setAllMembers] = useState<UserProfile[]>([]);

  // Cart & UI State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const isAdmin = Boolean(firebaseUser?.email === ADMIN_EMAIL && firebaseUser?.emailVerified);
  const isApprovedMember = Boolean(isAdmin || userProfile?.membershipStatus === 'approved');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Boot Firestore connection check + App Settings + Public catalog + Auth listener
  useEffect(() => {
    testFirestoreConnection();

    fetchAppSettings()
      .then((cfg) => setSettings(cfg))
      .catch(() => {});

    fetchPublicCatalog()
      .then((res) => {
        setMerchants(res.merchants);
        setProducts(res.products);
        setPosts(res.posts);
        setGallery(res.gallery);
        setReviews(res.reviews);
        setCoupons(res.coupons);
      })
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const prof = await ensureUserProfile(user);
          setUserProfile(prof);
          const isAdm = user.email === ADMIN_EMAIL && user.emailVerified;
          const userData = await fetchUserOrdersAndPayouts(user.uid, isAdm);
          setOrders(userData.orders);
          setPayouts(userData.payouts);
          setNotifications(userData.notifications);
          if (isAdm) {
            fetchAllMembersForAdmin().then(setAllMembers).catch(() => {});
          } else {
            setAllMembers([]);
          }
        } catch (err) {
          console.error(err);
        }
      } else {
        setUserProfile(null);
        setOrders([]);
        setPayouts([]);
        setNotifications([]);
        setAllMembers([]);
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  // Keep active tab valid if Super Admin disables a module
  useEffect(() => {
    if (activeTab === 'katalog' && !settings.enableMarketplace) {
      setActiveTab('beranda');
    } else if (activeTab === 'pesanan' && !settings.enableOrdersTracking) {
      setActiveTab('beranda');
    } else if (activeTab === 'admin' && !isAdmin && !settings.enableMarketplace) {
      setActiveTab('beranda');
    }
  }, [activeTab, settings, isAdmin]);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      if (err instanceof Error) setAuthMessage(err.message);
    });
  }, []);

  const handleSignIn = async () => {
    setAuthMessage(null);
    setShowAuthModal(true);
  };

  const handleGoogleSignIn = async () => {
    setAuthMessage(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setShowAuthModal(false);
      showToast("Selamat datang di Komunitas D'mamy Crochet!");
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/cancelled-popup-request'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirErr) {
          setAuthMessage(redirErr instanceof Error ? redirErr.message : 'Gagal masuk dengan Google.');
          return;
        }
      }
      setAuthMessage(error instanceof Error ? error.message : 'Gagal masuk dengan Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage(null);
    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        if (authName.trim()) {
          await updateProfile(cred.user, { displayName: authName.trim() });
        }
        await sendEmailVerification(cred.user).catch(() => {});
        setShowAuthModal(false);
        showToast('Akun dibuat! Cek email untuk verifikasi agar bisa upload karya/blog.');
      } else {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        setShowAuthModal(false);
        showToast("Selamat datang kembali di D'mamy Crochet!");
      }
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : 'Gagal masuk dengan Email.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async () => {
    setAuthMessage(null);
    if (!authEmail.trim()) {
      setAuthMessage('Masukkan alamat email terlebih dahulu untuk mengirim link buat/reset password.');
      return;
    }
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, authEmail.trim());
      showToast('Link buat/reset password sudah dikirim ke email Anda (cek Inbox/Spam).');
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : 'Gagal mengirim email reset password.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Anda telah keluar dari akun.');
  };

  const handleSaveAppSettings = async (next: Omit<AppSettings, 'updatedAt'>) => {
    await saveAppSettingsToFirestore(next);
    setSettings({ ...next, updatedAt: new Date().toISOString() });
    showToast('Pengaturan modul aplikasi berhasil diperbarui.');
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    phone: string;
    logoUrl: string;
    bio: string;
    kecamatan: string;
    membershipNote: string;
    submitRegistration?: boolean;
  }) => {
    if (!firebaseUser) {
      await handleSignIn();
      return;
    }
    await updateUserProfileDetails(firebaseUser.uid, updates);
    const loc = SUKABUMI_LOCATIONS.find((l) => l.name === updates.kecamatan);
    setUserProfile((prev) =>
      prev
        ? {
            ...prev,
            displayName: updates.displayName,
            phone: updates.phone,
            logoUrl: updates.logoUrl,
            bio: updates.bio,
            kecamatan: updates.kecamatan,
            membershipNote: updates.membershipNote,
            membershipStatus: updates.submitRegistration ? 'pending' : prev.membershipStatus,
            lat: loc?.lat ?? prev.lat,
            lng: loc?.lng ?? prev.lng,
          }
        : prev
    );
    showToast(
      updates.submitRegistration
        ? 'Pendaftaran anggota dikirim untuk persetujuan Super Admin.'
        : 'Profil & logo anggota berhasil disimpan.'
    );
  };

  const handleMemberApproval = async (uid: string, status: 'approved' | 'rejected') => {
    await updateMemberApprovalInFirestore(uid, status);
    setAllMembers((prev) =>
      prev.map((m) => (m.uid === uid ? { ...m, membershipStatus: status } : m))
    );
    showToast(
      status === 'approved'
        ? 'Anggota berhasil disetujui untuk menulis artikel & konten.'
        : 'Pendaftaran anggota ditolak.'
    );
  };

  const handleAddGalleryItem = async (itemInput: {
    title: string;
    category: GalleryCategory;
    yarnInfo: string;
    hookSize: string;
    caption: string;
    imageUrl: string;
  }) => {
    if (!isApprovedMember) {
      showToast('Hanya anggota terdaftar yang disetujui Super Admin yang dapat mengunggah karya.');
      setActiveTab('anggota');
      return;
    }
    const item: GalleryItem = {
      id: `gal_${Date.now()}`,
      authorId: firebaseUser?.uid || 'member',
      authorName: userProfile?.displayName || "Anggota D'mamy",
      authorLogoUrl: userProfile?.logoUrl || firebaseUser?.photoURL || '',
      title: itemInput.title,
      category: itemInput.category,
      yarnInfo: itemInput.yarnInfo,
      hookSize: itemInput.hookSize,
      caption: itemInput.caption,
      imageUrl: itemInput.imageUrl,
      likesCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (firebaseUser) {
      await saveGalleryItemToFirestore({
        id: item.id,
        authorId: item.authorId,
        authorName: item.authorName,
        authorLogoUrl: item.authorLogoUrl,
        title: item.title,
        category: item.category,
        yarnInfo: item.yarnInfo,
        hookSize: item.hookSize,
        caption: item.caption,
        imageUrl: item.imageUrl,
        likesCount: 0,
      });
    }
    setGallery((prev) => [item, ...prev]);
    showToast('Foto karya berhasil ditambahkan ke galeri komunitas.');
  };

  const handleLikeGalleryItem = async (itemId: string) => {
    if (!firebaseUser) {
      await handleSignIn();
      return;
    }
    await likeGalleryItemInFirestore(itemId);
    setGallery((prev) =>
      prev.map((g) => (g.id === itemId ? { ...g, likesCount: g.likesCount + 1 } : g))
    );
  };

  const handleUpdateGalleryItem = async (
    itemId: string,
    updates: {
      title: string;
      category: GalleryCategory;
      yarnInfo: string;
      hookSize: string;
      caption: string;
      imageUrl: string;
    }
  ) => {
    if (!isApprovedMember) {
      showToast('Hanya anggota yang disetujui Super Admin yang dapat mengedit karya.');
      return;
    }
    if (firebaseUser) {
      await updateGalleryItemInFirestore(itemId, updates);
    }
    setGallery((prev) =>
      prev.map((g) =>
        g.id === itemId
          ? { ...g, ...updates, updatedAt: new Date().toISOString() }
          : g
      )
    );
    showToast('Foto karya berhasil diperbarui.');
  };

  const handleDeleteGalleryItem = async (itemId: string) => {
    if (!isApprovedMember) {
      showToast('Hanya anggota yang disetujui Super Admin yang dapat menghapus karya.');
      return;
    }
    if (firebaseUser) {
      await deleteGalleryItemFromFirestore(itemId);
    }
    setGallery((prev) => prev.filter((g) => g.id !== itemId));
    showToast('Foto karya berhasil dihapus dari galeri.');
  };

  const handleCreatePost = async (
    postInput: Omit<
      BlogPost,
      'id' | 'authorId' | 'authorName' | 'authorLogoUrl' | 'createdAt' | 'updatedAt'
    >
  ) => {
    if (!isApprovedMember) {
      showToast('Hanya anggota terdaftar yang disetujui Super Admin yang dapat menulis artikel.');
      setActiveTab('anggota');
      return;
    }
    const newPost: BlogPost = {
      id: `post_${Date.now()}`,
      authorId: firebaseUser?.uid || 'community_author',
      authorName: userProfile?.displayName || "Anggota D'mamy",
      authorLogoUrl: userProfile?.logoUrl || firebaseUser?.photoURL || '',
      ...postInput,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (firebaseUser) {
      await savePostToFirestore({
        id: newPost.id,
        authorId: newPost.authorId,
        authorName: newPost.authorName,
        authorLogoUrl: newPost.authorLogoUrl,
        category: newPost.category,
        title: newPost.title,
        excerpt: newPost.excerpt,
        content: newPost.content,
        coverImage: newPost.coverImage,
        readMinutes: newPost.readMinutes,
      });
    }
    setPosts((prev) => [newPost, ...prev]);
    showToast('Artikel komunitas berhasil diterbitkan.');
  };

  const handleUpdatePost = async (
    postId: string,
    postInput: Omit<
      BlogPost,
      'id' | 'authorId' | 'authorName' | 'authorLogoUrl' | 'createdAt' | 'updatedAt'
    >
  ) => {
    if (!isApprovedMember) {
      showToast('Hanya anggota yang disetujui Super Admin yang dapat mengedit artikel.');
      return;
    }
    if (firebaseUser) {
      await updatePostInFirestore(postId, postInput);
    }
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              ...postInput,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
    showToast('Artikel komunitas berhasil diperbarui.');
  };

  const handleDeletePost = async (postId: string) => {
    if (!isApprovedMember) {
      showToast('Hanya anggota yang disetujui Super Admin yang dapat menghapus artikel.');
      return;
    }
    if (firebaseUser) {
      await deletePostFromFirestore(postId);
    }
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    showToast('Artikel komunitas berhasil dihapus.');
  };

  const handleAddToCart = (product: Product, quantity: number, customNotes: string) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? {
                ...i,
                quantity: Math.min(product.stock, i.quantity + quantity),
                customNotes: customNotes || i.customNotes,
              }
            : i
        );
      }
      return [...prev, { product, quantity, customNotes }];
    });
    showToast(`${product.title} ditambahkan ke keranjang.`);
  };

  const handleCompleteOrder = async (params: {
    item: CartItem;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    shipping: ShippingOption;
    distanceKm: number;
    couponCode: string;
    discountIdr: number;
    pointsUsed: number;
    totalIdr: number;
    platformCommissionIdr: number;
    merchantNetIdr: number;
    earnedPoints: number;
    paymentMethod: string;
    paymentStatus: Order['paymentStatus'];
  }) => {
    const orderId = `ORD-DMY-${Date.now().toString(36).toUpperCase()}`;
    const uid = firebaseUser?.uid || 'guest_user';
    const newOrder: Order = {
      id: orderId,
      customerId: uid,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      customerAddress: params.customerAddress,
      merchantId: params.item.product.merchantId,
      merchantOwnerId: params.item.product.ownerId,
      merchantName: params.item.product.merchantName,
      productId: params.item.product.id,
      productTitle: params.item.product.title,
      quantity: params.item.quantity,
      currency,
      subtotalIdr: params.item.product.priceIdr * params.item.quantity,
      shippingIdr: params.shipping.costIdr,
      discountIdr: params.discountIdr,
      pointsUsed: params.pointsUsed,
      totalIdr: params.totalIdr,
      platformCommissionIdr: params.platformCommissionIdr,
      merchantNetIdr: params.merchantNetIdr,
      couponCode: params.couponCode,
      paymentMethod: params.paymentMethod,
      paymentStatus: params.paymentStatus,
      courierName: params.shipping.courierName,
      distanceKm: params.distanceKm,
      orderStatus: params.paymentStatus === 'paid' ? 'diproses_rajut' : 'menunggu_pembayaran',
      customNotes: params.item.customNotes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const updatedStock = Math.max(0, params.item.product.stock - params.item.quantity);
    const nextPoints = Math.max(
      0,
      (userProfile?.points ?? 200) - params.pointsUsed + params.earnedPoints
    );

    if (firebaseUser) {
      await createOrderInFirestore(
        {
          id: newOrder.id,
          customerId: newOrder.customerId,
          customerName: newOrder.customerName,
          customerPhone: newOrder.customerPhone,
          customerAddress: newOrder.customerAddress,
          merchantId: newOrder.merchantId,
          merchantOwnerId: newOrder.merchantOwnerId,
          merchantName: newOrder.merchantName,
          productId: newOrder.productId,
          productTitle: newOrder.productTitle,
          quantity: newOrder.quantity,
          currency: newOrder.currency,
          subtotalIdr: newOrder.subtotalIdr,
          shippingIdr: newOrder.shippingIdr,
          discountIdr: newOrder.discountIdr,
          pointsUsed: newOrder.pointsUsed,
          totalIdr: newOrder.totalIdr,
          platformCommissionIdr: newOrder.platformCommissionIdr,
          merchantNetIdr: newOrder.merchantNetIdr,
          couponCode: newOrder.couponCode,
          paymentMethod: newOrder.paymentMethod,
          paymentStatus: newOrder.paymentStatus,
          courierName: newOrder.courierName,
          distanceKm: newOrder.distanceKm,
          orderStatus: newOrder.orderStatus,
          customNotes: newOrder.customNotes,
        },
        updatedStock,
        nextPoints
      );
    }

    setOrders((prev) => [newOrder, ...prev]);
    setProducts((prev) =>
      prev.map((p) => (p.id === params.item.product.id ? { ...p, stock: updatedStock } : p))
    );
    setUserProfile((prev) => (prev ? { ...prev, points: nextPoints } : prev));
    setCart([]);
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        userId: uid,
        title: `Pesanan ${orderId} Terkonfirmasi`,
        body: `${params.item.product.title} sedang disiapkan oleh ${params.item.product.merchantName}.`,
        type: 'order',
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    triggerLocalPushNotification(
      `Pesanan ${orderId} Berhasil`,
      `${params.item.product.title} diproses dengan ${params.shipping.courierName}.`
    );
    if (settings.enableOrdersTracking) {
      setActiveTab('pesanan');
    }
  };

  const handleSubmitReview = async (
    productId: string,
    merchantId: string,
    rating: number,
    comment: string
  ) => {
    const rev: Review = {
      id: `rev_${Date.now()}`,
      productId,
      merchantId,
      userId: firebaseUser?.uid || 'guest',
      userName: userProfile?.displayName || 'Pembeli Terverifikasi',
      rating,
      comment,
      createdAt: new Date().toISOString(),
    };
    if (firebaseUser) {
      await saveReviewToFirestore({
        id: rev.id,
        productId: rev.productId,
        merchantId: rev.merchantId,
        userId: rev.userId,
        userName: rev.userName,
        rating: rev.rating,
        comment: rev.comment,
      });
    }
    setReviews((prev) => [rev, ...prev]);
    showToast('Terima kasih! Ulasan Anda telah ditambahkan.');
  };

  const handleVerifyMerchant = async (merchantId: string, verified: boolean) => {
    const target = merchants.find((m) => m.id === merchantId);
    if (!target) return;
    if (firebaseUser && isAdmin) {
      await saveMerchantToFirestore({ ...target, verified }, false);
    }
    setMerchants((prev) =>
      prev.map((m) => (m.id === merchantId ? { ...m, verified } : m))
    );
    showToast(
      verified
        ? `${target.name} berhasil diverifikasi.`
        : `Status verifikasi ${target.name} dicabut.`
    );
  };

  const handleRegisterMerchant = async (
    input: Omit<
      Merchant,
      'id' | 'ownerId' | 'verified' | 'balanceAvailable' | 'totalRevenue' | 'createdAt' | 'updatedAt'
    >
  ) => {
    const m: Merchant = {
      id: `m_${Date.now()}`,
      ownerId: firebaseUser?.uid || 'local_owner',
      ...input,
      verified: false,
      balanceAvailable: 0,
      totalRevenue: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (firebaseUser) {
      await saveMerchantToFirestore(
        {
          id: m.id,
          ownerId: m.ownerId,
          name: m.name,
          logoUrl: m.logoUrl,
          phase: m.phase,
          category: m.category,
          kecamatan: m.kecamatan,
          address: m.address,
          lat: m.lat,
          lng: m.lng,
          whatsapp: m.whatsapp,
          bio: m.bio,
          verified: m.verified,
          commissionRate: m.commissionRate,
          balanceAvailable: m.balanceAvailable,
          totalRevenue: m.totalRevenue,
        },
        true
      );
    }
    setMerchants((prev) => [m, ...prev]);
    showToast('Pendaftaran merchant berhasil diajukan untuk verifikasi admin.');
  };

  const handleAddProduct = async (
    input: Omit<Product, 'id' | 'ownerId' | 'ratingAvg' | 'reviewCount' | 'createdAt' | 'updatedAt'>
  ) => {
    const prod: Product = {
      id: `prod_${Date.now()}`,
      ownerId: firebaseUser?.uid || 'local_owner',
      ...input,
      ratingAvg: 5.0,
      reviewCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (firebaseUser) {
      await saveProductToFirestore(
        {
          id: prod.id,
          merchantId: prod.merchantId,
          ownerId: prod.ownerId,
          merchantName: prod.merchantName,
          title: prod.title,
          description: prod.description,
          category: prod.category,
          phase: prod.phase,
          priceIdr: prod.priceIdr,
          stock: prod.stock,
          minStockAlert: prod.minStockAlert,
          isCustomPreOrder: prod.isCustomPreOrder,
          preOrderDays: prod.preOrderDays,
          weightGram: prod.weightGram,
          imageUrl: prod.imageUrl,
          kecamatan: prod.kecamatan,
          lat: prod.lat,
          lng: prod.lng,
          ratingAvg: prod.ratingAvg,
          reviewCount: prod.reviewCount,
          active: prod.active,
        },
        true
      );
    }
    setProducts((prev) => [prod, ...prev]);
    showToast(`${prod.title} ditambahkan ke katalog.`);
  };

  const handleRestockProduct = async (productId: string, addQty: number) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const nextStock = prod.stock + addQty;
    if (firebaseUser) {
      await saveProductToFirestore({ ...prod, stock: nextStock }, false);
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, stock: nextStock } : p))
    );
    showToast(`Stok ${prod.title} bertambah +${addQty}.`);
  };

  const handleUpdateOrderStatus = async (orderId: string, status: Order['orderStatus']) => {
    if (firebaseUser) {
      await updateOrderStatusInFirestore(orderId, status);
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, orderStatus: status } : o))
    );
    showToast(`Status pesanan ${orderId} diperbarui.`);
  };

  const handleProcessPayout = async (payoutId: string, status: Payout['status']) => {
    const target = payouts.find((p) => p.id === payoutId);
    if (!target) return;
    if (firebaseUser && isAdmin) {
      await savePayoutToFirestore({ ...target, status }, false);
    }
    setPayouts((prev) => prev.map((p) => (p.id === payoutId ? { ...p, status } : p)));
    showToast(`Pencairan dana ${target.merchantName} ditandai ${status}.`);
  };

  const handleRequestPayout = async (
    merchantId: string,
    amountIdr: number,
    bankName: string,
    accountNumber: string
  ) => {
    const merch = merchants.find((m) => m.id === merchantId);
    if (!merch) return;
    const payout: Payout = {
      id: `PAYOUT-${Date.now().toString(36).toUpperCase()}`,
      merchantId: merch.id,
      ownerId: firebaseUser?.uid || merch.ownerId,
      merchantName: merch.name,
      amountIdr,
      bankName,
      accountNumber,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (firebaseUser) {
      await savePayoutToFirestore(
        {
          id: payout.id,
          merchantId: payout.merchantId,
          ownerId: payout.ownerId,
          merchantName: payout.merchantName,
          amountIdr: payout.amountIdr,
          bankName: payout.bankName,
          accountNumber: payout.accountNumber,
          status: payout.status,
        },
        true
      );
    }
    setPayouts((prev) => [payout, ...prev]);
    showToast('Permintaan pencairan dana berhasil dikirim.');
  };

  const handleBroadcastPromo = async (title: string, body: string) => {
    setNotifications((prev) => [
      {
        id: `notif_${Date.now()}`,
        userId: 'all',
        title,
        body,
        type: 'promo',
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    showToast('Push notifikasi disiarkan ke komunitas.');
  };

  const handleLoadDemoData = async () => {
    setMerchants(SEED_MERCHANTS);
    setProducts(SEED_PRODUCTS);
    setPosts(SEED_POSTS);
    setCoupons(SEED_COUPONS);
    setReviews(SEED_REVIEWS);
    setOrders(SEED_ORDERS);
    setPayouts(SEED_PAYOUTS);
    setNotifications(SEED_NOTIFICATIONS);
    showToast('Contoh data demo Sukabumi dimuat ke layar.');
  };

  const handleSyncSeedToCloud = async () => {
    if (!firebaseUser) {
      handleSignIn();
      return;
    }
    await syncSeedDataToFirestore(merchants, products, posts, coupons);
    showToast('Data komunitas berhasil disimpan ke Firestore.');
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FB] text-[#1A1421] pb-20 md:pb-0">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        settings={settings}
        isAdmin={isAdmin}
        isSignedIn={Boolean(firebaseUser)}
        isApprovedMember={isApprovedMember}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onRequireAuth={handleSignIn}
      />

      {toastMsg && (
        <div className="fixed top-18 right-4 z-50 bg-[#1A1421] text-white px-4 py-2.5 rounded-xl text-xs font-medium shadow-lg">
          {toastMsg}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-12">
        {/* BERANDA & BLOG KOMUNITAS D'MAMY */}
        {activeTab === 'beranda' && (
          <>
            {/* Hero Split Section Featuring D'mamy Logo */}
            <section className="bg-white border border-neutral-200 rounded-3xl overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-6">
                  <div>
                    <p className="text-xs font-medium text-[#6D438E] tracking-wide">
                      Komunitas Rajut Resmi · Blog, Galeri Karya &amp; Berbagi Pola
                    </p>
                    <h1 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#1A1421] leading-[1.12]">
                      D&apos;mamy Crochet Community
                    </h1>
                    <p className="mt-4 text-sm sm:text-base text-neutral-600 leading-relaxed max-w-xl">
                      Rumah hangat bagi para perajut untuk berbagi cerita rajut, jadwal kegiatan &amp; event kopdar, tips hakpen dan benang, pola favorit, serta etalase hasil karya anggota.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab('galeri')}
                        className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#6D438E] text-white text-sm font-medium hover:bg-[#593575] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Jelajahi Galeri Karya</span>
                      </button>

                      {settings.enableMarketplace && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('katalog')}
                          className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#6D438E] text-[#6D438E] text-sm font-medium hover:bg-[#F5EFF9] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
                        >
                          <span>Marketplace Rajut</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}

                      <PWAInstallButton />
                    </div>

                    {/* Account & Auth Row */}
                    <div className="pt-4 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                      {!authReady ? (
                        <span className="text-xs text-neutral-500">Memeriksa sesi akun...</span>
                      ) : firebaseUser ? (
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => setActiveTab('anggota')}
                            className="inline-flex items-center gap-1.5 font-medium text-[#6D438E] hover:underline cursor-pointer"
                          >
                            {isAdmin ? (
                              <Shield className="w-4 h-4" />
                            ) : (
                              <UserCheck className="w-4 h-4" />
                            )}
                            <span>{userProfile?.displayName || firebaseUser.email}</span>
                          </button>
                          <span className="text-neutral-400">·</span>
                          <button
                            type="button"
                            onClick={() => setActiveTab('anggota')}
                            className="text-neutral-600 hover:text-[#6D438E] cursor-pointer"
                          >
                            Upload Logo &amp; Profil
                          </button>
                          {isAdmin && (
                            <>
                              <span className="text-neutral-400">·</span>
                              <button
                                type="button"
                                onClick={() => setActiveTab('admin')}
                                className="font-semibold text-[#1A1421] hover:text-[#6D438E] cursor-pointer"
                              >
                                Panel Super Admin
                              </button>
                            </>
                          )}
                          <span className="text-neutral-400">·</span>
                          <button
                            type="button"
                            onClick={handleSignOut}
                            className="text-neutral-600 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Keluar</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSignIn}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F5EFF9] hover:bg-[#eadff3] text-xs font-medium text-[#1A1421] flex items-center gap-2 cursor-pointer"
                        >
                          <LogIn className="w-4 h-4 text-[#6D438E]" />
                          <span>Masuk Google (Tulis Blog, Upload Karya &amp; Logo Anggota)</span>
                        </button>
                      )}
                      {authMessage && <p className="text-xs text-red-700">{authMessage}</p>}
                    </div>
                  </div>
                </div>

                {/* Seamless Dark Canvas Showcase for D'mamy Crochet Logo */}
                <div className="lg:col-span-6 bg-[#000000] min-h-[260px] flex items-center justify-center p-6 sm:p-10">
                  <img
                    src={DMAMY_LOGO}
                    alt="Logo D'mamy Crochet Community"
                    className="w-full max-w-[420px] max-h-[340px] object-contain rounded-2xl"
                  />
                </div>
              </div>
            </section>

            {/* 4-Column Community KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <p className="text-xs text-neutral-500">Artikel Blog Komunitas</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#1A1421] tabular-nums">
                  {posts.length} Artikel
                </p>
                <p className="mt-0.5 text-xs text-neutral-600">Kegiatan, Event &amp; Pola</p>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <p className="text-xs text-neutral-500">Galeri Hasil Karya</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#6D438E] tabular-nums">
                  {gallery.length} Karya
                </p>
                <p className="mt-0.5 text-xs text-neutral-600">Rajutan anggota komunitas</p>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <p className="text-xs text-neutral-500">Topik Jurnal Rajut</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#1A1421] tabular-nums">
                  7 Rubrik
                </p>
                <p className="mt-0.5 text-xs text-neutral-600">Hakpen, Benang &amp; Tips</p>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-5">
                <p className="text-xs text-neutral-500">
                  {settings.enableMarketplace ? 'Produk Marketplace' : 'Fokus Komunitas'}
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#1A1421] tabular-nums">
                  {settings.enableMarketplace ? `${products.length} Produk` : "D'mamy Club"}
                </p>
                <p className="mt-0.5 text-xs text-neutral-600">
                  {settings.enableMarketplace
                    ? settings.enableMultiUmkmPhase2
                      ? 'Rajut & Multi-UMKM aktif'
                      : 'Khusus anggota rajut'
                    : 'Blog & Galeri Terbuka'}
                </p>
              </div>
            </section>

            {/* Optional Geo-Radius 25km Radar (Shown only when Super Admin enables it) */}
            {settings.enableGeoRadius25km && (
              <GeoRadarMap
                userLat={userLat}
                userLng={userLng}
                selectedKecamatan={selectedKecamatan}
                maxRadiusKm={maxRadiusKm}
                merchants={merchants}
                onLocationChange={(kec, lat, lng) => {
                  setSelectedKecamatan(kec);
                  setUserLat(lat);
                  setUserLng(lng);
                }}
                onRadiusChange={setMaxRadiusKm}
              />
            )}

            {/* Exclusive D'mamy Community Blog */}
            <BlogSection
              posts={posts}
              isSignedIn={Boolean(firebaseUser)}
              isApprovedMember={isApprovedMember}
              currentUserId={firebaseUser?.uid}
              isAdmin={isAdmin}
              membershipStatus={userProfile?.membershipStatus}
              onRequireAuth={handleSignIn}
              onOpenMemberRegister={() => setActiveTab('anggota')}
              onCreatePost={handleCreatePost}
              onUpdatePost={handleUpdatePost}
              onDeletePost={handleDeletePost}
            />
          </>
        )}

        {/* GALERI HASIL KARYA ANGGOTA */}
        {activeTab === 'galeri' && (
          <GallerySection
            items={gallery}
            isSignedIn={Boolean(firebaseUser)}
            isApprovedMember={isApprovedMember}
            currentUserId={firebaseUser?.uid}
            isAdmin={isAdmin}
            membershipStatus={userProfile?.membershipStatus}
            onRequireAuth={handleSignIn}
            onOpenMemberRegister={() => setActiveTab('anggota')}
            onAddGalleryItem={handleAddGalleryItem}
            onUpdateGalleryItem={handleUpdateGalleryItem}
            onDeleteGalleryItem={handleDeleteGalleryItem}
            onLikeItem={handleLikeGalleryItem}
          />
        )}

        {/* KATALOG & MARKETPLACE (Shown when enabled by Super Admin) */}
        {activeTab === 'katalog' && settings.enableMarketplace && (
          <div className="space-y-8">
            {settings.enableGeoRadius25km && (
              <GeoRadarMap
                userLat={userLat}
                userLng={userLng}
                selectedKecamatan={selectedKecamatan}
                maxRadiusKm={maxRadiusKm}
                merchants={merchants}
                onLocationChange={(kec, lat, lng) => {
                  setSelectedKecamatan(kec);
                  setUserLat(lat);
                  setUserLng(lng);
                }}
                onRadiusChange={setMaxRadiusKm}
              />
            )}
            <MarketplaceSection
              products={products}
              merchants={merchants}
              reviews={reviews}
              settings={settings}
              userLat={userLat}
              userLng={userLng}
              maxRadiusKm={maxRadiusKm}
              currency={currency}
              onCurrencyChange={setCurrency}
              onAddToCart={handleAddToCart}
              onSubmitReview={handleSubmitReview}
              isSignedIn={Boolean(firebaseUser)}
            />
          </div>
        )}

        {/* PESANAN & PELACAKAN (Shown when enabled by Super Admin) */}
        {activeTab === 'pesanan' && settings.enableOrdersTracking && (
          <OrdersTrackingView
            orders={orders}
            merchants={merchants}
            notifications={notifications}
            userPoints={userProfile?.points ?? 200}
            currency={currency}
            onConfirmDelivered={async (orderId) => {
              await handleUpdateOrderStatus(orderId, 'selesai');
            }}
            onMarkNotifRead={(id) => {
              setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, read: true } : n))
              );
            }}
          />
        )}

        {/* OBROLAN REAL-TIME ANGGOTA */}
        {activeTab === 'obrolan' && (
          <MemberChatSection
            isSignedIn={Boolean(firebaseUser)}
            currentUserId={firebaseUser?.uid}
            currentUserName={userProfile?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'Anggota'}
            members={merchants.map((m) => ({
              uid: m.ownerId,
              displayName: m.name,
              kecamatan: m.kecamatan,
            }))}
            onRequireAuth={handleSignIn}
          />
        )}

        {/* PROFIL & UPLOAD LOGO ANGGOTA */}
        {activeTab === 'anggota' && (
          <MemberProfileCard
            isSignedIn={Boolean(firebaseUser)}
            isAdmin={isAdmin}
            userProfile={userProfile}
            onRequireAuth={handleSignIn}
            onSaveProfile={handleSaveProfile}
            onOpenSuperAdmin={() => setActiveTab('admin')}
          />
        )}

        {/* SUPER ADMIN & MITRA MULTI-VENDOR */}
        {activeTab === 'admin' && (isAdmin || settings.enableMarketplace) && (
          <AdminMerchantDashboard
            isAdmin={isAdmin}
            isSignedIn={Boolean(firebaseUser)}
            settings={settings}
            onSaveSettings={handleSaveAppSettings}
            merchants={merchants}
            members={allMembers}
            products={products}
            orders={orders}
            payouts={payouts}
            coupons={coupons}
            reviews={reviews}
            currency={currency}
            onMemberApproval={handleMemberApproval}
            onVerifyMerchant={handleVerifyMerchant}
            onRegisterMerchant={handleRegisterMerchant}
            onAddProduct={handleAddProduct}
            onRestockProduct={handleRestockProduct}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onProcessPayout={handleProcessPayout}
            onRequestPayout={handleRequestPayout}
            onBroadcastPromo={handleBroadcastPromo}
            onLoadDemoData={handleLoadDemoData}
            onSyncSeedToCloud={handleSyncSeedToCloud}
            onRequireAuth={handleSignIn}
          />
        )}
      </main>

      <footer className="border-t border-neutral-200 bg-white py-8 px-4 sm:px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© 2026 D&apos;mamy Crochet · Crochet Community</p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('beranda')}
              className="hover:text-[#1A1421] cursor-pointer"
            >
              Blog Komunitas
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('galeri')}
              className="hover:text-[#1A1421] cursor-pointer"
            >
              Galeri Karya
            </button>
            {settings.enableMarketplace && (
              <button
                type="button"
                onClick={() => setActiveTab('katalog')}
                className="hover:text-[#1A1421] cursor-pointer"
              >
                Marketplace
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('anggota')}
              className="hover:text-[#1A1421] cursor-pointer"
            >
              Profil Anggota
            </button>
          </div>
        </div>
      </footer>

      {settings.enableMarketplace && (
        <CartCheckoutDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          onRemoveItem={(productId) =>
            setCart((prev) => prev.filter((i) => i.product.id !== productId))
          }
          onUpdateQty={(productId, qty) => {
            if (qty <= 0) {
              setCart((prev) => prev.filter((i) => i.product.id !== productId));
            } else {
              setCart((prev) =>
                prev.map((i) => (i.product.id === productId ? { ...i, quantity: qty } : i))
              );
            }
          }}
          merchants={merchants}
          coupons={coupons}
          currency={currency}
          userLat={userLat}
          userLng={userLng}
          selectedKecamatan={selectedKecamatan}
          userPoints={userProfile?.points ?? 200}
          userName={userProfile?.displayName || ''}
          isSignedIn={Boolean(firebaseUser)}
          enableGeoRadius25km={settings.enableGeoRadius25km}
          onRequireAuth={handleSignIn}
          onCompleteOrder={handleCompleteOrder}
        />
      )}

      {showAuthModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowAuthModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#1A1421]">
                {authMode === 'login' ? 'Masuk Anggota D\'mamy' : 'Daftar Anggota Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="text-sm text-neutral-500 hover:text-neutral-800 px-2 py-1"
              >
                Tutup
              </button>
            </div>

            <div className="flex gap-2 bg-neutral-100 p-1 rounded-xl text-xs font-medium">
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setAuthMessage(null); }}
                className={`flex-1 py-2 rounded-lg ${authMode === 'login' ? 'bg-white text-[#6D438E] shadow-sm' : 'text-neutral-600'}`}
              >
                Masuk (Email)
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setAuthMessage(null); }}
                className={`flex-1 py-2 rounded-lg ${authMode === 'register' ? 'bg-white text-[#6D438E] shadow-sm' : 'text-neutral-600'}`}
              >
                Daftar Baru
              </button>
            </div>

            {authMessage && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {authMessage}
              </div>
            )}

            <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
              {authMode === 'register' && (
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Nama Lengkap"
                  className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl focus:outline-none focus:border-[#6D438E]"
                />
              )}
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Email"
                className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl focus:outline-none focus:border-[#6D438E]"
              />
              <input
                type="password"
                required
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Password (min. 6 karakter)"
                className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl focus:outline-none focus:border-[#6D438E]"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 rounded-xl bg-[#6D438E] hover:bg-[#5b3678] text-white text-sm font-semibold disabled:opacity-60"
              >
                {authBusy ? 'Memproses...' : authMode === 'login' ? 'Masuk dengan Email' : 'Daftar Sekarang'}
              </button>
              {authMode === 'login' && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleResetPassword}
                  className="w-full py-1.5 text-xs font-medium text-[#6D438E] hover:underline"
                >
                  Lupa / Buat Password untuk Akun Google?
                </button>
              )}
            </form>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-neutral-200" />
              <span className="flex-shrink mx-3 text-xs text-neutral-400">atau</span>
              <div className="flex-grow border-t border-neutral-200" />
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-sm font-medium text-neutral-800 flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4 text-[#6D438E]" />
              <span>Masuk dengan Google (Browser / PWA)</span>
            </button>
          </div>
        </div>
      )}

      {settings.enableAiChatbot && (
        <ChatbotWidget selectedKecamatan={selectedKecamatan} maxRadiusKm={maxRadiusKm} />
      )}
      <OfflineIndicator />
    </div>
  );
}
