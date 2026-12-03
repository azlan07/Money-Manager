/**
 * DTO serializable (angka polos, bukan Prisma Decimal) yang dipakai
 * komponen client. Server Components memetakan hasil query Prisma ke tipe ini.
 */

export type WalletType = "CASH" | "BANK" | "EWALLET";
export type TxType = "INCOME" | "EXPENSE";

export const WALLET_TYPE_LABEL: Record<WalletType, string> = {
  CASH: "Tunai",
  BANK: "Bank",
  EWALLET: "E-Wallet",
};

export interface WalletDTO {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
}

export interface CategoryDTO {
  id: string;
  name: string;
  type: TxType;
  icon?: string | null;
}

export interface TransactionDTO {
  id: string;
  walletId: string;
  walletName: string;
  categoryId: string;
  categoryName: string;
  type: TxType;
  amount: number;
  note: string | null;
  /** ISO string tanggal transaksi. */
  date: string;
}

export interface ExpenseByCategory {
  categoryId: string;
  name: string;
  total: number;
}

export interface BudgetDTO {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  /** Format "YYYY-MM". */
  month: string;
  /** Total pengeluaran aktual kategori itu di bulan tersebut. */
  spent: number;
}

/**
 * Bentuk hasil server action sesuai SPEC §5.5:
 * `{ ok: false, error: string }` untuk error yang bisa ditampilkan di form.
 */
export type ActionResult = { ok: true } | { ok: false; error: string };
