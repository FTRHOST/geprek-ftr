# Security Specification — Geprek FTR Kasir & Pemesanan

## 1. Data Invariants
1. **Default-Deny Baseline**: Every path under `/databases/{database}/documents` is denied by default unless explicitly matched and authorized.
2. **Order Creation Integrity (`pesanan`)**:
   - Every created order document must have an ID matching `^[a-zA-Z0-9_-]+$` (`<= 128` chars).
   - Incoming create payloads must contain **only** `['nama_pemesan', 'nomor_meja', 'catatan', 'items', 'total', 'status', 'waktu']` (no ghost/shadow fields).
   - `nama_pemesan` must be a non-empty string (`1..80` chars).
   - `nomor_meja` must be a non-empty string (`1..20` chars).
   - `catatan` must be a string (`0..200` chars).
   - `items` must be a bounded list (`1..20` entries) whose first element is a valid map (`menu` string `1..100`, `jumlah` int `1..50`, `harga` number `1000..1000000`, `subtotal` number `1000..50000000`).
   - `total` must be a positive number (`1000..50000000`).
   - `status` on create MUST equal `'baru'`.
   - `waktu` on create MUST equal `request.time` (server timestamp).
3. **Direct Counter Reading & Terminal State Transitions (`pesanan`)**:
   - Kasir display reads (`get`, `list`) orders matching valid status (`'baru'` or `'selesai'`) directly without a login screen for open-counter operation.
   - Updates are restricted to transitioning `status` from `'baru'` to `'selesai'` (`affectedKeys().hasOnly(['status', 'selesaiAt'])`), keeping `nama_pemesan`, `nomor_meja`, `catatan`, `items`, `total`, and `waktu` immutable and locking terminal `'selesai'` orders against further mutation.
   - Deleting orders from client SDKs is prohibited.
4. **Admin/Staff Isolation (`admins`)**:
   - Only the bootstrapped owner (`fathironmy4@gmail.com` with `email_verified == true`) can create/update/delete staff records in `/admins/{userId}`, preventing self-assigned privilege escalation.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Ghost/Shadow Field on Order Create**: `{ nama_pemesan: "Budi", items: [{ menu: "Ayam Geprek", jumlah: 1, harga: 24000, subtotal: 24000 }], total: 24000, status: "baru", waktu: "<server>", isAdmin: true }` -> Rejected by `hasOnly`.
2. **Pre-Completed Status Shortcut on Create**: `{ nama_pemesan: "Budi", items: [...], total: 24000, status: "selesai", waktu: "<server>" }` -> Rejected by `status == 'baru'`.
3. **Spoofed Client Timestamp on Create**: `{ nama_pemesan: "Budi", items: [...], total: 24000, status: "baru", waktu: "2020-01-01T00:00:00Z" }` -> Rejected by `waktu == request.time`.
4. **Empty Customer Name**: `{ nama_pemesan: "", items: [...], total: 24000, status: "baru", waktu: "<server>" }` -> Rejected by `nama_pemesan.size() >= 1`.
5. **Oversized Name (Denial of Wallet)**: `{ nama_pemesan: "<1MB string>", ... }` -> Rejected by `nama_pemesan.size() <= 80`.
6. **Empty Items Array**: `{ nama_pemesan: "Budi", items: [], total: 24000, status: "baru", waktu: "<server>" }` -> Rejected by `items.size() >= 1`.
7. **Unbounded Items Array (> 20)**: `{ nama_pemesan: "Budi", items: [<25 items>], ... }` -> Rejected by `items.size() <= 20`.
8. **Negative/Zero Total**: `{ nama_pemesan: "Budi", items: [...], total: -5000, status: "baru", waktu: "<server>" }` -> Rejected by `total >= 1000`.
9. **Unauthenticated List/Read of Orders**: Unauthenticated `getDocs(collection(db, "pesanan"))` -> Rejected by `isKasir()`.
10. **Non-Kasir Authenticated Read/Update**: Signed-in non-admin customer attempts `list` or `update` on `/pesanan/{id}` -> Rejected by `isKasir()`.
11. **Reverting Terminal Status (`selesai` -> `baru`)**: Kasir attempts `updateDoc` setting `status: "baru"` on a `'selesai'` order -> Rejected by terminal lock `existing().status == 'baru'`.
12. **Self-Assigned Admin Escalation**: Non-owner user attempts `setDoc(doc(db, "admins", uid), { email: "...", role: "admin", createdAt: serverTimestamp() })` -> Rejected by `isOwner()`.
