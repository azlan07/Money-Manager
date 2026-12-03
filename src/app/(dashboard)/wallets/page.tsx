import { auth } from "@/lib/auth";
import { db } from "@/prisma/db";
import { EmptyState } from "@/components/EmptyState";
import { WalletCard } from "@/components/WalletCard";
import { WalletForm } from "@/components/WalletForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatRupiah } from "@/lib/utils";
import type { WalletDTO } from "@/lib/types";

/** Halaman dompet (SPEC §6): list wallet + saldo, form tambah wallet. */
export default async function WalletsPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null; // layout dashboard sudah redirect bila belum login

  const wallets = await db.wallet.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  const walletDTOs: WalletDTO[] = wallets.map((w) => ({
    id: w.id,
    name: w.name,
    type: w.type as WalletDTO["type"],
    balance: Number(w.balance),
  }));
  const totalSaldo = walletDTOs.reduce((sum, w) => sum + w.balance, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Dompet</h1>
        <p className="text-sm text-zinc-500">
          Total saldo semua dompet:{" "}
          <span className="font-semibold text-zinc-900">
            {formatRupiah(totalSaldo)}
          </span>
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tambah dompet</CardTitle>
          <CardDescription>
            Contoh: BCA (Bank), Dompet tunai (Tunai), GoPay (E-Wallet).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WalletForm />
        </CardContent>
      </Card>

      {walletDTOs.length === 0 ? (
        <EmptyState
          title="Belum ada dompet"
          description="Tambah dompet pertama lewat form di atas."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {walletDTOs.map((w) => (
            <WalletCard key={w.id} wallet={w} />
          ))}
        </div>
      )}
    </div>
  );
}
