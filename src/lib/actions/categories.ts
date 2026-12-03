'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { ActionResult } from '@/lib/types';

const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Nama kategori wajib diisi.').max(100),
  type: z.enum(['INCOME', 'EXPENSE']),
  icon: z.string().trim().max(50).optional(),
});

function zodErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Input tidak valid.';
}

/** Buat kategori milik user yang login (SPEC §5.4). */
export async function createCategory(input: unknown): Promise<ActionResult> {
  const userId = await requireUser();
  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  const { name, type, icon } = parsed.data;

  try {
    await prisma.orm.public.Category.create({
      userId,
      name,
      type,
      icon: icon ?? null,
    });
  } catch {
    return { ok: false, error: 'Gagal menyimpan kategori. Coba lagi.' };
  }

  revalidatePath('/transactions');
  revalidatePath('/budgets');
  return { ok: true };
}
