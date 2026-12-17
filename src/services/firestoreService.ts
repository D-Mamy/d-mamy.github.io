import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../firebase';
import { SUKABUMI_CENTER } from '../data/sukabumi';
import type {
  AppNotification,
  AppSettings,
  BlogPost,
  Coupon,
  GalleryItem,
  MembershipStatus,
  Merchant,
  Order,
  Payout,
  Product,
  Review,
  UserProfile,
} from '../types/app';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'app_config',
  enableMarketplace: false,
  enableMultiUmkmPhase2: false,
  enableGeoRadius25km: false,
  enableOrdersTracking: false,
  enableAiChatbot: true,
  updatedAt: new Date().toISOString(),
};

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

export async function fetchAppSettings(): Promise<AppSettings> {
  const path = 'settings/app_config';
  try {
    const snap = await getDoc(doc(db, 'settings', 'app_config'));
    if (!snap.exists()) {
      return DEFAULT_APP_SETTINGS;
    }
    const x = snap.data();
    return {
      id: snap.id,
      enableMarketplace: Boolean(x.enableMarketplace),
      enableMultiUmkmPhase2: Boolean(x.enableMultiUmkmPhase2),
      enableGeoRadius25km: Boolean(x.enableGeoRadius25km),
      enableOrdersTracking: Boolean(x.enableOrdersTracking),
      enableAiChatbot: x.enableAiChatbot !== undefined ? Boolean(x.enableAiChatbot) : true,
      updatedAt: toIso(x.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveAppSettingsToFirestore(settings: Omit<AppSettings, 'updatedAt'>) {
  const path = 'settings/app_config';
  try {
    await setDoc(doc(db, 'settings', 'app_config'), {
      ...settings,
      id: 'app_config',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        logoUrl: data.logoUrl,
        bio: data.bio,
        role: user.email === ADMIN_EMAIL ? 'admin' : data.role || 'customer',
        membershipStatus:
          user.email === ADMIN_EMAIL ? 'approved' : (data.membershipStatus || 'unregistered'),
        membershipNote: data.membershipNote || '',
        kecamatan: data.kecamatan || 'Cikole',
        lat: data.lat ?? SUKABUMI_CENTER.lat,
        lng: data.lng ?? SUKABUMI_CENTER.lng,
        points: data.points ?? 150,
        preferredCurrency: data.preferredCurrency || 'IDR',
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    }

    const profile: UserProfile = {
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || "Anggota D'mamy",
      email: user.email || '',
      logoUrl: user.photoURL || '',
      bio: "Anggota Komunitas Rajut D'mamy Crochet",
      role: user.email === ADMIN_EMAIL ? 'admin' : 'customer',
      membershipStatus: user.email === ADMIN_EMAIL ? 'approved' : 'unregistered',
      membershipNote: '',
      kecamatan: 'Cikole',
      lat: SUKABUMI_CENTER.lat,
      lng: SUKABUMI_CENTER.lng,
      points: 200,
      preferredCurrency: 'IDR',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await setDoc(ref, {
      uid: profile.uid,
      displayName: profile.displayName,
      email: profile.email,
      logoUrl: profile.logoUrl || '',
      bio: profile.bio || '',
      role: 'customer',
      membershipStatus: 'unregistered',
      membershipNote: '',
      kecamatan: profile.kecamatan,
      lat: profile.lat,
      lng: profile.lng,
      points: profile.points,
      preferredCurrency: profile.preferredCurrency,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileDetails(
  uid: string,
  updates: {
    displayName: string;
    phone?: string;
    logoUrl?: string;
    bio?: string;
    kecamatan?: string;
    membershipNote?: string;
    submitRegistration?: boolean;
  }
) {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      displayName: updates.displayName,
      phone: updates.phone || '',
      logoUrl: updates.logoUrl || '',
      bio: updates.bio || '',
      kecamatan: updates.kecamatan || 'Cikole',
      updatedAt: serverTimestamp(),
    };
    if (updates.membershipNote !== undefined) {
      payload.membershipNote = updates.membershipNote;
    }
    if (updates.submitRegistration) {
      payload.membershipStatus = 'pending';
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllMembersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid || d.id,
        displayName: data.displayName || 'Anggota',
        email: data.email || '',
        phone: data.phone || '',
        logoUrl: data.logoUrl || '',
        bio: data.bio || '',
        role: data.role || 'customer',
        membershipStatus: (data.membershipStatus as MembershipStatus) || 'unregistered',
        membershipNote: data.membershipNote || '',
        kecamatan: data.kecamatan || 'Cikole',
        lat: data.lat,
        lng: data.lng,
        points: data.points ?? 0,
        preferredCurrency: data.preferredCurrency || 'IDR',
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateMemberApprovalInFirestore(
  uid: string,
  status: 'approved' | 'rejected'
) {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      membershipStatus: status,
      updatedAt: serverTimestamp(),
    });
    const notifId = `notif_mem_${Date.now()}`;
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: uid,
      title:
        status === 'approved'
          ? "Keanggotaan D'mamy Crochet Disetujui"
          : 'Pendaftaran Keanggotaan Ditolak',
      body:
        status === 'approved'
          ? 'Selamat! Akun Anda telah disetujui Super Admin. Anda kini dapat menulis artikel blog dan mengunggah foto karya di galeri.'
          : 'Mohon lengkapi kembali profil rajut Anda dan ajukan pendaftaran ulang ke Super Admin.',
      type: 'system',
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublicCatalog() {
  const [merchantsSnap, productsSnap, postsSnap, gallerySnap, reviewsSnap, couponsSnap] =
    await Promise.all([
      getDocs(query(collection(db, 'merchants'), limit(30))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'merchants')
      ),
      getDocs(query(collection(db, 'products'), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'products')
      ),
      getDocs(query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(30))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
      ),
      getDocs(query(collection(db, 'gallery'), orderBy('createdAt', 'desc'), limit(40))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, 'gallery')
      ),
      getDocs(query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(40))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
      ),
      getDocs(query(collection(db, 'coupons'), limit(20))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'coupons')
      ),
    ]);

  const merchants: Merchant[] = merchantsSnap.docs.map((d) => {
    const x = d.data();
    return {
      ...(x as Merchant),
      id: d.id,
      createdAt: toIso(x.createdAt),
      updatedAt: toIso(x.updatedAt),
    };
  });

  const products: Product[] = productsSnap.docs.map((d) => {
    const x = d.data();
    return {
      ...(x as Product),
      id: d.id,
      createdAt: toIso(x.createdAt),
      updatedAt: toIso(x.updatedAt),
    };
  });

  const posts: BlogPost[] = postsSnap.docs.map((d) => {
    const x = d.data();
    return {
      ...(x as BlogPost),
      id: d.id,
      createdAt: toIso(x.createdAt),
      updatedAt: toIso(x.updatedAt),
    };
  });

  const gallery: GalleryItem[] = gallerySnap.docs.map((d) => {
    const x = d.data();
    return {
      ...(x as GalleryItem),
      id: d.id,
      createdAt: toIso(x.createdAt),
      updatedAt: toIso(x.updatedAt),
    };
  });

  const reviews: Review[] = reviewsSnap.docs.map((d) => {
    const x = d.data();
    return {
      ...(x as Review),
      id: d.id,
      createdAt: toIso(x.createdAt),
    };
  });

  const coupons: Coupon[] = couponsSnap.docs.map((d) => {
    const x = d.data();
    return {
      ...(x as Coupon),
      id: d.id,
      createdAt: toIso(x.createdAt),
      updatedAt: toIso(x.updatedAt),
    };
  });

  return { merchants, products, posts, gallery, reviews, coupons };
}

export async function saveGalleryItemToFirestore(
  item: Omit<GalleryItem, 'createdAt' | 'updatedAt'>
) {
  const path = `gallery/${item.id}`;
  try {
    await setDoc(doc(db, 'gallery', item.id), {
      ...stripUndefined(item as unknown as Record<string, unknown>),
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function likeGalleryItemInFirestore(itemId: string) {
  const path = `gallery/${itemId}`;
  try {
    await updateDoc(doc(db, 'gallery', itemId), {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGalleryItemInFirestore(
  itemId: string,
  updates: {
    title: string;
    category: GalleryItem['category'];
    yarnInfo?: string;
    hookSize?: string;
    caption?: string;
    imageUrl: string;
  }
) {
  const path = `gallery/${itemId}`;
  try {
    await updateDoc(doc(db, 'gallery', itemId), {
      title: updates.title,
      category: updates.category,
      yarnInfo: updates.yarnInfo || '',
      hookSize: updates.hookSize || '',
      caption: updates.caption || '',
      imageUrl: updates.imageUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGalleryItemFromFirestore(itemId: string) {
  const path = `gallery/${itemId}`;
  try {
    await deleteDoc(doc(db, 'gallery', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserOrdersAndPayouts(uid: string, isAdminUser: boolean) {
  try {
    const ordersQ = isAdminUser
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))
      : query(collection(db, 'orders'), where('customerId', '==', uid), limit(40));

    const payoutsQ = isAdminUser
      ? query(collection(db, 'payouts'), orderBy('createdAt', 'desc'), limit(40))
      : query(collection(db, 'payouts'), where('ownerId', '==', uid), limit(25));

    const notifsQ = isAdminUser
      ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(30))
      : query(collection(db, 'notifications'), where('userId', '==', uid), limit(25));

    const [ordersSnap, payoutsSnap, notifsSnap] = await Promise.all([
      getDocs(ordersQ),
      getDocs(payoutsQ),
      getDocs(notifsQ),
    ]);

    const orders: Order[] = ordersSnap.docs.map((d) => {
      const x = d.data();
      return { ...(x as Order), id: d.id, createdAt: toIso(x.createdAt), updatedAt: toIso(x.updatedAt) };
    });
    const payouts: Payout[] = payoutsSnap.docs.map((d) => {
      const x = d.data();
      return { ...(x as Payout), id: d.id, createdAt: toIso(x.createdAt), updatedAt: toIso(x.updatedAt) };
    });
    const notifications: AppNotification[] = notifsSnap.docs.map((d) => {
      const x = d.data();
      return { ...(x as AppNotification), id: d.id, createdAt: toIso(x.createdAt) };
    });

    return { orders, payouts, notifications };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function createOrderInFirestore(
  order: Omit<Order, 'createdAt' | 'updatedAt'>,
  newStock: number,
  updatedUserPoints: number
) {
  const orderRef = doc(db, 'orders', order.id);
  const prodRef = doc(db, 'products', order.productId);
  const userRef = doc(db, 'users', order.customerId);
  const notifId = `notif_${Date.now()}`;
  const notifRef = doc(db, 'notifications', notifId);

  try {
    const batch = writeBatch(db);
    batch.set(orderRef, {
      ...stripUndefined(order as unknown as Record<string, unknown>),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(prodRef, {
      stock: Math.max(0, newStock),
      updatedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      points: Math.max(0, updatedUserPoints),
      updatedAt: serverTimestamp(),
    });
    batch.set(notifRef, {
      id: notifId,
      userId: order.customerId,
      title: `Pesanan ${order.id} Diterima`,
      body: `${order.productTitle} sedang diteruskan ke ${order.merchantName || 'perajin'}.`,
      type: 'order',
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function syncSeedDataToFirestore(
  merchants: Merchant[],
  products: Product[],
  posts: BlogPost[],
  coupons: Coupon[]
) {
  try {
    const batch = writeBatch(db);
    merchants.slice(0, 4).forEach((m) => {
      batch.set(doc(db, 'merchants', m.id), {
        ...m,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    products.slice(0, 6).forEach((p) => {
      batch.set(doc(db, 'products', p.id), {
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    posts.slice(0, 3).forEach((post) => {
      batch.set(doc(db, 'posts', post.id), {
        ...post,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    coupons.slice(0, 2).forEach((c) => {
      batch.set(doc(db, 'coupons', c.id), {
        ...c,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
  }
}

export async function saveProductToFirestore(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean
) {
  const path = `products/${product.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'products', product.id), {
        ...stripUndefined(product as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', product.id), {
        title: product.title,
        description: product.description || '',
        category: product.category,
        priceIdr: product.priceIdr,
        stock: product.stock,
        minStockAlert: product.minStockAlert,
        isCustomPreOrder: product.isCustomPreOrder,
        preOrderDays: product.preOrderDays || 0,
        weightGram: product.weightGram,
        imageUrl: product.imageUrl || '',
        active: product.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveMerchantToFirestore(
  merchant: Omit<Merchant, 'createdAt' | 'updatedAt'>,
  isNew: boolean
) {
  const path = `merchants/${merchant.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'merchants', merchant.id), {
        ...stripUndefined(merchant as unknown as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'merchants', merchant.id), {
        verified: merchant.verified,
        commissionRate: merchant.commissionRate,
        balanceAvailable: merchant.balanceAvailable,
        totalRevenue: merchant.totalRevenue,
        logoUrl: merchant.logoUrl || '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function savePostToFirestore(post: Omit<BlogPost, 'createdAt' | 'updatedAt'>) {
  const path = `posts/${post.id}`;
  try {
    await setDoc(doc(db, 'posts', post.id), {
      ...stripUndefined(post as unknown as Record<string, unknown>),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePostInFirestore(
  postId: string,
  updates: {
    category: BlogPost['category'];
    title: string;
    excerpt: string;
    content: string;
    coverImage?: string;
    readMinutes: number;
  }
) {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      category: updates.category,
      title: updates.title,
      excerpt: updates.excerpt,
      content: updates.content,
      coverImage: updates.coverImage || '',
      readMinutes: updates.readMinutes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePostFromFirestore(postId: string) {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReviewToFirestore(review: Omit<Review, 'createdAt'>) {
  const path = `reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'reviews', review.id), {
      ...review,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  orderStatus: Order['orderStatus'],
  paymentStatus?: Order['paymentStatus']
) {
  const path = `orders/${orderId}`;
  try {
    const payload: Record<string, unknown> = {
      orderStatus,
      updatedAt: serverTimestamp(),
    };
    if (paymentStatus) payload.paymentStatus = paymentStatus;
    await updateDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePayoutToFirestore(
  payout: Omit<Payout, 'createdAt' | 'updatedAt'>,
  isNew: boolean
) {
  const path = `payouts/${payout.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'payouts', payout.id), {
        ...payout,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'payouts', payout.id), {
        status: payout.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}
