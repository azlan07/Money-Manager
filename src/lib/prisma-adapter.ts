import type {
  Adapter,
  AdapterAccount,
  AdapterSession,
  AdapterUser,
  VerificationToken,
} from 'next-auth/adapters';

import { prisma } from '@/lib/prisma';

/**
 * Adapter Auth.js di atas runtime Prisma 8.
 *
 * Temuan kunci (SPEC §1.1 poin 3 / §8 risiko 1): `@auth/prisma-adapter`
 * TIDAK kompatibel dengan Prisma 8 — adapter resmi itu memanggil API
 * PrismaClient klasik (`prisma.user.findUnique`, `prisma.account.create`,
 * ...), sementara Prisma 8 CLI tidak menyediakan `prisma generate` sehingga
 * tidak ada PrismaClient klasik yang bisa digenerate dari contract ini.
 * Runtime Prisma 8 (`@prisma/orm-postgres`) punya API sendiri
 * (`prisma.orm.public.User.where(...).first()`), jadi adapter ditulis manual
 * mengikuti interface `Adapter` dari Auth.js. Semua method di bawah
 * mengembalikan bentuk yang diharapkan Auth.js; bila ada yang belum
 * diimplementasi, Auth.js akan menganggapnya tidak tersedia.
 */

// --- Bentuk baris skalar (tanpa relasi) yang dikembalikan query ORM ---------
// Tipe `Models.public_X` di contract.d.ts mewajibkan SEMUA relasi, padahal
// query tanpa `.include(...)` tidak memuat relasi itu — jadi mapper memakai
// bentuk struktural di bawah ini, bukan `Models.public_X`.

type UserRow = {
  id: string;
  name: string | null;
  email: string;
  emailVerified: Date | null;
  image: string | null;
};

type AccountRow = {
  userId: string;
  type: string;
  provider: string;
  providerAccountId: string;
  refresh_token: string | null;
  access_token: string | null;
  expires_at: number | null;
  token_type: string | null;
  scope: string | null;
  id_token: string | null;
  session_state: string | null;
};

type SessionRow = {
  sessionToken: string;
  userId: string;
  expires: Date;
};

type VerificationTokenRow = {
  identifier: string;
  token: string;
  expires: Date;
};

/** Ambil string dari nilai `JsonValue` (mis. `session_state` di AdapterAccount). */
function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

// --- Mapper baris DB -> tipe Auth.js ---------------------------------------

function toAdapterUser(row: UserRow): AdapterUser {
  return {
    id: row.id,
    name: row.name ?? null,
    email: row.email,
    emailVerified: row.emailVerified ?? null,
    image: row.image ?? null,
  };
}

function toAdapterAccount(row: AccountRow): AdapterAccount {
  return {
    userId: row.userId,
    type: row.type as AdapterAccount['type'],
    provider: row.provider,
    providerAccountId: row.providerAccountId,
    refresh_token: row.refresh_token ?? undefined,
    access_token: row.access_token ?? undefined,
    expires_at: row.expires_at ?? undefined,
    token_type: (row.token_type ?? undefined) as AdapterAccount['token_type'],
    scope: row.scope ?? undefined,
    id_token: row.id_token ?? undefined,
    session_state: row.session_state ?? undefined,
  };
}

function toAdapterSession(row: SessionRow): AdapterSession {
  return {
    sessionToken: row.sessionToken,
    userId: row.userId,
    expires: row.expires,
  };
}

function toVerificationToken(row: VerificationTokenRow): VerificationToken {
  return { identifier: row.identifier, token: row.token, expires: row.expires };
}

// --- Adapter ---------------------------------------------------------------

export function PrismaAdapter(): Adapter {
  return {
    async createUser(user) {
      const created = await prisma.orm.public.User.create({
        name: user.name ?? null,
        email: user.email,
        emailVerified: user.emailVerified ?? null,
        image: user.image ?? null,
      });
      return toAdapterUser(created);
    },

    async getUser(id) {
      const row = await prisma.orm.public.User.first({ id });
      return row ? toAdapterUser(row) : null;
    },

    async getUserByEmail(email) {
      const row = await prisma.orm.public.User.where((u) => u.email.eq(email)).first();
      return row ? toAdapterUser(row) : null;
    },

    async getUserByAccount({ provider, providerAccountId }) {
      const row = await prisma.orm.public.Account.where((a) => a.provider.eq(provider))
        .where((a) => a.providerAccountId.eq(providerAccountId))
        .include('user')
        .first();
      return row ? toAdapterUser(row.user) : null;
    },

    async updateUser(user) {
      const data: {
        name?: string | null;
        email?: string;
        emailVerified?: Date | null;
        image?: string | null;
      } = {};
      if (user.name !== undefined) data.name = user.name;
      if (user.email !== undefined) data.email = user.email;
      if (user.emailVerified !== undefined) data.emailVerified = user.emailVerified;
      if (user.image !== undefined) data.image = user.image;
      if (Object.keys(data).length === 0) {
        const row = await prisma.orm.public.User.first({ id: user.id });
        if (!row) throw new Error('User tidak ditemukan.');
        return toAdapterUser(row);
      }
      const updated = await prisma.orm.public.User.where({ id: user.id }).update(data);
      if (!updated) throw new Error('User tidak ditemukan.');
      return toAdapterUser(updated);
    },

    async deleteUser(userId) {
      // FK onDelete: Cascade menghapus Account/Session/Wallet/dll milik user.
      await prisma.orm.public.User.where({ id: userId }).delete();
    },

    async linkAccount(account) {
      const created = await prisma.orm.public.Account.create({
        userId: account.userId,
        type: account.type,
        provider: account.provider,
        providerAccountId: account.providerAccountId,
        refresh_token: account.refresh_token ?? null,
        access_token: account.access_token ?? null,
        expires_at: account.expires_at ?? null,
        token_type: account.token_type ?? null,
        scope: account.scope ?? null,
        id_token: account.id_token ?? null,
        session_state: asString(account.session_state),
      });
      return toAdapterAccount(created);
    },

    async unlinkAccount({ provider, providerAccountId }) {
      const deleted = await prisma.orm.public.Account.where((a) => a.provider.eq(provider))
        .where((a) => a.providerAccountId.eq(providerAccountId))
        .delete();
      return deleted ? toAdapterAccount(deleted) : undefined;
    },

    async getAccount(providerAccountId, provider) {
      const row = await prisma.orm.public.Account.where((a) => a.provider.eq(provider))
        .where((a) => a.providerAccountId.eq(providerAccountId))
        .first();
      return row ? toAdapterAccount(row) : null;
    },

    async createSession({ sessionToken, userId, expires }) {
      const created = await prisma.orm.public.Session.create({ sessionToken, userId, expires });
      return toAdapterSession(created);
    },

    async getSessionAndUser(sessionToken) {
      const row = await prisma.orm.public.Session.where((s) => s.sessionToken.eq(sessionToken))
        .include('user')
        .first();
      if (!row) return null;
      return { session: toAdapterSession(row), user: toAdapterUser(row.user) };
    },

    async updateSession(session) {
      const filtered = prisma.orm.public.Session.where({
        sessionToken: session.sessionToken,
      });
      if (session.expires === undefined) {
        const row = await filtered.first();
        return row ? toAdapterSession(row) : null;
      }
      const updated = await filtered.update({ expires: session.expires });
      return updated ? toAdapterSession(updated) : null;
    },

    async deleteSession(sessionToken) {
      const deleted = await prisma.orm.public.Session.where({ sessionToken }).delete();
      return deleted ? toAdapterSession(deleted) : undefined;
    },

    async createVerificationToken(token) {
      const created = await prisma.orm.public.VerificationToken.create({
        identifier: token.identifier,
        token: token.token,
        expires: token.expires,
      });
      return toVerificationToken(created);
    },

    async useVerificationToken({ identifier, token }) {
      // Ambil + hapus dalam satu transaksi supaya token hanya bisa dipakai sekali.
      return await prisma.transaction(async (tx) => {
        const found = await tx.orm.public.VerificationToken.where((t) =>
          t.identifier.eq(identifier),
        )
          .where((t) => t.token.eq(token))
          .first();
        if (!found) return null;
        await tx.orm.public.VerificationToken.where((t) =>
          t.identifier.eq(identifier),
        )
          .where((t) => t.token.eq(token))
          .delete();
        return toVerificationToken(found);
      });
    },
  };
}
