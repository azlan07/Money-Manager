"use client";

import { useRef, useState } from "react";

import { createWallet } from "@/lib/actions/wallets";
import { Button } from "@/components/ui/button";
import { FormFeedback } from "@/components/FormFeedback";
import { FormField } from "@/components/FormField";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { WalletType } from "@/lib/types";

/** Form tambah dompet (SPEC §5.2). */
export function WalletForm() {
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
    const type = String(formData.get("type") ?? "") as WalletType;
    const initialBalance = Number(formData.get("initialBalance") ?? 0);

    if (!name) {
      setError("Nama dompet wajib diisi.");
      return;
    }
    if (Number.isNaN(initialBalance) || initialBalance < 0) {
      setError("Saldo awal tidak boleh negatif.");
      return;
    }

    setPending(true);
    try {
      const result = await createWallet({ name, type, initialBalance });
      if (!result.ok) {
        setError(result.error);
      } else {
        setSuccess(true);
        formRef.current?.reset();
      }
    } catch {
      setError("Gagal menyimpan dompet. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <FormField htmlFor="wallet-name" label="Nama dompet">
        <Input
          id="wallet-name"
          name="name"
          type="text"
          maxLength={100}
          required
          placeholder="cth. BCA, Dompet tunai, GoPay"
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField htmlFor="wallet-type" label="Tipe">
          <Select id="wallet-type" name="type" required defaultValue="BANK">
            <option value="BANK">Bank</option>
            <option value="CASH">Tunai</option>
            <option value="EWALLET">E-Wallet</option>
          </Select>
        </FormField>
        <FormField htmlFor="initialBalance" label="Saldo awal (Rp)">
          <Input
            id="initialBalance"
            name="initialBalance"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            defaultValue={0}
          />
        </FormField>
      </div>

      <FormFeedback
        error={error}
        success={success ? "Dompet berhasil ditambahkan." : null}
      />

      <Button
        type="submit"
        disabled={pending}
        className="w-full sm:w-auto"
      >
        {pending ? "Menyimpan..." : "Tambah dompet"}
      </Button>
    </form>
  );
}
