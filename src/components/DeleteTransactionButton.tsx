"use client";

import { deleteTransaction } from "@/lib/actions/transactions";
import { ConfirmDeleteButton } from "@/components/ConfirmDeleteButton";

/** Tombol hapus transaksi — saldo dompet dikembalikan oleh action (SPEC §5.3). */
export function DeleteTransactionButton({ id }: { id: string }) {
  return (
    <ConfirmDeleteButton
      title="Hapus transaksi?"
      description="Transaksi ini dihapus dan saldo dompet dikembalikan."
      ariaLabel="Hapus transaksi"
      onConfirm={() => deleteTransaction(id)}
    />
  );
}
