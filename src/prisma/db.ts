import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract, Models } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

/**
 * Client ORM Prisma 8 (API baru: `prisma.orm.public.Wallet.where(...).first()`).
 * Dipakai backend (adapter Auth.js + server actions) untuk tulis + transaksi.
 *
 * `DATABASE_URL` dibaca dari env. Bila belum diisi (scaffold / build tanpa DB),
 * dipakai placeholder localhost supaya import modul tidak meledak saat
 * `next build` — query apa pun tetap gagal dengan jelas sampai
 * `DATABASE_URL` asli diisi di `.env.local`.
 */
const connectionString =
  process.env['DATABASE_URL'] ?? 'postgresql://user:password@localhost:5432/mydb';

export const prisma = postgres({
  contract,
  url: connectionString,
});

// ---------------------------------------------------------------------------
// Lapisan kompatibilitas API klasik (`db.wallet.findMany(...)` dkk.)
// ---------------------------------------------------------------------------
// Server Components (halaman dashboard/transactions/wallets/budgets) memakai
// bentuk PrismaClient klasik: `db.<model>.findMany({ where, orderBy, include,
// select, take })`. Prisma 8 CLI tidak menyediakan `prisma generate`, jadi
// tidak ada PrismaClient klasik yang bisa digenerate dari contract ini —
// `@prisma/client` 7.x yang terpasang TIDAK dipakai.
//
// Lapisan ini menerjemahkan subset read-only tersebut ke query ORM Prisma 8
// di atas. Sengaja read-only: semua tulis (insert/update/delete + transaksi
// saldo atomik) hanya lewat server actions di `src/lib/actions/*` yang
// memakai `orm` langsung dan selalu memfilter `userId` dari session.
// ---------------------------------------------------------------------------

/** Nilai skalar yang bisa difilter di `where`. */
type Scalar = string | number | boolean | Date | null;

/** Satu kondisi field: sama-dengan, atau operator perbandingan. */
type FieldFilter =
  | Scalar
  | {
      equals?: Scalar;
      in?: Scalar[];
      gt?: Scalar;
      gte?: Scalar;
      lt?: Scalar;
      lte?: Scalar;
    };

type WhereInput = Record<string, FieldFilter | undefined>;
type OrderDirection = 'asc' | 'desc';
type OrderByInput = Record<string, OrderDirection | Record<string, OrderDirection>>;

export interface FindManyArgs {
  where?: WhereInput;
  orderBy?: OrderByInput | OrderByInput[];
  include?: Record<string, boolean>;
  select?: Record<string, boolean>;
  take?: number;
  skip?: number;
}

export interface FindUniqueArgs {
  where: WhereInput;
  include?: Record<string, boolean>;
  select?: Record<string, boolean>;
}

/** Subset struktural collection ORM Prisma 8 yang dipakai translator ini. */
interface ShimField {
  eq: (value: unknown) => unknown;
  gt: (value: unknown) => unknown;
  gte: (value: unknown) => unknown;
  lt: (value: unknown) => unknown;
  lte: (value: unknown) => unknown;
  in: (values: unknown[]) => unknown;
  isNull: () => unknown;
  isNotNull: () => unknown;
}

interface ShimOrderable {
  asc: () => unknown;
  desc: () => unknown;
}

type ShimFields = Record<string, ShimField | Record<string, ShimOrderable>>;

interface ShimCollection {
  where: (predicate: (fields: ShimFields) => unknown) => ShimCollection;
  select: (...fields: string[]) => ShimCollection;
  include: (relation: string) => ShimCollection;
  orderBy: (
    order: ((fields: ShimFields) => unknown) | Array<(fields: ShimFields) => unknown>,
  ) => ShimCollection;
  limit: (n: number) => ShimCollection;
  offset: (n: number) => ShimCollection;
  all: () => Promise<unknown[]>;
}

function applyWhere(collection: ShimCollection, where: WhereInput): ShimCollection {
  let current = collection;
  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue;
    if (value === null) {
      current = current.where((f) => (f[key] as ShimField).isNull());
    } else if (typeof value === 'object' && !(value instanceof Date)) {
      const ops = value as Exclude<FieldFilter, Scalar>;
      if (ops.equals !== undefined) {
        current = current.where((f) => (f[key] as ShimField).eq(ops.equals));
      }
      if (ops.in !== undefined) {
        current = current.where((f) => (f[key] as ShimField).in(ops.in as Scalar[]));
      }
      // Tiap .where() di-AND-kan oleh ORM — tidak perlu kombinator `and`.
      if (ops.gt !== undefined) {
        current = current.where((f) => (f[key] as ShimField).gt(ops.gt));
      }
      if (ops.gte !== undefined) {
        current = current.where((f) => (f[key] as ShimField).gte(ops.gte));
      }
      if (ops.lt !== undefined) {
        current = current.where((f) => (f[key] as ShimField).lt(ops.lt));
      }
      if (ops.lte !== undefined) {
        current = current.where((f) => (f[key] as ShimField).lte(ops.lte));
      }
    } else {
      current = current.where((f) => (f[key] as ShimField).eq(value));
    }
  }
  return current;
}

function applyOrderBy(collection: ShimCollection, orderBy: OrderByInput | OrderByInput[]): ShimCollection {
  const entries = (Array.isArray(orderBy) ? orderBy : [orderBy]).flatMap((o) =>
    Object.entries(o),
  );
  if (entries.length === 0) return collection;
  return collection.orderBy(
    entries.map(([key, value]) => {
      if (typeof value === 'string') {
        const dir = value;
        return (f: ShimFields) => {
          const field = f[key] as unknown as ShimOrderable;
          return dir === 'asc' ? field.asc() : field.desc();
        };
      }
      // Order by field relasi to-one: { category: { name: "asc" } }.
      const [[relField, relDir]] = Object.entries(value);
      return (f: ShimFields) => {
        const rel = f[key] as unknown as Record<string, ShimOrderable>;
        const field = rel[relField];
        return relDir === 'asc' ? field.asc() : field.desc();
      };
    }),
  );
}

async function runFindMany<Row>(collection: ShimCollection, args?: FindManyArgs): Promise<Row[]> {
  let current = collection;
  if (args?.where) current = applyWhere(current, args.where);
  if (args?.select) {
    const fields = Object.entries(args.select)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (fields.length > 0) current = current.select(...fields);
  }
  if (args?.include) {
    for (const [relation, enabled] of Object.entries(args.include)) {
      if (enabled) current = current.include(relation);
    }
  }
  if (args?.orderBy) current = applyOrderBy(current, args.orderBy);
  if (typeof args?.take === 'number') current = current.limit(args.take);
  if (typeof args?.skip === 'number') current = current.offset(args.skip);
  return (await current.all()) as Row[];
}

function makeModel<Row>(collection: unknown) {
  const coll = collection as unknown as ShimCollection;
  return {
    findMany: (args?: FindManyArgs): Promise<Row[]> => runFindMany<Row>(coll, args),
    findFirst: async (args?: FindManyArgs): Promise<Row | null> => {
      const rows = await runFindMany<Row>(coll, { ...args, take: 1 });
      return rows[0] ?? null;
    },
    findUnique: async (args: FindUniqueArgs): Promise<Row | null> => {
      const rows = await runFindMany<Row>(coll, { ...args, take: 1 });
      return rows[0] ?? null;
    },
  };
}

/**
 * `db` — facade read-only bergaya PrismaClient klasik untuk Server Components.
 * Baris yang dikembalikan memakai tipe model dari `contract.d.ts`; kolom
 * `Decimal` dibaca sebagai string desimal (mis. `"1234.50"`) — pemakai yang
 * butuh angka memakai `Number(...)` seperti biasa.
 */
export const db = {
  user: makeModel<Models.public_User>(prisma.orm.public.User),
  account: makeModel<Models.public_Account>(prisma.orm.public.Account),
  session: makeModel<Models.public_Session>(prisma.orm.public.Session),
  verificationToken: makeModel<Models.public_VerificationToken>(prisma.orm.public.VerificationToken),
  wallet: makeModel<Models.public_Wallet>(prisma.orm.public.Wallet),
  category: makeModel<Models.public_Category>(prisma.orm.public.Category),
  transaction: makeModel<Models.public_Transaction>(prisma.orm.public.Transaction),
  budget: makeModel<Models.public_Budget>(prisma.orm.public.Budget),
};
