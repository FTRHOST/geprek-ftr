import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
  type QuerySnapshot,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface PesananItem {
  menu: string;
  jumlah: number;
  harga: number;
  subtotal: number;
}

export interface PesananDoc {
  id: string;
  nama_pemesan: string;
  nomor_meja: string;
  catatan: string;
  items: PesananItem[];
  total: number;
  status: 'baru' | 'selesai';
  waktu?: Timestamp | null;
  selesaiAt?: Timestamp | null;
}

const pesananCol = collection(db, 'pesanan');

export async function submitPesanan(
  namaPemesan: string,
  rawItems: PesananItem[],
  nomorMeja = '',
  catatan = ''
): Promise<string> {
  const cleanName = namaPemesan.trim().slice(0, 80);
  if (cleanName.length < 1) {
    throw new Error('Nama pemesan wajib diisi.');
  }
  const cleanMeja = nomorMeja.trim().slice(0, 20);
  if (cleanMeja.length < 1) {
    throw new Error('Nomor meja wajib diisi.');
  }
  const cleanCatatan = catatan.trim().slice(0, 200);
  const items = rawItems.slice(0, 20).map((it) => {
    const jumlah = Math.max(1, Math.min(50, Math.round(it.jumlah)));
    const harga = Math.max(1000, Math.min(1000000, Math.round(it.harga)));
    return {
      menu: String(it.menu).trim().slice(0, 100),
      jumlah,
      harga,
      subtotal: harga * jumlah,
    };
  });
  if (items.length === 0) {
    throw new Error('Keranjang pesanan kosong.');
  }
  const total = items.reduce((sum, item) => sum + item.subtotal, 0);

  try {
    const docRef = await addDoc(pesananCol, {
      nama_pemesan: cleanName,
      nomor_meja: cleanMeja,
      catatan: cleanCatatan,
      items,
      total,
      status: 'baru',
      waktu: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'pesanan');
  }
}

function mapSnapshot(snap: QuerySnapshot<DocumentData>): PesananDoc[] {
  const list: PesananDoc[] = [];
  snap.forEach((d) => {
    const data = d.data();
    list.push({
      id: d.id,
      nama_pemesan: typeof data.nama_pemesan === 'string' ? data.nama_pemesan : '-',
      nomor_meja: typeof data.nomor_meja === 'string' ? data.nomor_meja : '',
      catatan: typeof data.catatan === 'string' ? data.catatan : '',
      items: Array.isArray(data.items) ? (data.items as PesananItem[]) : [],
      total: typeof data.total === 'number' ? data.total : 0,
      status: data.status === 'selesai' ? 'selesai' : 'baru',
      waktu: (data.waktu as Timestamp | null | undefined) ?? null,
      selesaiAt: (data.selesaiAt as Timestamp | null | undefined) ?? null,
    });
  });
  return list;
}

export function subscribePesanan(
  onData: (orders: PesananDoc[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  let baruList: PesananDoc[] = [];
  let selesaiList: PesananDoc[] = [];

  const emit = () => {
    const merged = [...baruList, ...selesaiList].sort((a, b) => {
      const ta =
        a.waktu && typeof a.waktu.toMillis === 'function'
          ? a.waktu.toMillis()
          : Number.MAX_SAFE_INTEGER;
      const tb =
        b.waktu && typeof b.waktu.toMillis === 'function'
          ? b.waktu.toMillis()
          : Number.MAX_SAFE_INTEGER;
      return tb - ta;
    });
    onData(merged);
  };

  const handleErr = (error: unknown) => {
    try {
      handleFirestoreError(error, OperationType.LIST, 'pesanan');
    } catch (wrapped) {
      onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const unsubBaru = onSnapshot(
    query(pesananCol, where('status', '==', 'baru')),
    (snap) => {
      baruList = mapSnapshot(snap);
      emit();
    },
    handleErr
  );

  const unsubSelesai = onSnapshot(
    query(pesananCol, where('status', '==', 'selesai')),
    (snap) => {
      selesaiList = mapSnapshot(snap);
      emit();
    },
    handleErr
  );

  return () => {
    unsubBaru();
    unsubSelesai();
  };
}

export async function markPesananSelesai(pesananId: string): Promise<void> {
  const path = `pesanan/${pesananId}`;
  try {
    await updateDoc(doc(db, 'pesanan', pesananId), {
      status: 'selesai',
      selesaiAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function signInKasir(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutKasir(): Promise<void> {
  await signOut(auth);
}

export function watchKasirAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}
