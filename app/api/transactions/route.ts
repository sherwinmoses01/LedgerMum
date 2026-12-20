import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { endOfDayISTIso, noonISTIso } from "@/lib/clock";
import { getBalanceAsOf } from "@/lib/planner";
import { categoriseByRules } from "@/lib/categoriser";

const CreateTxnSchema = z.object({
  amount: z.number().positive().max(10_000_000),
  direction: z.enum(["debit", "credit"]).default("debit"),
  category: z.string().min(1).max(60).optional(),
  merchant: z.string().max(100).optional(),
  narration: z.string().max(240).optional(),
  mode: z.string().max(40).optional(),
  source: z.enum(["manual", "voice", "photo"]).default("manual"),
});

export async function GET(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const search = searchParams.get("search")?.trim();
  const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit") ?? 100) || 100));

  const ctx = await loadPlanContext(user.id);
  let query = supabase
    .from("transactions")
    .select("*")
    .eq("user_id", user.id)
    .lte("occurred_at", endOfDayISTIso(ctx.asOf))
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (category && category !== "all") {
    query = query.eq("category", category);
  }
  if (search) {
    query = query.or(`merchant.ilike.%${search}%,narration.ilike.%${search}%,category.ilike.%${search}%`);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ transactions: data ?? [], asOf: ctx.asOf });
}

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = CreateTxnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid amount." }, { status: 400 });
  }

  const ctx = await loadPlanContext(user.id);
  const currentBalance = getBalanceAsOf(ctx.transactions, ctx.asOf, ctx.openingBalance);
  const delta = parsed.data.direction === "credit" ? parsed.data.amount : -parsed.data.amount;
  const balanceAfter = Math.round((currentBalance + delta) * 100) / 100;

  const autoCategory =
    parsed.data.category ||
    categoriseByRules(parsed.data.merchant, parsed.data.narration) ||
    "Other";

  const occurredAt = ctx.profile?.is_demo ? noonISTIso(ctx.asOf) : new Date().toISOString();

  const { data, error } = await supabase
    .from("transactions")
    .insert({
      user_id: user.id,
      occurred_at: occurredAt,
      amount: parsed.data.amount,
      direction: parsed.data.direction,
      mode: parsed.data.mode ?? "UPI",
      merchant: parsed.data.merchant || parsed.data.narration || autoCategory,
      category: autoCategory,
      narration: parsed.data.narration ?? null,
      balance_after: balanceAfter,
      source: parsed.data.source,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ transaction: data, balanceAfter }, { status: 201 });
}
