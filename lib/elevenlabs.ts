// Section 15: ElevenLabs free-plan wrapper with SHA-256 cache, daily char cap, and graceful browser fallback signal.

import crypto from "node:crypto";
import { createAdminClient } from "./supabase/admin.ts";

const DEFAULT_DAILY_CHAR_CAP = 1500;
const MAX_TTS_TEXT_LEN = 220;
const MAX_CACHE_ROWS = 200;

export function hashTtsText(text: string, language: string): string {
  return crypto.createHash("sha256").update(`${language}:${text.trim()}`).digest("hex");
}

export function getDailyCharCap(): number {
  const raw = Number(process.env.ELEVENLABS_DAILY_CHAR_CAP);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_DAILY_CHAR_CAP;
}

export async function synthesizeSpeech(
  userId: string,
  day: string,
  rawText: string,
  language: "en" | "ta" = "en"
): Promise<{ audio: Buffer; cached: boolean; contentType: string } | { fallback: true; reason: string; text: string }> {
  const text = rawText.trim().slice(0, MAX_TTS_TEXT_LEN);
  if (!text) return { fallback: true, reason: "empty_text", text: "" };

  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId =
    language === "ta" && process.env.ELEVENLABS_VOICE_ID_TA
      ? process.env.ELEVENLABS_VOICE_ID_TA
      : process.env.ELEVENLABS_VOICE_ID_EN;
  const modelId = process.env.ELEVENLABS_TTS_MODEL || "eleven_flash_v2_5";

  const admin = createAdminClient();
  const textHash = hashTtsText(text, language);

  // 1. Check server-only cache first (costs 0 credits)
  if (admin) {
    const { data: cached } = await admin
      .from("tts_cache")
      .select("audio")
      .eq("text_hash", textHash)
      .maybeSingle();

    if (cached?.audio) {
      // Postgres bytea comes back from PostgREST as \xhex string
      const hex = typeof cached.audio === "string" ? cached.audio.replace(/^\\x/, "") : "";
      if (hex) {
        return { audio: Buffer.from(hex, "hex"), cached: true, contentType: "audio/mpeg" };
      }
    }
  }

  if (!apiKey || !voiceId) {
    return { fallback: true, reason: "elevenlabs_not_configured", text };
  }

  // 2. Enforce per-user daily char cap
  const cap = getDailyCharCap();
  if (admin) {
    const { data: usage } = await admin
      .from("voice_usage")
      .select("tts_chars, stt_calls")
      .eq("user_id", userId)
      .eq("day", day)
      .maybeSingle();

    if ((usage?.tts_chars ?? 0) + text.length > cap) {
      return { fallback: true, reason: "daily_cap_reached", text };
    }
  }

  // 3. Call ElevenLabs TTS
  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      return { fallback: true, reason: `elevenlabs_http_${res.status}`, text };
    }

    const arrayBuffer = await res.arrayBuffer();
    const audio = Buffer.from(arrayBuffer);

    // 4. Record usage and cache audio (capped at MAX_CACHE_ROWS)
    if (admin) {
      const { data: usage } = await admin
        .from("voice_usage")
        .select("tts_chars, stt_calls")
        .eq("user_id", userId)
        .eq("day", day)
        .maybeSingle();

      await admin.from("voice_usage").upsert({
        user_id: userId,
        day,
        tts_chars: (usage?.tts_chars ?? 0) + text.length,
        stt_calls: usage?.stt_calls ?? 0,
      });

      const { count } = await admin.from("tts_cache").select("*", { count: "exact", head: true });
      if ((count ?? 0) >= MAX_CACHE_ROWS) {
        const { data: oldest } = await admin
          .from("tts_cache")
          .select("text_hash")
          .order("created_at", { ascending: true })
          .limit(20);
        if (oldest && oldest.length > 0) {
          await admin.from("tts_cache").delete().in("text_hash", oldest.map((r) => r.text_hash));
        }
      }

      await admin.from("tts_cache").upsert({
        text_hash: textHash,
        language,
        audio: `\\x${audio.toString("hex")}`,
        chars: text.length,
      });
    }

    return { audio, cached: false, contentType: "audio/mpeg" };
  } catch {
    return { fallback: true, reason: "elevenlabs_error", text };
  }
}

export async function transcribeAudio(
  audioBlob: Blob,
  filename = "voice.webm"
): Promise<{ transcript: string } | { fallback: true; reason: string }> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return { fallback: true, reason: "elevenlabs_not_configured" };
  }

  const modelId = process.env.ELEVENLABS_STT_MODEL || "scribe_v1";
  const form = new FormData();
  form.append("file", audioBlob, filename);
  form.append("model_id", modelId);

  try {
    const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
      },
      body: form,
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      return { fallback: true, reason: `elevenlabs_stt_http_${res.status}` };
    }
    const data = await res.json();
    const transcript = typeof data?.text === "string" ? data.text.trim() : "";
    if (!transcript) {
      return { fallback: true, reason: "empty_transcript" };
    }
    return { transcript };
  } catch {
    return { fallback: true, reason: "elevenlabs_stt_error" };
  }
}

export interface ParsedVoiceCommand {
  intent: "log_expense" | "ask_question";
  amount?: number;
  category?: string;
  merchant?: string;
  note?: string;
  questionTopic?: string;
}

export function parseVoiceCommandLocal(transcript: string): ParsedVoiceCommand {
  const lower = transcript.toLowerCase();

  // Check for question patterns first (English + Tamil)
  if (
    lower.includes("how much") ||
    lower.includes("what did i spend") ||
    (lower.includes("spent on") && lower.includes("?")) ||
    lower.includes("total") ||
    lower.startsWith("show") ||
    lower.includes("balance") ||
    lower.includes("can i spend") ||
    lower.includes("எவ்வளவு") ||
    lower.includes("மீதி") ||
    lower.includes("இருப்பு")
  ) {
    return {
      intent: "ask_question",
      questionTopic: transcript.trim(),
    };
  }

  // Expense logging: e.g. "Spent ₹120 on vegetables", "காய்கறிக்கு ₹120 செலவு"
  const amtMatch = transcript.replace(/,/g, "").match(/(?:₹|rs\.?|rupees?\s*)?(\d+(?:\.\d{1,2})?)/i);
  const amount = amtMatch ? Number(amtMatch[1]) : undefined;

  let category = "Other";
  if (/\b(veg|vegetable|tomato|onion|fruit|milk|dairy|keerai)\b|காய்கறி|பால்|பழம்/.test(lower))
    category = "Vegetables & Dairy";
  else if (/\b(grocer|rice|dal|store|supermarket|provision)\b|மளிகை|அரிசி|பருப்பு/.test(lower))
    category = "Groceries";
  else if (/\b(blinkit|zepto|instamart)\b/.test(lower)) category = "Quick Commerce";
  else if (/\b(auto|cab|uber|ola|metro|bus|train|rapido)\b|ஆட்டோ|பேருந்து|ரயில்/.test(lower))
    category = "Transport";
  else if (/\b(petrol|diesel|fuel)\b|பெட்ரோல்|டீசல்/.test(lower)) category = "Fuel";
  else if (/\b(coffee|tea|lunch|dinner|breakfast|snack|swiggy|zomato|food)\b|உணவு|காபி|டீ/.test(lower))
    category = "Dining & Snacks";
  else if (/\b(med|medicine|tablet|pharmacy|doctor|clinic|hospital)\b|மருந்து|மருத்துவம்/.test(lower))
    category = "Medical";
  else if (/\b(tuition|school|class|book)\b|பள்ளி|வகுப்பு|புத்தகம்/.test(lower)) category = "Education";
  else if (/\b(eb bill|electricity|power bill|water bill|gas|recharge|internet|broadband)\b|மின்சாரம்|கட்டணம்/.test(lower))
    category = "Utilities";
  else if (/\b(salon|self|parlour|treat|dress)\b|சுய|உடை/.test(lower))
    category = "Personal & Self-Care";

  return {
    intent: "log_expense",
    amount,
    category,
    merchant: category,
    note: transcript.trim(),
  };
}
