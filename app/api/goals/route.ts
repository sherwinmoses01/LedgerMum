import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const CreateGoalSchema = z.object({
  label: z.string().min(1).max(80),
  target_amount: z.number().positive().max(50_000_000),
  saved_amount: z.number().min(0).max(50_000_000).default(0),
  target_date: z.string().nullable().optional(),
});

const PatchGoalSchema = z.object({
  id: z.string().uuid(),
  add_amount: z.number().positive().max(10_000_000).optional(),
  saved_amount: z.number().min(0).max(50_000_000).optional(),
  label: z.string().min(1).max(80).optional(),
});

export async function GET() {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase.from("goals").select("*").eq("user_id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ goals: data ?? [] });
}

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = CreateGoalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid goal" }, { status: 400 });

  const { data, error } = await supabase
    .from("goals")
    .insert({ ...parsed.data, user_id: user.id })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ goal: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = PatchGoalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid goal update" }, { status: 400 });

  let savedAmount = parsed.data.saved_amount;
  if (parsed.data.add_amount !== undefined) {
    const { data: existing } = await supabase
      .from("goals")
      .select("saved_amount")
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .maybeSingle();
    savedAmount = Number(existing?.saved_amount ?? 0) + parsed.data.add_amount;
  }

  const updatePayload: Record<string, unknown> = {};
  if (savedAmount !== undefined) updatePayload.saved_amount = savedAmount;
  if (parsed.data.label) updatePayload.label = parsed.data.label;

  const { data, error } = await supabase
    .from("goals")
    .update(updatePayload)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ goal: data });
}
