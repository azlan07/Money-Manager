import { prisma } from '@/lib/prisma';

/** Kategori default (SPEC §5.4) — dibuat saat user pertama kali login. */
export const DEFAULT_CATEGORIES = [
  { name: 'Gaji', type: 'INCOME' },
  { name: 'Makan', type: 'EXPENSE' },
  { name: 'Transport', type: 'EXPENSE' },
  { name: 'Belanja', type: 'EXPENSE' },
  { name: 'Hiburan', type: 'EXPENSE' },
] as const;

/**
 * Buat kategori default untuk user bila ia belum punya kategori sama sekali.
 * Idempotent: tidak menambah apa pun bila user sudah punya kategori
 * (mis. sudah membuat sendiri sebelum seed jalan).
 */
export async function ensureDefaultCategories(userId: string): Promise<void> {
  const { n } = await prisma.orm.public.Category.where({ userId }).aggregate((a) => ({
    n: a.count(),
  }));
  if (n > 0) return;
  await prisma.transaction(async (tx) => {
    for (const c of DEFAULT_CATEGORIES) {
      await tx.orm.public.Category.create({ userId, name: c.name, type: c.type });
    }
  });
}
