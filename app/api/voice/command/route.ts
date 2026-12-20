import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { parseVoiceCommandLocal, transcribeAudio } from "@/lib/elevenlabs";
import { endOfDayISTIso } from "@/lib/clock";
import { computePlanSummary } from "@/lib/planner";

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contentType = request.headers.get("content-type") || "";
  let transcript = "";
  let usedFallback = false;

  if (contentType.includes("application/json")) {
    // Browser Web Speech API transcript fallback path
    const body = await request.json().catch(() => ({}));
    transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
    usedFallback = true;
  } else {
    const form = await request.formData().catch(() => null);
    const audio = form?.get("audio");
    if (!(audio instanceof Blob)) {
      return NextResponse.json({ error: "Missing audio clip" }, { status: 400 });
    }
    const stt = await transcribeAudio(audio);
    if ("fallback" in stt) {
      return NextResponse.json({ fallback: true, reason: stt.reason });
    }
    transcript = stt.transcript;
  }

  if (!transcript) {
    return NextResponse.json({ error: "Could not hear any speech. Please try again." }, { status: 400 });
  }

  const parsed = parseVoiceCommandLocal(transcript);
  const ctx = await loadPlanContext(user.id);

  let answerText: string | null = null;
  if (parsed.intent === "ask_question") {
    const lower = transcript.toLowerCase();
    const cutoffMs = new Date(endOfDayISTIso(ctx.asOf)).getTime();
    const weekAgoMs = cutoffMs - 7 * 86_400_000;
    const weekDebits = ctx.transactions.filter((t) => {
      const ms = new Date(t.occurred_at).getTime();
      return t.direction === "debit" && ms >= weekAgoMs && ms <= cutoffMs;
    });

    if (lower.includes("can i spend") || lower.includes("balance")) {
      const summary = computePlanSummary({
        userName: ctx.profile?.name || "Amma",
        isDemo: Boolean(ctx.profile?.is_demo),
        asOf: ctx.asOf,
        view: "day",
        openingBalance: ctx.openingBalance,
        transactions: ctx.transactions,
        incomeSources: ctx.incomeSources,
        recurringBills: ctx.recurringBills,
        medicalItems: ctx.medicalItems,
        allowance: ctx.allowance,
        goals: ctx.goals,
      });
      answerText = `You can safely spend ₹${summary.heroAmount.toLocaleString("en-IN")} today. Your balance is ₹${Math.round(summary.balance).toLocaleString("en-IN")}.`;
    } else if (lower.includes("grocer") || lower.includes("veg")) {
      const total = weekDebits
        .filter((t) => /grocer|veg|dairy|quick/i.test(t.category ?? ""))
        .reduce((s, t) => s + Number(t.amount), 0);
      answerText = `You spent ₹${Math.round(total).toLocaleString("en-IN")} on groceries and vegetables in the last 7 days.`;
    } else {
      const total = weekDebits.reduce((s, t) => s + Number(t.amount), 0);
      answerText = `Your total spending in the last 7 days is ₹${Math.round(total).toLocaleString("en-IN")}.`;
    }
  }

  await supabase.from("voice_logs").insert({
    user_id: user.id,
    transcript,
    intent: parsed.intent,
    result_json: { ...parsed, answerText, usedFallback },
  });

  return NextResponse.json({
    transcript,
    ...parsed,
    answerText,
    usedFallback,
  });
}
