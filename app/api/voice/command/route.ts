import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { parseVoiceCommandLocal, transcribeAudio } from "@/lib/elevenlabs";
import { endOfDayISTIso } from "@/lib/clock";
import { UI_CONFIG } from "@/lib/config";
import { computePlanSummary } from "@/lib/planner";
import { formatINR } from "@/lib/types";

export async function POST(request: Request) {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contentType = request.headers.get("content-type") || "";
  let transcript = "";
  let usedFallback = false;

  if (contentType.includes("application/json")) {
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
  const language = ctx.profile?.language === "ta" ? "ta" : "en";
  const locale = language === "ta" ? "ta-IN" : "en-IN";
  const windowDays = UI_CONFIG.voiceQuestionWindowDays;

  let answerText: string | null = null;
  if (parsed.intent === "ask_question") {
    const lower = transcript.toLowerCase();
    const cutoffMs = new Date(endOfDayISTIso(ctx.asOf)).getTime();
    const windowStartMs = cutoffMs - windowDays * 86_400_000;
    const recentDebits = ctx.transactions.filter((t) => {
      const ms = new Date(t.occurred_at).getTime();
      return t.direction === "debit" && ms >= windowStartMs && ms <= cutoffMs;
    });

    const sumMatching = (re: RegExp) =>
      recentDebits.filter((t) => re.test(t.category ?? "")).reduce((s, t) => s + Number(t.amount), 0);

    if (lower.includes("can i spend") || lower.includes("balance") || lower.includes("இருப்பு") || lower.includes("மீதி")) {
      const summary = computePlanSummary({
        userName: ctx.profile?.name || "",
        city: ctx.profile?.city ?? null,
        language,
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
      answerText =
        language === "ta"
          ? `இன்று நீங்கள் ${formatINR(summary.heroAmount, { locale })} செலவிடலாம். உங்கள் இருப்பு ${formatINR(summary.balance, { locale })}.`
          : `You can safely spend ${formatINR(summary.heroAmount, { locale })} today. Your balance is ${formatINR(summary.balance, { locale })}.`;
    } else if (/grocer|veg|dairy|மளிகை|காய்கறி/.test(lower)) {
      const total = sumMatching(/grocer|veg|dairy|quick/i);
      answerText =
        language === "ta"
          ? `கடந்த ${windowDays} நாட்களில் மளிகை மற்றும் காய்கறிக்கு ${formatINR(total, { locale })} செலவிடப்பட்டுள்ளது.`
          : `You spent ${formatINR(total, { locale })} on groceries and vegetables in the last ${windowDays} days.`;
    } else if (/transport|cab|auto|bus|metro|fuel|ஆட்டோ|பேருந்து/.test(lower)) {
      const total = sumMatching(/transport|fuel/i);
      answerText =
        language === "ta"
          ? `கடந்த ${windowDays} நாட்களில் பயணத்திற்கு ${formatINR(total, { locale })} செலவிடப்பட்டுள்ளது.`
          : `You spent ${formatINR(total, { locale })} on transport and fuel in the last ${windowDays} days.`;
    } else if (/med|pharmacy|doctor|மருந்து|மருத்துவம்/.test(lower)) {
      const total = sumMatching(/medical/i);
      answerText =
        language === "ta"
          ? `கடந்த ${windowDays} நாட்களில் மருத்துவத்திற்கு ${formatINR(total, { locale })} செலவிடப்பட்டுள்ளது.`
          : `You spent ${formatINR(total, { locale })} on medical items in the last ${windowDays} days.`;
    } else if (/bill|rent|emi|பில்|வாடகை/.test(lower)) {
      const summary = computePlanSummary({
        userName: ctx.profile?.name || "",
        language,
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
      const upcomingTotal = summary.upcomingBills.reduce((s, b) => s + b.amount, 0);
      answerText =
        language === "ta"
          ? `அடுத்த சம்பளம் முன் ${summary.upcomingBills.length} பில்கள் (${formatINR(upcomingTotal, { locale })}) வரவுள்ளன.`
          : `You have ${summary.upcomingBills.length} upcoming bill(s) totalling ${formatINR(upcomingTotal, { locale })} before payday.`;
    } else {
      const total = recentDebits.reduce((s, t) => s + Number(t.amount), 0);
      answerText =
        language === "ta"
          ? `கடந்த ${windowDays} நாட்களின் மொத்த செலவு ${formatINR(total, { locale })}.`
          : `Your total spending in the last ${windowDays} days is ${formatINR(total, { locale })}.`;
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
