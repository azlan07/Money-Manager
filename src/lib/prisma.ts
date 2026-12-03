/**
 * Titik import kanonis client database untuk kode backend.
 *
 * - `prisma` — client ORM Prisma 8 (`prisma.orm.public.Wallet.where(...).first()`).
 *   Dipakai adapter Auth.js, server actions, dan query helper. Satu-satunya
 *   client yang bisa menulis + transaksi.
 * - `db` — facade read-only bergaya PrismaClient klasik
 *   (`db.wallet.findMany({ where, orderBy, include })`), dipakai Server
 *   Components. Lihat `src/prisma/db.ts` untuk batasan facade ini.
 *
 * Jangan import `@prisma/client` — Prisma 8 CLI tidak punya
 * `prisma generate`, jadi tidak ada PrismaClient klasik yang bisa digenerate
 * dari contract ini.
 */
export { db, prisma } from '@/prisma/db';
