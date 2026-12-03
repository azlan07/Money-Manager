"use client";

import { useRef, useState } from "react";

import { createBudget } from "@/lib/actions/budgets";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/FormFeedback";
import { FormField } from "@/components/FormField";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { currentMonth } from "@/lib/utils";
import type { CategoryDTO } from "@/lib/types";

interface Props {
  categories: CategoryDTO[];
}

/** Form tambah/ubah budget per kategori per bulan (SPEC §5.4, upsert). */
export function BudgetForm({ categories }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    const formData = new FormData(event.currentTarget);
    const categoryId = String(formData.get("categoryId") ?? "");
    const amount = Number(formData.get("amount"));
    const month = String(formData.get("month") ?? "");

    if (!categoryId || !month || !amount || amount <= 0) {
      setError("Lengkapi semua field — jumlah harus lebih dari 0.");
      return;
    }

    setPending(true);
    try {
      const result = await createBudget({ categoryId, amount, month });
      if (!result.ok) {
        setError(result.error);
      } else {
        setSuccess(true);
        formRef.current?.reset();
      }
    } catch {
      setError("Gagal menyimpan budget. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          htmlFor="budget-category"
          label="Kategori pengeluaran"
          hint={
            categories.length === 0
              ? "Belum ada kategori pengeluaran — tambah dulu di halaman Transaksi."
              : undefined
          }
        >
          <Select
            id="budget-category"
            name="categoryId"
            required
            defaultValue=""
          >
            <option value="" disabled>
              Pilih kategori
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField htmlFor="budget-amount" label="Batas budget (Rp)">
          <Input
            id="budget-amount"
            name="amount"
            type="number"
            inputMode="decimal"
            min={1}
            step="any"
            required
            placeholder="1000000"
          />
        </FormField>
        <FormField htmlFor="budget-month" label="Bulan">
          <Input
            id="budget-month"
            name="month"
            type="month"
            required
            defaultValue={currentMonth()}
          />
        </FormField>
      </div>

      <FormFeedback
        error={error}
        success={success ? "Budget tersimpan." : null}
      />

      <Button
        type="submit"
        disabled={pending || categories.length === 0}
        className="w-full sm:w-auto"
      >
        {pending ? "Menyimpan..." : "Simpan budget"}
      </Button>
    </form>
  );
}
