import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Wallet } from "lucide-react";

import { auth } from "@/lib/auth";
import { DashboardNav } from "@/components/DashboardNav";
import { LogoutButton } from "@/components/LogoutButton";

/**
 * Route grup ini memblokir (baca session di layout) — bukan halaman statis.
 * Next 16: `instant = false` mengizinkan route yang memblokir navigasi.
 */
export const instant = false;

/**
 * Layout dashboard (SPEC §6): proteksi session, sidebar desktop,
 * navigasi atas di mobile, tombol logout.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Next 16 (Cache Components): layout membaca session (cookies) sehingga
  // seluruh grup (dashboard) dirender per-request — `connection()`
  // menghentikan prerender sebelum `auth()`.
  await connection();
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const user = session.user;

  return (
    <div className="flex min-h-screen bg-zinc-50">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-zinc-200 bg-white p-4 md:flex">
        <div className="flex items-center gap-2 px-2 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-brand-foreground">
            <Wallet className="h-5 w-5" />
          </span>
          <span className="text-base font-bold text-zinc-900">
            Money Manager
          </span>
        </div>
        <div className="mt-4">
          <DashboardNav orientation="vertical" />
        </div>
        <div className="mt-auto flex items-center gap-3 border-t border-zinc-100 pt-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-sm font-bold text-zinc-700">
            {(user.name ?? user.email ?? "?").charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-zinc-900">
              {user.name ?? "Pengguna"}
            </p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>
          <LogoutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white md:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-bold text-zinc-900">
              <Wallet className="h-5 w-5" />
              Money Manager
            </span>
            <LogoutButton />
          </div>
          <div className="px-4 pb-3">
            <DashboardNav orientation="horizontal" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
