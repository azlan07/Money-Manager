import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { CategoryForm } from "@/components/CategoryForm";
import { TransactionForm } from "@/components/TransactionForm";
import { TransactionList } from "@/components/TransactionList";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/FormField";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  currentMonth,
  monthLabel,
  monthRange,
} from "@/lib/utils";
import type {
  CategoryDTO,
  TransactionDTO,
  WalletDTO,
} from "@/lib/types";
import { connection } from "next/server";

/**
 * Route ini membaca session + `searchParams` per-request — bukan halaman
 * statis. Next 16: `instant = false` mengizinkan route yang memblokir.
 */
export const instant = false;

interface SearchParams {
  month?: string;
  type?: string;
}

/**
 * Halaman transaksi (SPEC §6): filter bulan/tipe (GET form), form tambah
 * transaksi, form tambah kategori, list transaksi.
 * Next 16: searchParams adalah Promise — wajib di-await.
 */
export default async function TransactionsPage(props: {
  searchParams?: Promise<SearchParams>;
}) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null; // layout dashboard sudah redirect bila belum login

  await connection();
  const sp = (await props.searchParams) ?? {};
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : currentMonth();
  const typeFilter =
    sp.type === "INCOME" || sp.type === "EXPENSE" ? sp.type : "ALL";
  const { gte, lt } = monthRange(month);

  const [wallets, categories, transactions] = await Promise.all([
    db.wallet.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    }),
    db.category.findMany({
      where: { userId },
      orderBy: { name: "asc" },
    }),
    db.transaction.findMany({
      where: {
        userId,
        date: { gte, lt },
        ...(typeFilter === "ALL" ? {} : { type: typeFilter }),
      },
      include: { wallet: true, category: true },
      orderBy: { date: "desc" },
    }),
  ]);

  const walletDTOs: WalletDTO[] = wallets.map((w) => ({
    id: w.id,
    name: w.name,
    type: w.type as WalletDTO["type"],
    balance: Number(w.balance),
  }));
  const categoryDTOs: CategoryDTO[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type as CategoryDTO["type"],
    icon: c.icon,
  }));
  const txDTOs: TransactionDTO[] = transactions.map((t) => ({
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
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Transaksi</h1>
        <p className="text-sm text-zinc-500">
          Pemasukan &amp; pengeluaran — {monthLabel(month)}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tambah transaksi</CardTitle>
          <CardDescription>
            Saldo dompet otomatis berubah sesuai arah transaksi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TransactionForm wallets={walletDTOs} categories={categoryDTOs} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daftar transaksi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            method="get"
            className="flex flex-wrap items-end gap-3"
          >
            <FormField htmlFor="filter-month" label="Bulan">
              <Input
                id="filter-month"
                name="month"
                type="month"
                defaultValue={month}
              />
            </FormField>
            <FormField htmlFor="filter-type" label="Tipe">
              <Select
                id="filter-type"
                name="type"
                defaultValue={typeFilter}
              >
                <option value="ALL">Semua</option>
                <option value="INCOME">Pemasukan</option>
                <option value="EXPENSE">Pengeluaran</option>
              </Select>
            </FormField>
            <Button type="submit" variant="secondary">
              Filter
            </Button>
          </form>

          <TransactionList items={txDTOs} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tambah kategori</CardTitle>
          <CardDescription>
            Kategori dipakai di form transaksi &amp; budget.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CategoryForm />
          {categoryDTOs.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {categoryDTOs.map((c) => (
                <Badge
                  key={c.id}
                  variant={c.type === "INCOME" ? "income" : "expense"}
                >
                  {c.name} ·{" "}
                  {c.type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
