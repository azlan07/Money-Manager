import { Banknote, CreditCard, Wallet as WalletIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DeleteWalletButton } from "@/components/DeleteWalletButton";
import { WALLET_TYPE_LABEL, type WalletDTO } from "@/lib/types";
import { formatRupiah } from "@/lib/utils";

const TYPE_ICON = {
  CASH: Banknote,
  BANK: CreditCard,
  EWALLET: WalletIcon,
} as const;

/** Kartu satu dompet + saldo. */
export function WalletCard({ wallet }: { wallet: WalletDTO }) {
  const Icon = TYPE_ICON[wallet.type];
  return (
    <Card>
      <CardContent className="flex items-center gap-3 pt-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-700">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-zinc-900">
            {wallet.name}
          </p>
          <Badge variant="secondary" className="mt-1">
            {WALLET_TYPE_LABEL[wallet.type]}
          </Badge>
        </div>
        <p className="shrink-0 text-sm font-bold text-zinc-900">
          {formatRupiah(wallet.balance)}
        </p>
        <DeleteWalletButton id={wallet.id} />
      </CardContent>
    </Card>
  );
}
