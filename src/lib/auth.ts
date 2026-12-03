import NextAuth, { type DefaultSession } from 'next-auth';
import Google from 'next-auth/providers/google';
import { redirect } from 'next/navigation';

import { PrismaAdapter } from '@/lib/prisma-adapter';
import { ensureDefaultCategories } from '@/lib/seed-categories';

/**
 * Auth.js v5 + Google + adapter Prisma 8 kustom (lihat `prisma-adapter.ts`).
 *
 * Env yang dibutuhkan (lihat `.env.example`):
 * - `AUTH_SECRET` — hasil `npx auth secret`
 * - `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` — Google Cloud Console
 * - `AUTH_URL` (produksi) atau `AUTH_TRUST_HOST=true`
 * Redirect URI Google (dev): `http://localhost:3000/api/auth/callback/google`
 *
 * Session memakai strategi database (otomatis aktif bila ada adapter):
 * session tersimpan di tabel `Session`, user baru dari Google otomatis
 * dibuat di tabel `User` + `Account` oleh adapter.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(),
  providers: [Google],
  pages: { signIn: '/login' },
  callbacks: {
    async session({ session, user }) {
      // Dengan strategi database, `user` tersedia di callback ini.
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      // Seed kategori default saat user pertama kali login (SPEC §5.4).
      // Gagal seed tidak boleh menggagalkan login.
      if (!user.id) return;
      try {
        await ensureDefaultCategories(user.id);
      } catch (error) {
        console.error('[auth] Gagal seed kategori default:', error);
      }
    },
  },
});

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
    } & DefaultSession['user'];
  }
}

/**
 * Ambil `userId` dari session server-side. Dipakai semua server action dan
 * query helper — `userId` TIDAK PERNAH diambil dari input form / URL.
 * Bila belum login, lempar redirect ke `/login` (pola Next.js: `redirect()`
 * melempar `NEXT_REDIRECT`, jadi panggil ini di luar blok try/catch yang
 * mengubah error menjadi `{ ok: false }`).
 */
export async function requireUser(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect('/login');
  return userId;
}
