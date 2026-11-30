# Geprek FTR

Aplikasi pemesanan + halaman kasir (Firebase Firestore) yang dibangun dengan Vite.
Hasil build adalah **static site** (`dist/`) sehingga bisa langsung di-host di
Cloudflare Pages maupun Cloudflare Workers (static assets).

## Build & cek lokal

```bash
npm install
npm run build       # hasilnya ada di folder dist/
npm run preview     # cek hasil build secara lokal
```

> Butuh Node.js **20.19+** (disarankan 22.x, sesuai default Cloudflare Pages).

## Deploy ke Cloudflare Pages (direkomendasikan)

### Opsi A — lewat dashboard Cloudflare (Git integration)

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pilih repo ini, lalu set:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/`
3. Tambahkan environment variable build: `NODE_VERSION = 22`.
4. Deploy. Alamat situs ada di `https://<nama-project>.pages.dev`
   (mis. `https://geprek-ftr.pages.dev`), **bukan** `*.workers.dev`.

### Opsi B — lewat CLI

```bash
npx wrangler login
npm run deploy      # build + wrangler pages deploy dist --project-name geprek-ftr
```

Jika project Pages belum ada, wrangler akan membuatnya. Untuk project dengan nama
lain, ubah `--project-name` di script `deploy` pada `package.json`.

## Deploy sebagai Cloudflare Worker (opsional)

File `wrangler.jsonc` sudah berisi konfigurasi static assets (`./dist`):

```bash
npx wrangler login
npm run deploy:worker
```

URL-nya adalah `https://geprek-ftr.fathironmy3.workers.dev/`.
Kalau halaman masih `not found` setelah deploy, berarti deploy Worker belum
berhasil/jaraknya beda akun — cek dengan `npx wrangler deployments list`.
Ingat: **Pages dan Workers adalah dua target berbeda**; deploy ke Pages tidak
akan otomatis mengisi `*.workers.dev`, dan sebaliknya.

## Hal yang perlu diperhatikan setelah deploy

- **Firebase Auth**: tambahkan domain Cloudflare (`*.pages.dev` / `*.workers.dev`
  atau custom domain) ke *Authorized domains* di Firebase Console →
  Authentication → Settings, kalau login Google dipakai.
- **Firestore rules**: pastikan aturan di `firestore.rules` sudah di-deploy dan
  mengizinkan baca/tulis koleksi `pesanan` sesuai kebutuhan.
- Aset gambar di `src/assets/images/` disalin ke `dist/src/assets/` oleh plugin
  di `vite.config.ts` karena halaman memakai URL absolut `/src/assets/...`.
  Jangan hapus plugin `copy-unbundled-src-assets` saat mengubah build.
- `/kasir` dialihkan ke `/kasir.html` lewat `public/_redirects` (berlaku di
  Pages maupun Workers static assets).
