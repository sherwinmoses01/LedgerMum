import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const Schema = z.object({
  bills: z.array(
    z.object({
      label: z.string().min(1).max(80),
      category: z.string().max(60).optional(),
      amount: z.number().min(0).max(5_000_000),
      is_estimate: z.boolean().default(false),
      frequency: z.enum(["monthly", "quarterly", "yearly", "custom"]).default("monthly"),
      due_day: z.number().int().min(1).max(31).default(1),
      due_months: z.array(z.number().int().min(1).max(12)).nullable().optional(),
      source: z.enum(["user", "detected"]).default("user"),
    })
  ),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid bills data" }, { status: 400 });

  await supabase.from("recurring_bills").delete().eq("user_id", user.id);
  if (parsed.data.bills.length > 0) {
    const { error } = await supabase.from("recurring_bills").insert(
      parsed.data.bills.map((b) => ({ ...b, user_id: user.id }))
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
