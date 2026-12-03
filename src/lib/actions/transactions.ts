'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireUser } from '@/lib/auth';
import { centsToDecimal, parseMoneyToCents } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import type { ActionResult } from '@/lib/types';

const createTransactionSchema = z.object({
  walletId: z.string().min(1, 'Dompet wajib dipilih.'),
  categoryId: z.string().min(1, 'Kategori wajib dipilih.'),
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z
    .number()
    .refine((n) => Number.isFinite(n), 'Jumlah tidak valid.')
    .refine((n) => n > 0, 'Jumlah harus lebih dari 0.')
    .refine((n) => Math.abs(n) < 1e15, 'Jumlah terlalu besar.'),
  note: z.string().trim().max(200).optional(),
  // Tanggal dari <input type="date">: "YYYY-MM-DD".
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'),
});

function zodErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Input tidak valid.';
}

/** "YYYY-MM-DD" -> Date tengah malam waktu lokal (konsisten dengan filter bulan). */
function parseLocalDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.';
}

/**
 * Buat transaksi + update saldo dompet secara ATOMIK (SPEC §3.3/§5.3):
 * baris dompet dikunci (`FOR UPDATE`), kepemilikan dompet + kategori
 * diverifikasi di dalam transaksi DB yang sama, lalu insert transaksi dan
 * update saldo. `INCOME` menambah saldo, `EXPENSE` mengurangi.
 * Kategori harus bertipe sama dengan transaksi (kategori INCOME tidak bisa
 * dipakai untuk pengeluaran, begitu sebaliknya).
 */
export async function createTransaction(input: unknown): Promise<ActionResult> {
  const userId = await requireUser();
  const parsed = createTransactionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: zodErrorMessage(parsed.error) };
  const { walletId, categoryId, type, amount, note, date } = parsed.data;

  const txDate = parseLocalDate(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (txDate > today) {
    return { ok: false, error: 'Tanggal tidak boleh di masa depan.' };
  }

  const cents = parseMoneyToCents(amount);
  if (cents === null) {
    return { ok: false, error: 'Jumlah tidak valid (maksimal 2 angka desimal).' };
  }
  const amountDecimal = centsToDecimal(cents);

  try {
    await prisma.transaction(async (tx) => {
      const wallet = await tx.orm.public.Wallet.where({ userId })
        .where((w) => w.id.eq(walletId))
        .forUpdate()
        .first();
      if (!wallet) throw new Error('Dompet tidak ditemukan.');

      const category = await tx.orm.public.Category.where({ userId })
        .where((c) => c.id.eq(categoryId))
        .first();
      if (!category) throw new Error('Kategori tidak ditemukan.');
      if (category.type !== type) {
        throw new Error('Tipe kategori tidak cocok dengan tipe transaksi.');
      }

      const currentCents = parseMoneyToCents(wallet.balance);
      if (currentCents === null) throw new Error('Saldo dompet tidak valid.');
      const nextBalance = centsToDecimal(
        type === 'INCOME' ? currentCents + cents : currentCents - cents,
      );

      await tx.orm.public.Transaction.create({
        userId,
        walletId,
        categoryId,
        type,
        amount: amountDecimal,
        note: note ?? null,
        date: txDate,
      });
      await tx.orm.public.Wallet.where({ id: wallet.id }).update({
        balance: nextBalance,
      });
    });
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }

  revalidatePath('/transactions');
  revalidatePath('/dashboard');
  revalidatePath('/wallets');
  return { ok: true };
}

/**
 * Hapus transaksi — saldo dompet dikembalikan (kebalikan efek awal) dalam
 * transaksi DB yang sama (SPEC §5.3).
 */
export async function deleteTransaction(transactionId: string): Promise<ActionResult> {
  const userId = await requireUser();
  if (typeof transactionId !== 'string' || transactionId.length === 0) {
    return { ok: false, error: 'Transaksi tidak ditemukan.' };
  }

  try {
    await prisma.transaction(async (tx) => {
      const trx = await tx.orm.public.Transaction.where({ userId })
        .where((t) => t.id.eq(transactionId))
        .first();
      if (!trx) throw new Error('Transaksi tidak ditemukan.');

      const wallet = await tx.orm.public.Wallet.where({ id: trx.walletId })
        .forUpdate()
        .first();
      if (!wallet) throw new Error('Dompet tidak ditemukan.');

      const currentCents = parseMoneyToCents(wallet.balance);
      const amountCents = parseMoneyToCents(trx.amount);
      if (currentCents === null || amountCents === null) {
        throw new Error('Saldo atau jumlah transaksi tidak valid.');
      }
      // Kebalikan dari efek awal: INCOME dulu menambah -> sekarang kurangi.
      const restored = centsToDecimal(
        trx.type === 'INCOME' ? currentCents - amountCents : currentCents + amountCents,
      );

      await tx.orm.public.Transaction.where({ id: trx.id }).delete();
      await tx.orm.public.Wallet.where({ id: wallet.id }).update({
        balance: restored,
      });
    });
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }

  revalidatePath('/transactions');
  revalidatePath('/dashboard');
  revalidatePath('/wallets');
  return { ok: true };
}
