import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

import { DeleteTransactionButton } from "@/components/DeleteTransactionButton";
import { EmptyState } from "@/components/EmptyState";
import { formatRupiah, formatTanggal } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { TransactionDTO } from "@/lib/types";

/** List transaksi (server component) — dipakai di /transactions & dashboard. */
export function TransactionList({ items }: { items: TransactionDTO[] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Belum ada transaksi"
        description="Tambah transaksi pertama lewat form di atas."
      />
    );
  }

  return (
    <ul className="divide-y divide-zinc-100">
      {items.map((tx) => (
        <li key={tx.id} className="flex items-center gap-3 py-3">
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
              tx.type === "INCOME"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-rose-100 text-rose-700",
            )}
          >
            {tx.type === "INCOME" ? (
              <ArrowUpRight className="h-4 w-4" />
            ) : (
              <ArrowDownLeft className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-zinc-900">
              {tx.categoryName}
              {tx.note ? (
                <span className="hidden font-normal text-zinc-500 sm:inline">
                  {" "}
                  · {tx.note}
                </span>
              ) : null}
            </p>
            <p className="text-xs text-zinc-500">
              {tx.walletName} · {formatTanggal(tx.date)}
            </p>
          </div>
          <span
            className={cn(
              "shrink-0 text-sm font-semibold",
              tx.type === "INCOME" ? "text-emerald-700" : "text-rose-700",
            )}
          >
            {tx.type === "INCOME" ? "+" : "-"}
            {formatRupiah(tx.amount)}
          </span>
          <DeleteTransactionButton id={tx.id} />
        </li>
      ))}
    </ul>
  );
}
