import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser } from "@/lib/plan-loader";

const MedicalSchema = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["medicine", "insurance", "checkup", "other"]),
  for_whom: z.string().min(1).max(60),
  amount: z.number().min(0).max(2_000_000),
  frequency: z.enum(["monthly", "quarterly", "yearly", "one_time"]).default("yearly"),
  renewal_date: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = MedicalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid medical item" }, { status: 400 });

  const { id: _id, ...payload } = parsed.data;
  const { data, error } = await supabase
    .from("medical_items")
    .insert({ ...payload, user_id: user.id })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = MedicalSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: "Invalid medical update" }, { status: 400 });
  }

  const { id, ...payload } = parsed.data;
  const { data, error } = await supabase
    .from("medical_items")
    .update(payload)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const { error } = await supabase
    .from("medical_items")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
