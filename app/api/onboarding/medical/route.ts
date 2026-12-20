import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const Schema = z.object({
  items: z.array(
    z.object({
      kind: z.enum(["medicine", "insurance", "checkup", "other"]),
      for_whom: z.string().min(1).max(60),
      amount: z.number().min(0).max(2_000_000),
      frequency: z.enum(["monthly", "quarterly", "yearly", "one_time"]).default("yearly"),
      renewal_date: z.string().nullable().optional(),
    })
  ),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid medical items" }, { status: 400 });

  await supabase.from("medical_items").delete().eq("user_id", user.id);
  if (parsed.data.items.length > 0) {
    const { error } = await supabase.from("medical_items").insert(
      parsed.data.items.map((item) => ({ ...item, user_id: user.id }))
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
