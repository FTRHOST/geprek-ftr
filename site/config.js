// ============================================================
//  KONFIGURASI FIREBASE — Geprek FTR (versi HTML murni)
//  File ini berisi konfigurasi Firebase + fungsi Firestore/Auth
//  yang dipakai oleh index.html dan kasir.html.
// ============================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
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
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export const firebaseConfig = {
  projectId: 'gen-lang-client-0463799670',
  appId: '1:377667816570:web:ae07397c19c13e2e08bfc3',
  apiKey: 'AIzaSyDsdVEkyUQ3B9Zcvl-Kj-IIh0ovHGiGIrI',
  authDomain: 'gen-lang-client-0463799670.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-gepreklab-7349fd07-abcb-4952-b4ca-c5d370a63a86',
  storageBucket: 'gen-lang-client-0463799670.firebasestorage.app',
  messagingSenderId: '377667816570',
  measurementId: '',
  oAuthClientId: '377667816570-g7bi9fug6qhbq7s7fefs0e9mqgna49p9.apps.googleusercontent.com',
  recaptchaSiteKey: '',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
          emailVerified: provider.emailVerified,
          tenantId: provider.tenantId,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

const pesananCol = collection(db, 'pesanan');

export async function submitPesanan(
  namaPemesan,
  rawItems,
  nomorMeja = '',
  catatan = ''
) {
  const cleanName = namaPemesan.trim().slice(0, 80);
  if (cleanName.length < 1) {
    throw new Error('Nama pemesan wajib diisi.');
  }
  const cleanMeja = String(nomorMeja).trim().slice(0, 20);
  if (cleanMeja.length < 1) {
    throw new Error('Nomor meja wajib diisi.');
  }
  const cleanCatatan = String(catatan).trim().slice(0, 200);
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

function mapSnapshot(snap) {
  const list = [];
  snap.forEach((d) => {
    const data = d.data();
    list.push({
      id: d.id,
      nama_pemesan: typeof data.nama_pemesan === 'string' ? data.nama_pemesan : '-',
      nomor_meja: typeof data.nomor_meja === 'string' ? data.nomor_meja : '',
      catatan: typeof data.catatan === 'string' ? data.catatan : '',
      items: Array.isArray(data.items) ? data.items : [],
      total: typeof data.total === 'number' ? data.total : 0,
      status: data.status === 'selesai' ? 'selesai' : 'baru',
      waktu: data.waktu ?? null,
      selesaiAt: data.selesaiAt ?? null,
    });
  });
  return list;
}

export function subscribePesanan(onData, onError) {
  let baruList = [];
  let selesaiList = [];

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

  const handleErr = (error) => {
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

export async function markPesananSelesai(pesananId) {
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

export async function signInKasir() {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutKasir() {
  await signOut(auth);
}

export function watchKasirAuth(cb) {
  return onAuthStateChanged(auth, cb);
}
