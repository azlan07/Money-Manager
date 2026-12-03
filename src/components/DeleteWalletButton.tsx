"use client";

import { deleteWallet } from "@/lib/actions/wallets";
import { ConfirmDeleteButton } from "@/components/ConfirmDeleteButton";

/** Tombol hapus dompet — ditolak action bila masih ada transaksi (SPEC §5.2). */
export function DeleteWalletButton({ id }: { id: string }) {
  return (
    <ConfirmDeleteButton
      title="Hapus dompet?"
      description="Dompet ini dihapus. Dompet yang masih punya transaksi tidak bisa dihapus."
      ariaLabel="Hapus dompet"
      onConfirm={() => deleteWallet(id)}
    />
  );
}
