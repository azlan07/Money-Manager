"use client";

import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
} from "recharts";

import { formatRupiah } from "@/lib/utils";
import type { ExpenseByCategory } from "@/lib/types";

const COLORS = [
  "#0f766e",
  "#0369a1",
  "#b45309",
  "#be123c",
  "#4d7c0f",
  "#6d28d9",
  "#0e7490",
  "#a16207",
  "#9d174d",
  "#1d4ed8",
  "#15803d",
  "#c026d3",
];

/** Tooltip chart dengan styling lewat class (token radius), bukan inline style. */
function ChartTooltip({
  active,
  payload,
}: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded-card border border-zinc-200 bg-white px-3 py-2 text-[13px] shadow-sm">
      <p className="font-medium text-zinc-900">{item.name}</p>
      <p className="text-zinc-500">{formatRupiah(Number(item.value))}</p>
    </div>
  );
}

interface Props {
  data: ExpenseByCategory[];
}

/** Donat pengeluaran per kategori (Recharts). */
export function ExpenseByCategoryChart({ data }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-1 text-center">
        <p className="text-sm font-medium text-zinc-700">
          Belum ada pengeluaran bulan ini
        </p>
        <p className="text-sm text-zinc-500">
          Tambah transaksi pengeluaran, chart akan muncul di sini.
        </p>
      </div>
    );
  }

  const total = data.reduce((sum, item) => sum + item.total, 0);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={90}
            paddingAngle={2}
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.categoryId}
                fill={COLORS[index % COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
          <Legend
            formatter={(value) => {
              const item = data.find((d) => d.name === value);
              const pct = item ? Math.round((item.total / total) * 100) : 0;
              return `${value} · ${pct}%`;
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
