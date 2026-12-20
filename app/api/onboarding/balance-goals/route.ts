import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const Schema = z.object({
  opening_balance: z.number().min(-5_000_000).max(50_000_000).optional(),
  goals: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        target_amount: z.number().positive().max(50_000_000),
        saved_amount: z.number().min(0).max(50_000_000).default(0),
        target_date: z.string().nullable().optional(),
      })
    )
    .default([]),
  completeOnboarding: z.boolean().default(true),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid balance or goals" }, { status: 400 });

  if (parsed.data.opening_balance !== undefined) {
    const { data: existingAcc } = await supabase
      .from("accounts")
      .select("id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (existingAcc) {
      await supabase
        .from("accounts")
        .update({ opening_balance: parsed.data.opening_balance })
        .eq("id", existingAcc.id);
    } else {
      await supabase.from("accounts").insert({
        user_id: user.id,
        label: "Primary Bank Account",
        opening_balance: parsed.data.opening_balance,
      });
    }
  }

  if (parsed.data.goals.length > 0) {
    const { data: existingGoals } = await supabase
      .from("goals")
      .select("id, label")
      .eq("user_id", user.id);
    const byLabel = new Map((existingGoals ?? []).map((g) => [g.label.trim().toLowerCase(), g.id]));
    for (const g of parsed.data.goals) {
      const existingId = byLabel.get(g.label.trim().toLowerCase());
      if (existingId) {
        await supabase.from("goals").update(g).eq("id", existingId).eq("user_id", user.id);
      } else {
        await supabase.from("goals").insert({ ...g, user_id: user.id });
      }
    }
  }

  if (parsed.data.completeOnboarding) {
    await supabase.from("profiles").update({ onboarded: true }).eq("id", user.id);
  }

  return NextResponse.json({ ok: true });
}
