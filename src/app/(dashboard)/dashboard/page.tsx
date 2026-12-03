import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Plus, Wallet } from "lucide-react";

import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { ExpenseByCategoryChart } from "@/components/charts/ExpenseByCategoryChart";
import { TransactionList } from "@/components/TransactionList";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  currentMonth,
  formatRupiah,
  monthLabel,
  monthRange,
} from "@/lib/utils";
import type { ExpenseByCategory, TransactionDTO } from "@/lib/types";

/**
 * Dashboard (SPEC §6): total saldo semua wallet, pemasukan & pengeluaran
 * bulan ini, chart per kategori, transaksi terbaru.
 */
export default async function DashboardPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null; // layout dashboard sudah redirect bila belum login

  const month = currentMonth();
  const { gte, lt } = monthRange(month);

  const [wallets, txBulanIni, recent] = await Promise.all([
    db.wallet.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    }),
    db.transaction.findMany({
      where: { userId, date: { gte, lt } },
      include: { category: true },
    }),
    db.transaction.findMany({
      where: { userId },
      include: { wallet: true, category: true },
      orderBy: { date: "desc" },
      take: 5,
    }),
  ]);

  const totalSaldo = wallets.reduce((sum, w) => sum + Number(w.balance), 0);
  const pemasukan = txBulanIni
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const pengeluaran = txBulanIni
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const byCategory = new Map<string, ExpenseByCategory>();
  for (const t of txBulanIni) {
    if (t.type !== "EXPENSE") continue;
    const prev = byCategory.get(t.categoryId);
    if (prev) {
      prev.total += Number(t.amount);
    } else {
      byCategory.set(t.categoryId, {
        categoryId: t.categoryId,
        name: t.category.name,
        total: Number(t.amount),
      });
    }
  }
  const chartData = [...byCategory.values()].sort((a, b) => b.total - a.total);

  const recentDTO: TransactionDTO[] = recent.map((t) => ({
    id: t.id,
    walletId: t.walletId,
    walletName: t.wallet.name,
    categoryId: t.categoryId,
    categoryName: t.category.name,
    type: t.type as "INCOME" | "EXPENSE",
    amount: Number(t.amount),
    note: t.note,
    date: t.date.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Dashboard</h1>
          <p className="text-sm text-zinc-500">
            Ringkasan keuangan {monthLabel(month)}
          </p>
        </div>
        <Button asChild>
          <Link href="/transactions">
            <Plus className="h-4 w-4" /> Tambah transaksi
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="h-4 w-4" /> Total saldo
            </CardDescription>
            <CardTitle className="truncate text-xl sm:text-2xl">
              {formatRupiah(totalSaldo)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">
              {wallets.length === 0
                ? "Belum ada dompet — tambah dulu di halaman Dompet."
                : `${wallets.length} dompet`}
            </p>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <ArrowUpRight className="h-4 w-4 text-emerald-600" /> Pemasukan
              bulan ini
            </CardDescription>
            <CardTitle className="truncate text-xl text-emerald-700 sm:text-2xl">
              {formatRupiah(pemasukan)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">{monthLabel(month)}</p>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <ArrowDownLeft className="h-4 w-4 text-rose-600" /> Pengeluaran
              bulan ini
            </CardDescription>
            <CardTitle className="truncate text-xl text-rose-700 sm:text-2xl">
              {formatRupiah(pengeluaran)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-zinc-500">{monthLabel(month)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pengeluaran per kategori</CardTitle>
            <CardDescription>{monthLabel(month)}</CardDescription>
          </CardHeader>
          <CardContent>
            <ExpenseByCategoryChart data={chartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Transaksi terbaru</CardTitle>
              <CardDescription>5 transaksi terakhir</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/transactions">Lihat semua</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <TransactionList items={recentDTO} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
