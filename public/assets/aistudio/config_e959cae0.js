// =====================================================================
//  PENGATURAN  ·  CUKUP EDIT FILE INI SAJA
//  (index.html & dapur.html tidak perlu diubah)
// =====================================================================

// ---------------------------------------------------------------------
//  1) NAMA & SLOGAN USAHAMU
// ---------------------------------------------------------------------
export const NAMA_USAHA = "Kedai Kopi Senja";
export const SLOGAN = "Pesan kopimu, langsung masuk ke kasir";

// ---------------------------------------------------------------------
//  2) CONFIG FIREBASE MILIKMU
//     Firebase Console -> Project Settings -> Your apps -> </> (Web)
//     Salin isinya ke bawah ini, ganti semua yang "ISI..."
// ---------------------------------------------------------------------
export const firebaseConfig = {
  apiKey: "AIzaSyDKKG1zwIJWFOmO7ZUHuon9H9DFUi1GA3I",
  authDomain: "kopiku-9bcca.firebaseapp.com",
  projectId: "kopiku-9bcca",
  storageBucket: "kopiku-9bcca.firebasestorage.app",
  messagingSenderId: "39335593778",
  appId: "1:39335593778:web:34a910a7e35382bc12392b",
  measurementId: "G-Z63DTZZD5R",
};

// ---------------------------------------------------------------------
//  3) DAFTAR PRODUK
//     - nama & harga: ketik bebas
//     - gambar: taruh foto di folder img/ lalu tulis "img/namafile.jpg".
//               Kalau dikosongi "", yang tampil emoji-nya.
// ---------------------------------------------------------------------
export const PRODUK = [
  { nama: "Kopi Susu", harga: 18000, gambar: "img/kopisusu.jpg", emoji: "☕" },
  { nama: "Es Kopi Aren", harga: 20000, gambar: "", emoji: "🧋" },
  { nama: "Cappuccino", harga: 22000, gambar: "", emoji: "☕" },
  { nama: "Teh Tarik", harga: 15000, gambar: "", emoji: "🍵" },
  { nama: "Croissant", harga: 18000, gambar: "", emoji: "🥐" },
  { nama: "Donat Gula", harga: 12000, gambar: "", emoji: "🍩" },
];
