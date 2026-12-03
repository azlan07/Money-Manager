import { Card, CardContent } from "@/components/ui/card";
import { formatRupiah } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { BudgetDTO } from "@/lib/types";

/** Kartu progres satu budget: terpakai vs batas, dengan progress bar. */
export function BudgetProgressCard({ budget }: { budget: BudgetDTO }) {
  const pct =
    budget.amount > 0
      ? Math.min(100, Math.round((budget.spent / budget.amount) * 100))
      : 0;
  const over = budget.spent > budget.amount;
  const remaining = budget.amount - budget.spent;

  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-zinc-900">
            {budget.categoryName}
          </p>
          <p className="shrink-0 text-sm text-zinc-500">
            {formatRupiah(budget.spent)} / {formatRupiah(budget.amount)}
          </p>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
          <div
            className={cn(
              "h-full rounded-full transition-all",
              over ? "bg-red-600" : pct >= 80 ? "bg-amber-500" : "bg-emerald-600",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p
          className={cn(
            "text-xs",
            over ? "font-medium text-red-700" : "text-zinc-500",
          )}
        >
          {over
            ? `Melebihi budget ${formatRupiah(Math.abs(remaining))}`
            : `Sisa ${formatRupiah(remaining)} · ${pct}% terpakai`}
        </p>
      </CardContent>
    </Card>
  );
}
