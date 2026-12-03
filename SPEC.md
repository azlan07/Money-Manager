# Money Manager — SPEC Milestone 1

> Status: **Arsitek / scaffold selesai** — 2026-12-01.
> Blueprint acuan: `workspace/your_files/money-manager-starter.md` (draft 2026-11-26).
> Dokumen ini adalah kontrak kerja untuk tahap implementasi berikutnya.
> Bahasa kerja: santai, tapi spek ini ditulis rapi supaya bisa dieksekusi tanpa tanya ulang.

## 1. Stack final (keputusan terkunci)

| Lapisan | Pilihan | Versi terpasang |
|---|---|---|
| Framework | Next.js (App Router, `--src-dir`) | 16.4.6 |
| Bahasa | TypeScript (strict) | 5.x |
| UI | React + Tailwind CSS | React 19.3.0, Tailwind 4.3.3 |
| Chart | Recharts (tahap implementasi) | — belum install |
| UI kit | shadcn/ui (tahap implementasi) | — belum install |
| Auth | Auth.js v5 (`next-auth@beta`) + Google provider | 5.0.0-beta.32 |
| Database | PostgreSQL (gratis awal: Supabase / Neon, PG ≥ 15) | — belum dibuat |
| ORM | Prisma 8 | prisma 8.0.0-rc.36, `@prisma/orm-postgres` 8.0.0-rc.25, `@prisma/client` 7.10.1 |
| Package manager | npm | 10.9.4 |
| Deploy target | Vercel + GitHub | — belum |

**BUKAN Laravel.** Stack alternatif (SvelteKit / Laravel) sudah dipertimbangkan di
blueprint dan ditolak untuk proyek ini. Kalau ada yang mengusulkan ganti stack di
tengah jalan, keputusan ini yang jadi rujukan — diskusi ulang dulu dengan Azlan.

### 1.1 Catatan penting soal versi (baca sebelum coding)

1. **Next.js 16 bukan Next.js lama.** File `AGENTS.md` di root proyek (dibuat
   otomatis oleh `next dev`) memperingatkan ada *breaking changes* — API,
   konvensi, dan struktur file bisa beda dari yang dikenal. Sebelum menulis kode
   apa pun, baca panduan di `node_modules/next/dist/docs/` (folder `01-app`,
   `02-pages`, `03-architecture`, `04-community`) dan patuhi deprecation notice
   yang ada di sana.
2. **Prisma 8 beda dari Prisma 7.** Perintah `prisma init` lama tidak berlaku:
   - `prisma init --datasource-provider ...` → ditolak (flag Prisma 7).
   - Yang jalan: `npx prisma orm init --yes --target postgres --authoring psl`.
   - Hasilnya **bukan** `prisma/schema.prisma`, melainkan:
     - `src/prisma/contract.prisma` — skema (file ini yang diedit),
     - `prisma.config.ts` — konfigurasi, baca `DATABASE_URL` dari env,
     - `src/prisma/db.ts` — client runtime (`@prisma/orm-postgres`),
     - script npm baru: `contract:emit` (`prisma contract emit`),
     - `.env.example` — placeholder saja, **tanpa secret asli**.
   - File `src/prisma/contract.prisma` saat ini masih berisi template demo
     (`User`/`Post` contoh) — **wajib diganti** dengan skema §3 sebelum migrate.
   - File `prisma-8.md` (dibuat otomatis) adalah quick-reference Prisma 8.
3. **Dua client Prisma terpasang.** `npm install` sesuai blueprint memasang
   `@prisma/client` 7.10.1, sementara `prisma orm init` memasang
   `@prisma/orm-postgres` 8.0.0-rc.25. Tahap implementasi **wajib memverifikasi**
   mana yang dipakai sebagai client utama, dan apakah Auth.js Prisma Adapter
   (`@auth/prisma-adapter`, yang umumnya mengharapkan PrismaClient klasik)
   kompatibel dengan runtime Prisma 8 — atau apakah perlu penyesuaian adapter.
   Jangan asumsi; buktikan dengan `npx prisma contract emit` + `npm run build`
   yang lolos. Ini risiko teknis terbuka Milestone 1 (lihat §8).
4. **Belum ada `.env.local`.** Sengaja tidak dibuat — file itu baru dibuat saat
   Azlan sudah punya Google OAuth Client ID/secret dan `DATABASE_URL` asli.
   Jangan pernah commit secret; jangan buat kredensial palsu.

## 2. Environment variables

```env
# .env.local — DIBUAT MANUAL oleh Azlan saat setup, JANGAN commit
AUTH_SECRET=<hasil `npx auth secret`>
AUTH_GOOGLE_ID=<Google OAuth Client ID>
AUTH_GOOGLE_SECRET=<Google OAuth Client Secret>
DATABASE_URL=postgresql://user:password@host:5432/money_manager
```

- Google Cloud Console → OAuth Client ID (Web application).
- Authorized redirect URI (dev): `http://localhost:3000/api/auth/callback/google`
- `.env.example` di repo hanya berisi placeholder `DATABASE_URL`
  (`postgresql://user:password@localhost:5432/mydb`) — bukan kredensial asli.

## 3. Skema database (Prisma)

Lokasi: `src/prisma/contract.prisma` (Prisma 8, authoring `psl`).
Perintah setelah edit: `npx prisma contract emit` lalu migrate sesuai alur Prisma 8
(lihat `prisma-8.md`).

### 3.1 Aturan penamaan — jebakan yang dihindari

- Auth.js Prisma Adapter sudah memakai model bernama **`Account`** untuk akun OAuth.
  Jadi dompet user dinamai **`Wallet`**, bukan `Account` — jangan sampai tabrakan.
- Uang selalu **`Decimal @db.Decimal(19, 2)`**, jangan `Float` (pembulatan).
- `Budget.month` format string `"2026-11"` supaya query per bulan gampang.

### 3.2 Model

```prisma
// use prisma-8

model User {
  id            String        @id @default(cuid())
  name          String?
  email         String        @unique
  emailVerified DateTime?
  image         String?
  accounts      Account[]     // Auth.js (OAuth) — jangan dihapus/diubah
  sessions      Session[]     // Auth.js — jangan dihapus/diubah
  wallets       Wallet[]
  categories    Category[]
  transactions  Transaction[]
  budgets       Budget[]
  createdAt     DateTime      @default(now())
}

// --- Model Auth.js (wajib ada untuk Prisma Adapter) ---
model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?
  user              User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
}

model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime

  @@unique([identifier, token])
}

model Wallet {
  id           String        @id @default(cuid())
  user         User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId       String
  name         String        // contoh: "BCA", "Dompet tunai", "GoPay"
  type         String        // CASH | BANK | EWALLET
  balance      Decimal       @db.Decimal(19, 2)
  transactions Transaction[]
  createdAt    DateTime      @default(now())
}

model Category {
  id           String        @id @default(cuid())
  user         User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId       String
  name         String        // contoh: "Makan", "Transport", "Gaji"
  type         String        // INCOME | EXPENSE
  icon         String?
  transactions Transaction[]
  budgets      Budget[]
}

model Transaction {
  id         String   @id @default(cuid())
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId     String
  wallet     Wallet   @relation(fields: [walletId], references: [id])
  walletId   String
  category   Category @relation(fields: [categoryId], references: [id])
  categoryId String
  type       String   // INCOME | EXPENSE | TRANSFER
  amount     Decimal  @db.Decimal(19, 2)
  note       String?
  date       DateTime
  createdAt  DateTime @default(now())

  @@index([userId, date])
}

model Budget {
  id         String   @id @default(cuid())
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId     String
  category   Category @relation(fields: [categoryId], references: [id])
  categoryId String
  amount     Decimal  @db.Decimal(19, 2)
  month      String   // format "2026-11"

  createdAt  DateTime @default(now())

  @@unique([userId, categoryId, month])
}
```

> Catatan: tipe `type` di atas ditulis sebagai `String` mengikuti blueprint agar
> migrasi awal gampang. Bila implementasi menghendaki, boleh dipromosikan ke
> Prisma `enum` (`WalletType`, `CategoryType`, `TransactionType`) — tapi itu
> perubahan skema, catat di CHANGELOG dan sesuaikan server actions.

### 3.3 Aturan keamanan (non-negotiable)

- **Semua query Transaction / Wallet / Category / Budget selalu filter
  `userId` dari session.** Data user A tidak boleh kebaca user B, dalam kondisi
  apa pun.
- `userId` tidak pernah diambil dari input form / URL param — hanya dari
  `auth()` session server-side.
- Wallet dan Category yang dipakai di transaksi harus diverifikasi milik
  `userId` yang sama sebelum insert (cek ownership di dalam transaksi DB).
- Saldo wallet hanya berubah lewat transaksi DB yang sama dengan insert
  transaksi (atomic): `INCOME` → `balance + amount`,
  `EXPENSE` → `balance - amount`. Jangan update saldo di dua query terpisah.

## 4. Auth — Auth.js v5 + Google

- `src/lib/auth.ts` (atau `src/auth.ts` mengikuti pola Auth.js v5):
  `NextAuth({ providers: [Google], adapter: PrismaAdapter(...) })`,
  export `auth`, `signIn`, `signOut`, `handlers`.
- Route handler: `src/app/api/auth/[...nextauth]/route.ts` →
  `export { GET, POST } = handlers`.
- User baru dari Google login **auto-kebikin di DB** via adapter (tidak ada
  registrasi manual).
- Halaman login: `src/app/(auth)/login/page.tsx` — tombol "Login dengan Google"
  (`signIn("google")`). Route dashboard diproteksi: tanpa session → redirect
  ke `/login`.
- Session dipakai server-side (`await auth()`), bukan dari client.

## 5. API contract & server actions

Tidak ada REST API publik di Milestone 1 kecuali route Auth.js. Semua mutasi
data lewat **Next.js Server Actions** (file `src/lib/actions/*.ts`, `"use server"`),
dan semua pembacaan data lewat Server Components yang query Prisma langsung.

### 5.1 Helper auth/session (`src/lib/auth.ts`, `src/lib/prisma.ts`)

| Fungsi | Deskripsi |
|---|---|
| `auth()` | Ambil session Auth.js (server-side). |
| `requireUser()` | Return `userId` dari session, throw/redirect ke `/login` kalau tidak ada. |
| `prisma` / `db` | Client Prisma (lihat risiko §1.1 poin 3 — tentukan export yang dipakai). |

### 5.2 Server actions — Wallet (`src/lib/actions/wallets.ts`)

| Action | Input | Efek |
|---|---|---|
| `createWallet({ name, type, initialBalance })` | `name: string`, `type: CASH \| BANK \| EWALLET`, `initialBalance: Decimal`-ish | Insert `Wallet` milik `userId` session. `revalidatePath("/wallets")` + dashboard. |
| `deleteWallet(walletId)` | `walletId` | Hapus hanya bila milik user; tolak bila masih ada transaksi (atau hapus cascade sesuai keputusan implementasi — catat pilihannya). |

### 5.3 Server actions — Transaction (`src/lib/actions/transactions.ts`)

| Action | Input | Efek |
|---|---|---|
| `createTransaction({ walletId, categoryId, type, amount, note?, date })` | `amount > 0`, `date` valid, `type: INCOME \| EXPENSE` (TRANSFER di luar M1) | Validasi ownership wallet + kategori; insert `Transaction` dan update `Wallet.balance` **dalam satu transaksi DB** (`INCOME` tambah, `EXPENSE` kurang). `revalidatePath` dashboard + `/transactions`. |
| `deleteTransaction(transactionId)` | `transactionId` | Hapus hanya bila milik user; kembalikan saldo wallet (kebalikan dari efek awal) dalam transaksi DB yang sama. |

### 5.4 Server actions — Category & Budget

| Action | Input | Efek |
|---|---|---|
| `createCategory({ name, type, icon? })` | `name`, `type: INCOME \| EXPENSE` | Insert `Category` milik user. |
| `createBudget({ categoryId, amount, month })` | `month: "YYYY-MM"` | Upsert per `@@unique([userId, categoryId, month])`. |
| Seed kategori default (opsional M1) | Saat user pertama login | Kategori umum: Gaji, Makan, Transport, Belanja, Hiburan — hanya bila belum ada. |

### 5.5 Validasi & error

- Semua action validasi input server-side (zod direkomendasikan, belum install).
- `amount` harus > 0, desimal max 2 digit; `date` tidak boleh jauh di masa depan
  tanpa alasan (toleransi: boleh tanggal hari ini / sebelumnya).
- Error dikembalikan sebagai `{ ok: false, error: string }` yang bisa ditampilkan
  di form; jangan lempar stack trace ke client.

## 6. Routes & halaman

| Route | Halaman | Isi |
|---|---|---|
| `/` | Landing / redirect | Redirect ke `/dashboard` bila login, ke `/login` bila belum. |
| `/login` | `src/app/(auth)/login/page.tsx` | Tombol Google login. |
| `/dashboard` | `src/app/(dashboard)/page.tsx` | Total saldo semua wallet, pengeluaran bulan ini, chart per kategori (Recharts), transaksi terbaru. |
| `/transactions` | `src/app/(dashboard)/transactions/page.tsx` | List transaksi (filter bulan/tipe), form tambah transaksi (pilih wallet, kategori, income/expense, jumlah, tanggal, catatan). |
| `/wallets` | `src/app/(dashboard)/wallets/page.tsx` | List wallet + saldo masing-masing, form tambah wallet. |
| `/budgets` | `src/app/(dashboard)/budgets/page.tsx` | Budget per kategori per bulan + progres vs pengeluaran aktual. |
| `/api/auth/[...nextauth]` | Route handler Auth.js | Google callback, session, sign out. |

Layout: `(dashboard)` pakai layout bersama (sidebar/header sederhana, tombol
logout). `(auth)` layout minimal tanpa sidebar.

## 7. Pembagian file Backend vs Frontend

```
money-manager/
  SPEC.md                  # dokumen ini (kontrak Milestone 1)
  prisma.config.ts         # konfigurasi Prisma 8
  prisma-8.md              # quick-ref Prisma 8 (auto-generated)
  .env.example             # placeholder env (TANPA secret)
  src/
    prisma/
      contract.prisma      # BACKEND — skema DB (§3), ganti template demo
      db.ts                # BACKEND — client Prisma 8 (auto-generated, sesuaikan)
    app/
      (auth)/login/page.tsx
      (dashboard)/
        layout.tsx
        page.tsx                 # dashboard
        transactions/page.tsx
        wallets/page.tsx
        budgets/page.tsx
      api/auth/[...nextauth]/route.ts   # BACKEND — handler Auth.js
      layout.tsx
      page.tsx
      globals.css
    lib/
      auth.ts              # BACKEND — config Auth.js + Prisma adapter
      prisma.ts            # BACKEND — export client (atau pakai src/prisma/db.ts)
      actions/
        wallets.ts         # BACKEND — server actions wallet
        transactions.ts    # BACKEND — server actions transaksi
        categories.ts      # BACKEND — server actions kategori
        budgets.ts         # BACKEND — server actions budget
      utils.ts             # format Rupiah, format tanggal, hitung bulan "YYYY-MM"
    components/
      ui/                  # FRONTEND — shadcn/ui (tahap implementasi)
      charts/              # FRONTEND — Recharts (expense per kategori)
      WalletCard.tsx
      TransactionForm.tsx
      TransactionList.tsx
      DashboardSummary.tsx
```

- **Backend** = semua yang menyentuh DB/auth: `src/prisma/*`, `src/lib/*`,
  `src/app/api/*`, server actions. Tidak ada `fetch` ke API sendiri dari
  server actions.
- **Frontend** = Server Components + Client Components di `src/app/(dashboard)`,
  `src/app/(auth)`, `src/components`. Client component hanya untuk interaktivitas
  (form, chart); data fetching tetap server-side.
- Jangan taruh secret di `src/` atau file mana pun yang di-commit.

## 8. Acceptance criteria Milestone 1

- [ ] **Google Login jalan (kode):** `npm run dev`, buka `/login`, klik Google →
  callback berhasil, user baru tercatat di tabel `User` + `Account`, session
  aktif, `/dashboard` bisa dibuka; logout jalan. (Butuh kredensial Google asli
  dari Azlan — tanpa itu kriteria ini diuji dengan kredensial dev miliknya.)
- [ ] **Tambah wallet + saldo:** dari `/wallets` bisa tambah wallet
  (BCA/BANK, Dompet tunai/CASH, GoPay/EWALLET) dengan saldo awal; saldo tampil
  benar di list wallet dan total dashboard.
- [ ] **Tambah transaksi income/expense + kategori:** dari `/transactions` bisa
  tambah pemasukan (kategori INCOME) dan pengeluaran (kategori EXPENSE);
  saldo wallet berubah sesuai arah transaksi; transaksi tampil di list.
- [ ] **Dashboard:** total saldo (sum semua wallet), pengeluaran bulan ini
  (sum `Transaction` EXPENSE bulan berjalan), chart per kategori (Recharts),
  transaksi terbaru.
- [ ] **Build lolos:** `npm run build` sukses, `npm run lint` tanpa error.
- [ ] **Keamanan:** query apa pun tanpa `userId` session tidak bisa membaca
  data user lain (cek manual: user B tidak melihat wallet/transaksi user A).
- [ ] **Deploy (opsional M1, dari blueprint):** repo GitHub + deploy Vercel
  dengan env vars terisi di dashboard Vercel (bukan di repo).

### Risiko / hal yang masih terbuka

1. Kompatibilitas Auth.js Prisma Adapter dengan Prisma 8 runtime (§1.1 poin 3).
2. Kredensial Google + `DATABASE_URL` asli belum ada — Azlan yang sediakan.
3. Recharts + shadcn/ui belum di-install (tahap implementasi).
4. `TRANSFER` antar wallet belum masuk M1 (tipe ada di skema, aksi belum).

## 9. Perintah yang sudah / akan dijalankan

```bash
# SUDAH — scaffold (2026-12-01)
npx create-next-app@latest money-manager --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes
npm install next-auth@beta @prisma/client
npm install -D prisma
npx prisma orm init --yes --target postgres --authoring psl

# BERIKUTNYA — tahap implementasi (setelah Azlan isi .env.local)
# 1. Ganti src/prisma/contract.prisma dengan skema §3
# 2. npx prisma contract emit
# 3. Tulis src/lib/auth.ts + route handler [...nextauth]
# 4. Tulis server actions + halaman §6
# 5. npm install recharts && shadcn/ui
# 6. npm run build && npm run lint
```

## 10. Riwayat

- 2026-11-25: perbandingan stack (Next.js vs Svelte vs Laravel).
- 2026-11-26: blueprint starter (`money-manager-starter.md`) — Next.js 16 +
  TS + PostgreSQL + Prisma + Auth.js Google.
- 2026-12-01: scaffold + install base deps + SPEC ini (Tech Lead / Arsitek).
