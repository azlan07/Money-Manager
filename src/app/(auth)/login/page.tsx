import Link from "next/link";
import { connection } from "next/server";
import { Wallet } from "lucide-react";

import { GoogleLoginButton } from "@/components/GoogleLoginButton";
import { FormFeedback } from "@/components/FormFeedback";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Route ini membaca `searchParams` (?error=...) per-request — bukan halaman
 * statis. Next 16: `instant = false` mengizinkan route yang memblokir.
 */
export const instant = false;

/**
 * Halaman login (SPEC §6) — Next 16: searchParams adalah Promise.
 * Error dari Auth.js (mis. ?error=OAuthCallback) ditampilkan di sini.
 */
export default async function LoginPage(props: {
  searchParams?: Promise<{ error?: string }>;
}) {
  await connection();
  const searchParams = await props.searchParams;
  const error = searchParams?.error;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
            <Wallet className="h-6 w-6" />
          </span>
          <CardTitle className="text-xl">Money Manager</CardTitle>
          <CardDescription>
            Catat pemasukan &amp; pengeluaran, pantau budget bulananmu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FormFeedback
            error={error ? `Login gagal (${error}). Coba lagi.` : null}
          />
          <GoogleLoginButton />
          <p className="text-center text-xs leading-relaxed text-zinc-500">
            Dengan login, kamu menyetujui data keuanganmu disimpan di akunmu
            sendiri. Data tidak dibagikan ke pengguna lain.
          </p>
          <p className="text-center text-xs text-zinc-400">
            Sudah punya akun? Klik tombol di atas — akun baru otomatis dibuat
            dari Google.
          </p>
        </CardContent>
        <div className="px-5 pb-5 text-center">
          <Link href="/" className="text-xs text-zinc-500 hover:underline">
            ← Kembali ke beranda
          </Link>
        </div>
      </Card>
    </main>
  );
}
