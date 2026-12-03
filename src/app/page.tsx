import { redirect } from "next/navigation";
import { connection } from "next/server";

import { auth } from "@/lib/auth";

/**
 * Route ini memblokir (baca session lalu redirect) — bukan halaman statis.
 * Next 16: `instant = false` mengizinkan route yang memblokir navigasi.
 */
export const instant = false;

/** `/` — redirect ke /dashboard bila login, ke /login bila belum. */
export default async function HomePage() {
  // Next 16 (Cache Components): halaman ini membaca session (cookies) dan
  // harus dirender per-request — `connection()` menghentikan prerender.
  await connection();
  const session = await auth();
  redirect(session?.user ? "/dashboard" : "/login");
}
