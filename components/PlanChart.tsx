"use client";

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { formatINR } from "@/lib/types";

export function PlanChart({
  data,
}: {
  data: { name: string; value: number; color?: string }[];
}) {
  if (data.length === 0) return null;

  return (
    <div className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#5d6963" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: "#5d6963" }} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={(value: number) => formatINR(value)}
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #eae4da",
              fontSize: 12,
            }}
          />
          <Bar dataKey="value" radius={[8, 8, 0, 0]}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color ?? "#1b5e4a"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
