import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const Schema = z.object({
  sources: z.array(
    z.object({
      label: z.string().min(1).max(60),
      amount: z.number().min(0).max(5_000_000),
      credit_day: z.number().int().min(1).max(31).default(1),
      is_variable: z.boolean().default(false),
    })
  ),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid income data" }, { status: 400 });

  await supabase.from("income_sources").delete().eq("user_id", user.id);
  if (parsed.data.sources.length > 0) {
    const { error } = await supabase.from("income_sources").insert(
      parsed.data.sources.map((s) => ({ ...s, user_id: user.id }))
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
