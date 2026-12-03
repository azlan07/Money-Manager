"use client";

import { useRef, useState } from "react";

import { createCategory } from "@/lib/actions/categories";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/FormFeedback";
import { FormField } from "@/components/FormField";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { TxType } from "@/lib/types";

/** Form tambah kategori (SPEC §5.4). */
export function CategoryForm() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const type = String(formData.get("type") ?? "") as TxType;

    if (!name) {
      setError("Nama kategori wajib diisi.");
      return;
    }

    setPending(true);
    try {
      const result = await createCategory({ name, type });
      if (!result.ok) {
        setError(result.error);
      } else {
        setSuccess(true);
        formRef.current?.reset();
      }
    } catch {
      setError("Gagal menyimpan kategori. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
        <FormField htmlFor="category-name" label="Nama kategori baru">
          <Input
            id="category-name"
            name="name"
            type="text"
            maxLength={100}
            required
            placeholder="cth. Makan, Transport, Gaji"
          />
        </FormField>
        <FormField htmlFor="category-type" label="Tipe">
          <Select id="category-type" name="type" required defaultValue="EXPENSE">
            <option value="EXPENSE">Pengeluaran</option>
            <option value="INCOME">Pemasukan</option>
          </Select>
        </FormField>
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : "Tambah kategori"}
        </Button>
      </div>

      <FormFeedback
        error={error}
        success={success ? "Kategori berhasil ditambahkan." : null}
      />
    </form>
  );
}
