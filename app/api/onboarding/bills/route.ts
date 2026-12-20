import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const BillInput = z.object({
  id: z.string().uuid().optional(),
  label: z.string().min(1).max(80),
  category: z.string().max(60).optional(),
  amount: z.number().min(0).max(5_000_000),
  is_estimate: z.boolean().default(false),
  frequency: z.enum(["monthly", "quarterly", "yearly", "custom"]).default("monthly"),
  due_day: z.number().int().min(1).max(31).default(1),
  due_months: z.array(z.number().int().min(1).max(12)).nullable().optional(),
  source: z.enum(["user", "detected"]).default("user"),
});

const Schema = z.object({
  bills: z.array(BillInput),
  mode: z.enum(["merge", "replace"]).default("merge"),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid bills data" }, { status: 400 });

  if (parsed.data.mode === "replace") {
    await supabase.from("recurring_bills").delete().eq("user_id", user.id);
    if (parsed.data.bills.length > 0) {
      const { error } = await supabase.from("recurring_bills").insert(
        parsed.data.bills.map(({ id: _id, ...b }) => ({ ...b, user_id: user.id }))
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, mode: "replace" });
  }

  // Non-destructive merge: never deletes bills the user added later
  const { data: existingRows } = await supabase
    .from("recurring_bills")
    .select("id, label")
    .eq("user_id", user.id);

  const byId = new Map((existingRows ?? []).map((r) => [r.id, r]));
  const byLabel = new Map((existingRows ?? []).map((r) => [r.label.trim().toLowerCase(), r]));

  for (const bill of parsed.data.bills) {
    const match =
      (bill.id && byId.get(bill.id)) ||
      byLabel.get(bill.label.trim().toLowerCase());

    const { id: _ignored, ...payload } = bill;
    if (match) {
      await supabase
        .from("recurring_bills")
        .update(payload)
        .eq("id", match.id)
        .eq("user_id", user.id);
    } else {
      await supabase.from("recurring_bills").insert({ ...payload, user_id: user.id });
    }
  }

  return NextResponse.json({ ok: true, mode: "merge" });
}
