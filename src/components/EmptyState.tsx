/** Empty state standar — dipakai semua halaman yang punya state kosong. */
export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 px-4 py-10 text-center">
      <p className="text-sm font-medium text-zinc-700">{title}</p>
      {description ? (
        <p className="mt-1 text-sm text-zinc-500">{description}</p>
      ) : null}
    </div>
  );
}
