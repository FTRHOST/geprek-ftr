# Geprek FTR — versi HTML murni

Folder siap deploy ada di **`site/`**. Isinya:

```
site/
├── index.html      # halaman pemesanan (desain & konten sama persis)
├── kasir.html      # halaman kasir realtime
├── style.css       # CSS index.html (disalin utuh dari <style>)
├── kasir.css       # CSS kasir.html (disalin utuh dari <style>)
├── config.js       # konfigurasi Firebase + fungsi Firestore/Auth
└── assets/images/  # gambar menu, ring, props sheet
```

Tidak ada TypeScript, JSX, bundler, atau `npm install` yang diperlukan untuk
menjalankan/men-deploy folder ini. Firebase dimuat langsung dari CDN Google
melalui `config.js`.

## Cek lokal

```bash
python3 -m http.server 8080 --directory site
```

Buka `http://localhost:8080/` dan `http://localhost:8080/kasir.html`.
(Chttpd/python tidak mendukung route `/kasir` tanpa `.html`; Cloudflare Pages/
Workers mendukungnya otomatis.)

## Deploy ke Cloudflare Pages

### Opsi A — dashboard (Git integration)

1. **Workers & Pages** → **Create** → **Pages** → **Connect to Git**, pilih repo ini.
2. Set:
   - **Build command:** dikosongkan / `true` (tidak perlu build)
   - **Build output directory:** `site`
   - **Root directory:** `/`
3. Deploy. Alamatnya `https://<nama-project>.pages.dev`
   (mis. `https://geprek-ftr.pages.dev`), **bukan** `*.workers.dev`.

### Opsi B — CLI

```bash
npx wrangler login
npm run deploy      # wrangler pages deploy site --project-name geprek-ftr
```

## Deploy sebagai Cloudflare Worker

`wrangler.jsonc` sudah mengarah ke `./site`:

```bash
npx wrangler login
npm run deploy:worker
```

URL-nya `https://geprek-ftr.fathironmy3.workers.dev/`.
**Pages dan Workers adalah dua target berbeda**: deploy ke Pages tidak mengisi
`*.workers.dev`, dan sebaliknya.

## Catatan penting

- `config.js` berisi `firebaseConfig` dan fungsi `submitPesanan`,
  `subscribePesanan`, `markPesananSelesai`, dll. Jika project Firebase berganti,
  cukup edit objek `firebaseConfig` di file itu.
- Tambahkan domain Cloudflare (`*.pages.dev` / `*.workers.dev` / custom domain)
  ke *Authorized domains* di Firebase Console → Authentication → Settings
  agar login Google berfungsi.
- Firestore rules tetap memakai `firestore.rules` di root repo.
- Cloudflare otomatis menyajikan `kasir.html` di `/kasir`. **Jangan** tambahkan
  aturan `_redirects` `/kasir → /kasir.html` (menyebabkan loop 307).
- File Vite/TSX di root repo (`index.html`, `kasir.html`, `src/`, `vite.config.ts`)
  adalah versi lama dan **tidak dipakai** oleh deployment; sengaja dibiarkan
  agar tidak mengubah apa pun di luar folder `site/`.
