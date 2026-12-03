"use client";

import { useMemo, useRef, useState } from "react";

import { createTransaction } from "@/lib/actions/transactions";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/FormFeedback";
import { FormField } from "@/components/FormField";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn, todayInputValue } from "@/lib/utils";
import type { CategoryDTO, TxType, WalletDTO } from "@/lib/types";

interface Props {
  wallets: WalletDTO[];
  categories: CategoryDTO[];
}

/** Form tambah transaksi pemasukan/pengeluaran (SPEC §5.3). */
export function TransactionForm({ wallets, categories }: Props) {
  const [type, setType] = useState<TxType>("EXPENSE");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    const formData = new FormData(event.currentTarget);
    const amount = Number(formData.get("amount"));
    const walletId = String(formData.get("walletId") ?? "");
    const categoryId = String(formData.get("categoryId") ?? "");
    const date = String(formData.get("date") ?? "");
    const note = String(formData.get("note") ?? "").trim() || undefined;

    if (!walletId || !categoryId || !date || !amount || amount <= 0) {
      setError("Lengkapi semua field — jumlah harus lebih dari 0.");
      return;
    }

    setPending(true);
    try {
      const result = await createTransaction({
        walletId,
        categoryId,
        type,
        amount,
        note,
        date,
      });
      if (!result.ok) {
        setError(result.error);
      } else {
        setSuccess(true);
        formRef.current?.reset();
      }
    } catch {
      setError("Gagal menyimpan transaksi. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-lg bg-zinc-100 p-1">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setType("EXPENSE")}
          className={cn(
            "h-9 rounded-md",
            type === "EXPENSE"
              ? "bg-white text-rose-700 shadow-sm hover:bg-white"
              : "text-zinc-500 hover:text-zinc-700",
          )}
        >
          Pengeluaran
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setType("INCOME")}
          className={cn(
            "h-9 rounded-md",
            type === "INCOME"
              ? "bg-white text-emerald-700 shadow-sm hover:bg-white"
              : "text-zinc-500 hover:text-zinc-700",
          )}
        >
          Pemasukan
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField htmlFor="walletId" label="Dompet">
          <Select id="walletId" name="walletId" required defaultValue="">
            <option value="" disabled>
              Pilih dompet
            </option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          htmlFor="categoryId"
          label="Kategori"
          hint={
            visibleCategories.length === 0
              ? `Belum ada kategori ${
                  type === "INCOME" ? "pemasukan" : "pengeluaran"
                } — tambah dulu di bawah.`
              : undefined
          }
        >
          <Select id="categoryId" name="categoryId" required defaultValue="">
            <option value="" disabled>
              Pilih kategori
            </option>
            {visibleCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField htmlFor="amount" label="Jumlah (Rp)">
          <Input
            id="amount"
            name="amount"
            type="number"
            inputMode="decimal"
            min={1}
            step="any"
            required
            placeholder="50000"
          />
        </FormField>
        <FormField htmlFor="date" label="Tanggal">
          <Input
            id="date"
            name="date"
            type="date"
            required
            defaultValue={todayInputValue()}
          />
        </FormField>
      </div>

      <FormField htmlFor="note" label="Catatan (opsional)">
        <Input
          id="note"
          name="note"
          type="text"
          maxLength={200}
          placeholder="cth. Makan siang di warteg"
        />
      </FormField>

      <FormFeedback
        error={error}
        success={
          success ? "Transaksi tersimpan, saldo dompet ikut ter-update." : null
        }
      />

      <Button
        type="submit"
        disabled={pending || wallets.length === 0}
        className="w-full sm:w-auto"
      >
        {pending ? "Menyimpan..." : "Simpan transaksi"}
      </Button>
      {wallets.length === 0 && (
        <p className="text-center text-xs text-zinc-500">
          Buat dompet dulu di halaman Dompet sebelum tambah transaksi.
        </p>
      )}
    </form>
  );
}
