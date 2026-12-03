# Money Manager

Aplikasi pencatat keuangan pribadi: dompet, transaksi pemasukan/pengeluaran,
kategori, dan budget bulanan — dengan login Google. Dibangun sebagai proyek
web full-stack (Next.js + PostgreSQL + Prisma + Auth.js).

> **Status Milestone 1:** fitur inti selesai dan `npm run build` lolos.
> Login Google **belum dites end-to-end dengan akun asli** — butuh kredensial
> Google OAuth dan `DATABASE_URL` asli dari pemilik proyek (lihat
> [Setup](#setup-lokal) dan [Catatan penting](#catatan-penting)).
> Spesifikasi lengkap ada di [`SPEC.md`](SPEC.md).

## Fitur (Milestone 1)

- **Login Google** — Auth.js v5, user baru otomatis tercatat di database.
  Route `/dashboard` terproteksi: tanpa session dialihkan ke `/login`.
- **Wallet (dompet)** — tambah dompet `CASH` / `BANK` / `EWALLET`
  (contoh: Dompet tunai, BCA, GoPay) dengan saldo awal; hapus dompet
  yang belum punya transaksi.
- **Transaksi** — tambah pemasukan (`INCOME`) dan pengeluaran (`EXPENSE`)
  dengan wallet, kategori, jumlah, tanggal, dan catatan. Saldo wallet
  berubah atomik bersamaan dengan insert transaksi (dalam satu transaksi DB).
  Hapus transaksi mengembalikan saldo wallet.
- **Kategori** — kategori pemasukan/pengeluaran per user; kategori default
  (Gaji, Makan, Transport, Belanja, Hiburan) dibuat otomatis saat user
  pertama login.
- **Budget bulanan** — budget per kategori per bulan (`YYYY-MM`) dengan
  progres vs pengeluaran aktual bulan itu.
- **Dashboard** — total saldo semua wallet, pengeluaran bulan ini,
  chart pengeluaran per kategori (Recharts), dan transaksi terbaru.
- **Keamanan** — semua query Transaction / Wallet / Category / Budget selalu
  difilter `userId` dari session server-side; `userId` tidak pernah diambil
  dari input form atau URL.

Di luar Milestone 1: transfer antar wallet (`TRANSFER`) ada di skema tapi
aksinya belum diimplementasikan.

## Stack

| Lapisan    | Pilihan                                                        |
| ---------- | ------------------------------------------------------------ |
| Framework  | Next.js 16 (App Router, `--src-dir`), React 19, TypeScript 5 |
| UI         | Tailwind CSS 4, shadcn/ui (Radix), lucide-react, Recharts 3  |
| Auth       | Auth.js v5 (`next-auth@beta`) + Google provider              |
| Database   | PostgreSQL ≥ 15 (gratis awal: Supabase / Neon)               |
| ORM        | Prisma 8 (`prisma contract emit`, lihat catatan di bawah)    |
| Validasi   | Zod                                                          |
| Deploy     | Vercel + GitHub                                              |

## Setup lokal

### 1. Prasyarat

- Node.js 20+ dan npm 10+
- Akun Google (untuk OAuth Client) dan database PostgreSQL
  (gratis: [Supabase](https://supabase.com) atau [Neon](https://neon.tech))

### 2. Install dependency

```bash
npm install
```

### 3. Buat database PostgreSQL

**Supabase** (gratis):

1. Buat project baru di [supabase.com](https://supabase.com).
2. Di *Project Settings → Database*, salin **Connection string** (mode
   **Session**, bukan Transaction — Prisma butuh koneksi langsung).
3. Ganti `[YOUR-PASSWORD]` dengan password database project tersebut.

**Neon** (gratis):

1. Buat project baru di [neon.tech](https://neon.tech).
2. Di dashboard project, salin connection string dari bagian *Connection
   Details*.

Format `DATABASE_URL` yang dipakai aplikasi:

```text
postgresql://user:password@host:5432/nama_database
```

### 4. Buat Google OAuth Client

1. Buka [Google Cloud Console](https://console.cloud.google.com)
   → buat / pilih project → **APIs & Services → Credentials**.
2. **Create Credentials → OAuth client ID** → tipe aplikasi **Web application**.
3. Isi **Authorized redirect URI** (untuk dev lokal):

   ```text
   http://localhost:3000/api/auth/callback/google
   ```

4. Salin **Client ID** dan **Client Secret** yang dihasilkan.
5. (Produksi) tambahkan redirect URI domain produksi, misal
   `https://money-manager.vercel.app/api/auth/callback/google`.

### 5. Isi environment variables

```bash
cp .env.example .env.local
```

Lalu isi `.env.local` (file ini **tidak boleh di-commit** — sudah ditutupi
`.gitignore`):

```env
AUTH_SECRET="<hasil npx auth secret>"
AUTH_GOOGLE_ID="<Google OAuth Client ID>"
AUTH_GOOGLE_SECRET="<Google OAuth Client Secret>"
AUTH_URL="http://localhost:3000"
DATABASE_URL="postgresql://user:password@host:5432/money_manager"
```

Buat `AUTH_SECRET` dengan:

```bash
npx auth secret
```

Perintah ini menulis secret acak ke `.env.local` secara otomatis.

> Jangan pernah isi kredensial asli di `.env.example` — file itu hanya
> berisi placeholder dan ikut ter-commit ke repo.

### 6. Generate client Prisma 8 dan siapkan skema

Proyek ini memakai **Prisma 8** — alurnya beda dari Prisma 7.
Skema ada di `src/prisma/contract.prisma` (bukan `prisma/schema.prisma`).
Setelah mengubah skema, jalankan:

```bash
npm run contract:emit   # = npx prisma contract emit
```

Lalu migrate / sinkronkan database sesuai alur Prisma 8
(lihat `prisma-8.md` di root proyek). Jangan pakai `prisma init` lama —
flag `--datasource-provider` ditolak di Prisma 8.

### 7. Jalankan dev server

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) → klik
**Login dengan Google** → setelah callback berhasil, dashboard terbuka.

## Perintah yang tersedia

| Perintah               | Fungsi                                               |
| ---------------------- | ---------------------------------------------------- |
| `npm run dev`          | Dev server di `http://localhost:3000`                |
| `npm run build`        | Build produksi (wajib lolos sebelum deploy)          |
| `npm start`            | Jalankan hasil build                                 |
| `npm run lint`         | ESLint                                               |
| `npm run contract:emit`| Generate client dari `src/prisma/contract.prisma`    |
| `npx tsc --noEmit`     | Type-check tanpa emit (bukan script npm, pakai npx)  |

## Deploy ke Vercel

1. Push repo ke GitHub.
2. Di [Vercel](https://vercel.com) → **Add New → Project** → import repo.
3. Isi **Environment Variables** di dashboard Vercel (jangan di repo):

   | Variable           | Nilai                                                        |
   | ------------------ | ---------------------------------------------------------- |
   | `AUTH_SECRET`      | Hasil `npx auth secret` (boleh beda dari lokal)            |
   | `AUTH_GOOGLE_ID`   | Google OAuth Client ID (boleh sama dengan lokal)           |
   | `AUTH_GOOGLE_SECRET` | Google OAuth Client Secret                               |
   | `AUTH_URL`         | URL produksi, misal `https://money-manager.vercel.app`      |
   | `DATABASE_URL`     | Connection string PostgreSQL produksi (Supabase / Neon)    |

4. Tambahkan redirect URI produksi di Google Cloud Console
   (langkah 4 di atas).
5. Deploy. Di Vercel `AUTH_TRUST_HOST` otomatis `true`, jadi tidak perlu
   diisi manual.

## Struktur proyek

```text
money-manager/
  SPEC.md                  # kontrak Milestone 1 (spek lengkap)
  prisma-8.md              # quick-reference Prisma 8
  prisma.config.ts         # konfigurasi Prisma 8 (baca DATABASE_URL)
  .env.example             # placeholder env (TANPA secret asli)
  src/
    prisma/
      contract.prisma      # skema DB (Prisma 8, authoring psl)
      db.ts                # client Prisma 8
    app/
      (auth)/login/        # halaman login (tombol Google)
      (dashboard)/         # dashboard, transactions, wallets, budgets
      api/auth/[...nextauth]/  # route handler Auth.js
    lib/
      auth.ts              # konfigurasi Auth.js + Prisma adapter
      prisma.ts            # export client Prisma
      actions/             # server actions: wallets, transactions,
                           # categories, budgets
      utils.ts             # format Rupiah, tanggal, bulan "YYYY-MM"
    components/
      ui/                  # shadcn/ui
      charts/              # chart Recharts (pengeluaran per kategori)
```

## Catatan penting

- **Prisma 8 ≠ Prisma 7.** Perintah dan struktur file berbeda
  (`src/prisma/contract.prisma`, `prisma.config.ts`, `npm run contract:emit`).
  Detailnya ada di `SPEC.md` §1.1 dan `prisma-8.md`.
- **Dua client Prisma terpasang** (`@prisma/client` 7 dan
  `@prisma/orm-postgres` 8). Client yang dipakai sebagai sumber utama adalah
  yang diekspor dari `src/lib/prisma.ts` / `src/prisma/db.ts`.
- **Model dompet bernama `Wallet`, bukan `Account`** — nama `Account` sudah
  dipakai Auth.js Prisma Adapter untuk akun OAuth.
- **Uang memakai `Decimal(19, 2)`**, bukan `Float`, supaya tidak ada
  kesalahan pembulatan.
- **Login Google belum dites end-to-end dengan akun asli.** Untuk mengujinya
  dibutuhkan Google OAuth Client ID/Secret asli dan `DATABASE_URL` asli
  (keduanya disediakan pemilik proyek, bukan dibuat oleh repo ini).
