'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireUser } from '@/lib/auth';
import { centsToDecimal, parseMoneyToCents } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import type { ActionResult } from '@/lib/types';

const createWalletSchema = z.object({
  name: z.string().trim().min(1, 'Nama dompet wajib diisi.').max(100),
  type: z.enum(['CASH', 'BANK', 'EWALLET']),
  initialBalance: z
    .number()
    .refine((n) => Number.isFinite(n), 'Saldo awal tidak valid.')
    .refine((n) => n >= 0, 'Saldo awal tidak boleh negatif.')
    .refine((n) => Math.abs(n) < 1e15, 'Saldo awal terlalu besar.'),
});

function zodErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Input tidak valid.';
}

/**
 * Buat dompet milik user yang login (SPEC §5.2).
 * `initialBalance` diterima sebagai number dari form; dikonversi ke string
 * desimal 2 digit sebelum tulis (uang tidak pernah dihitung dengan float).
 */
export async function createWallet(input: unknown): Promise<ActionResult> {
  const userId = await requireUser();
  const parsed = createWalletSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  const { name, type, initialBalance } = parsed.data;

  const cents = parseMoneyToCents(initialBalance);
  if (cents === null) {
    return { ok: false, error: 'Saldo awal tidak valid (maksimal 2 angka desimal).' };
  }

  try {
    await prisma.orm.public.Wallet.create({
      userId,
      name,
      type,
      balance: centsToDecimal(cents),
    });
  } catch {
    return { ok: false, error: 'Gagal menyimpan dompet. Coba lagi.' };
  }

  revalidatePath('/wallets');
  revalidatePath('/dashboard');
  return { ok: true };
}

/**
 * Hapus dompet — hanya bila milik user dan TIDAK punya transaksi
 * (SPEC §5.2: tolak bila masih ada transaksi).
 */
export async function deleteWallet(walletId: string): Promise<ActionResult> {
  const userId = await requireUser();
  if (typeof walletId !== 'string' || walletId.length === 0) {
    return { ok: false, error: 'Dompet tidak ditemukan.' };
  }

  try {
    const { n } = await prisma.orm.public.Transaction.where({ userId })
      .where((t) => t.walletId.eq(walletId))
      .aggregate((a) => ({ n: a.count() }));
    if (n > 0) {
      return {
        ok: false,
        error: 'Dompet masih memiliki transaksi — hapus transaksinya dulu.',
      };
    }

    const deleted = await prisma.orm.public.Wallet.where({ userId })
      .where((w) => w.id.eq(walletId))
      .delete();
    if (!deleted) return { ok: false, error: 'Dompet tidak ditemukan.' };
  } catch {
    return { ok: false, error: 'Gagal menghapus dompet. Coba lagi.' };
  }

  revalidatePath('/wallets');
  revalidatePath('/dashboard');
  return { ok: true };
}
