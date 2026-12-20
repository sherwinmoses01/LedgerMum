import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const BillSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().min(1).max(80),
  category: z.string().max(60).optional(),
  amount: z.number().min(0).max(5_000_000),
  is_estimate: z.boolean().optional(),
  frequency: z.enum(["monthly", "quarterly", "yearly", "custom"]).default("monthly"),
  due_day: z.number().int().min(1).max(31).default(1),
  due_months: z.array(z.number().int().min(1).max(12)).nullable().optional(),
});

export async function GET() {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [billsRes, medicalRes, allowanceRes, childrenRes, extraRes, incomeRes] = await Promise.all([
    supabase.from("recurring_bills").select("*").eq("user_id", user.id).order("due_day"),
    supabase.from("medical_items").select("*").eq("user_id", user.id),
    supabase.from("allowances").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("children").select("*").eq("user_id", user.id),
    supabase.from("extra_classes").select("*").eq("user_id", user.id),
    supabase.from("income_sources").select("*").eq("user_id", user.id),
  ]);

  return NextResponse.json({
    bills: billsRes.data ?? [],
    medical: medicalRes.data ?? [],
    allowance: allowanceRes.data ?? null,
    children: childrenRes.data ?? [],
    extraClasses: extraRes.data ?? [],
    income: incomeRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = BillSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid bill" }, { status: 400 });

  const { id: _ignored, ...rest } = parsed.data;
  const { data, error } = await supabase
    .from("recurring_bills")
    .insert({ ...rest, user_id: user.id, source: "user" })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ bill: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = BillSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: "Invalid bill update" }, { status: 400 });
  }

  const { id, ...rest } = parsed.data;
  const { data, error } = await supabase
    .from("recurring_bills")
    .update(rest)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ bill: data });
}

export async function DELETE(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing bill id" }, { status: 400 });

  const { error } = await supabase
    .from("recurring_bills")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
