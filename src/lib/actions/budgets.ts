'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireUser } from '@/lib/auth';
import { centsToDecimal, parseMoneyToCents } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import type { ActionResult } from '@/lib/types';

const createBudgetSchema = z.object({
  categoryId: z.string().min(1, 'Kategori wajib dipilih.'),
  amount: z
    .number()
    .refine((n) => Number.isFinite(n), 'Jumlah tidak valid.')
    .refine((n) => n > 0, 'Jumlah harus lebih dari 0.')
    .refine((n) => Math.abs(n) < 1e15, 'Jumlah terlalu besar.'),
  // Bulan format "YYYY-MM" dari <input type="month">.
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Bulan tidak valid.'),
});

function zodErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Input tidak valid.';
}

/**
 * Buat/ubah budget per kategori per bulan (SPEC §5.4) — upsert terhadap
 * `@@unique([userId, categoryId, month])`: menyimpan lagi kategori yang sama
 * di bulan yang sama akan meng-update budget tersebut.
 * Budget hanya berlaku untuk kategori pengeluaran (EXPENSE).
 */
export async function createBudget(input: unknown): Promise<ActionResult> {
  const userId = await requireUser();
  const parsed = createBudgetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  const { categoryId, amount, month } = parsed.data;

  const cents = parseMoneyToCents(amount);
  if (cents === null) {
    return { ok: false, error: 'Jumlah tidak valid (maksimal 2 angka desimal).' };
  }
  const amountDecimal = centsToDecimal(cents);

  try {
    const category = await prisma.orm.public.Category.where({ userId })
      .where((c) => c.id.eq(categoryId))
      .first();
    if (!category) return { ok: false, error: 'Kategori tidak ditemukan.' };
    if (category.type !== 'EXPENSE') {
      return { ok: false, error: 'Budget hanya bisa dibuat untuk kategori pengeluaran.' };
    }

    await prisma.orm.public.Budget.upsert({
      create: { userId, categoryId, amount: amountDecimal, month },
      update: { amount: amountDecimal },
    });
  } catch {
    return { ok: false, error: 'Gagal menyimpan budget. Coba lagi.' };
  }

  revalidatePath('/budgets');
  revalidatePath('/dashboard');
  return { ok: true };
}
