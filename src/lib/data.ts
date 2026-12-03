import { centsToDecimal, parseMoneyToCents } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { monthRange } from '@/lib/utils';

/**
 * Helper baca data (query) untuk Server Components — pengganti query langsung
 * ke facade `db` bila butuh hasil bertipe penuh + agregat. Semua fungsi
 * menerima `userId` dari session dan SELALU memfilter `userId` itu
 * (SPEC §3.3). Uang dikembalikan sebagai string desimal 2 digit supaya
 * tidak ada galat float; pemakai yang butuh angka memakai `Number(...)`.
 *
 * Catatan: halaman yang sudah ada memakai facade `db` (`src/prisma/db.ts`)
 * langsung — helper di sini dipakai untuk ringkasan dashboard dan kebutuhan
 * baru, bukan untuk mengganti halaman yang sudah jalan.
 */

export type DashboardSummary = {
  /** Sum saldo semua wallet user. */
  totalBalance: string;
  /** Total pemasukan bulan berjalan. */
  monthIncome: string;
  /** Total pengeluaran bulan berjalan. */
  monthExpense: string;
  /** Pengeluaran bulan berjalan per kategori, terbesar dulu. */
  expenseByCategory: Array<{ categoryId: string; name: string; total: string }>;
  /** 10 transaksi terbaru (dengan nama wallet + kategori). */
  recentTransactions: Awaited<ReturnType<typeof getTransactions>>;
};

export async function getDashboardSummary(
  userId: string,
  month: string,
): Promise<DashboardSummary> {
  const { gte, lt } = monthRange(month);

  const [wallets, monthTx, recent] = await Promise.all([
    prisma.orm.public.Wallet.where({ userId }).all(),
    prisma.orm.public.Transaction.where({ userId })
      .where((t) => t.date.gte(gte))
      .where((t) => t.date.lt(lt))
      .include('category')
      .all(),
    prisma.orm.public.Transaction.where({ userId })
      .orderBy((t) => t.date.desc())
      .include('wallet')
      .include('category')
      .limit(10)
      .all(),
  ]);

  let totalBalance = 0n;
  for (const w of wallets) {
    totalBalance += parseMoneyToCents(w.balance) ?? 0n;
  }

  let monthIncome = 0n;
  let monthExpense = 0n;
  const byCategory = new Map<string, { name: string; total: bigint }>();
  for (const t of monthTx) {
    const cents = parseMoneyToCents(t.amount) ?? 0n;
    if (t.type === 'INCOME') {
      monthIncome += cents;
    } else if (t.type === 'EXPENSE') {
      monthExpense += cents;
      const prev = byCategory.get(t.categoryId);
      if (prev) prev.total += cents;
      else byCategory.set(t.categoryId, { name: t.category.name, total: cents });
    }
  }

  const expenseByCategory = [...byCategory.entries()]
    .map(([categoryId, v]) => ({
      categoryId,
      name: v.name,
      total: centsToDecimal(v.total),
    }))
    .sort((a, b) => {
      const ca = parseMoneyToCents(a.total) ?? 0n;
      const cb = parseMoneyToCents(b.total) ?? 0n;
      return ca > cb ? -1 : ca < cb ? 1 : 0;
    });

  return {
    totalBalance: centsToDecimal(totalBalance),
    monthIncome: centsToDecimal(monthIncome),
    monthExpense: centsToDecimal(monthExpense),
    expenseByCategory,
    recentTransactions: recent,
  };
}

export async function getWallets(userId: string) {
  return await prisma.orm.public.Wallet.where({ userId })
    .orderBy((w) => w.createdAt.asc())
    .all();
}

export async function getCategories(userId: string, type?: 'INCOME' | 'EXPENSE') {
  let q = prisma.orm.public.Category.where({ userId });
  if (type) q = q.where((c) => c.type.eq(type));
  return await q.orderBy((c) => c.name.asc()).all();
}

export async function getTransactions(
  userId: string,
  opts?: { month?: string; type?: 'INCOME' | 'EXPENSE' },
) {
  let q = prisma.orm.public.Transaction.where({ userId });
  if (opts?.month) {
    const { gte, lt } = monthRange(opts.month);
    q = q.where((t) => t.date.gte(gte)).where((t) => t.date.lt(lt));
  }
  const txType = opts?.type;
  if (txType) q = q.where((t) => t.type.eq(txType));
  return await q
    .orderBy((t) => t.date.desc())
    .include('wallet')
    .include('category')
    .all();
}

export async function getBudgets(userId: string, month: string) {
  return await prisma.orm.public.Budget.where({ userId })
    .where((b) => b.month.eq(month))
    .include('category')
    .orderBy((b) => b.category.name.asc())
    .all();
}
