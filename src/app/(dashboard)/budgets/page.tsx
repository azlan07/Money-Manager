import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { BudgetForm } from "@/components/BudgetForm";
import { BudgetProgressCard } from "@/components/BudgetProgressCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { FormField } from "@/components/FormField";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { currentMonth, monthLabel, monthRange } from "@/lib/utils";
import type { BudgetDTO, CategoryDTO } from "@/lib/types";
import { connection } from "next/server";

/**
 * Route ini membaca session + `searchParams` per-request — bukan halaman
 * statis. Next 16: `instant = false` mengizinkan route yang memblokir.
 */
export const instant = false;

/**
 * Halaman anggaran (SPEC §6): budget per kategori per bulan + progres
 * vs pengeluaran aktual bulan itu.
 * Next 16: searchParams adalah Promise — wajib di-await.
 */
export default async function BudgetsPage(props: {
  searchParams?: Promise<{ month?: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null; // layout dashboard sudah redirect bila belum login

  await connection();
  const sp = (await props.searchParams) ?? {};
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : currentMonth();
  const { gte, lt } = monthRange(month);

  const [expenseCategories, budgets, txBulanIni] = await Promise.all([
    db.category.findMany({
      where: { userId, type: "EXPENSE" },
      orderBy: { name: "asc" },
    }),
    db.budget.findMany({
      where: { userId, month },
      include: { category: true },
      orderBy: { category: { name: "asc" } },
    }),
    db.transaction.findMany({
      where: { userId, type: "EXPENSE", date: { gte, lt } },
      select: { categoryId: true, amount: true },
    }),
  ]);

  const spentByCategory = new Map<string, number>();
  for (const t of txBulanIni) {
    spentByCategory.set(
      t.categoryId,
      (spentByCategory.get(t.categoryId) ?? 0) + Number(t.amount),
    );
  }

  const categoryDTOs: CategoryDTO[] = expenseCategories.map((c) => ({
    id: c.id,
    name: c.name,
    type: "EXPENSE",
    icon: c.icon,
  }));

  const budgetDTOs: BudgetDTO[] = budgets.map((b) => ({
    id: b.id,
    categoryId: b.categoryId,
    categoryName: b.category.name,
    amount: Number(b.amount),
    month: b.month,
    spent: spentByCategory.get(b.categoryId) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Anggaran</h1>
        <p className="text-sm text-zinc-500">
          Budget per kategori — {monthLabel(month)}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Atur budget</CardTitle>
          <CardDescription>
            Satu kategori satu budget per bulan — menyimpan lagi kategori yang
            sama akan meng-update budget bulan itu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BudgetForm categories={categoryDTOs} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Progres budget</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <FormField htmlFor="budget-month-filter" label="Bulan">
              <Input
                id="budget-month-filter"
                name="month"
                type="month"
                defaultValue={month}
              />
            </FormField>
            <Button type="submit" variant="secondary">
              Lihat
            </Button>
          </form>

          {budgetDTOs.length === 0 ? (
            <EmptyState
              title={`Belum ada budget untuk ${monthLabel(month)}`}
              description="Atur budget pertama lewat form di atas."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {budgetDTOs.map((b) => (
                <BudgetProgressCard key={b.id} budget={b} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
