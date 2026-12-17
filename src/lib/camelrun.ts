// camelRun — Claude Managed Agents-compatible API (beta managed-agents-2026-04-01)।
// সার্ভার-সাইড কোড: CAMELRUN_API_KEY (camelRun tenant key) শুধু সার্ভারের env-এ থাকে,
// ব্রাউজারে বা ক্লায়েন্ট কম্পোনেন্টে কখনো পাঠানো হয় না।
//
// Base URL: https://run.camelai.com/anthropic (SDK নিজেই /v1 যোগ করে, তাই শেষে /v1 নয়)।
// সেশন durable: সেশন খুলে প্রথম মেসেজ পাঠাই, তারপর একই সেশনে ফলো-আপ পাঠানো যায়।
import Anthropic from "@anthropic-ai/sdk";

export const CAMELRUN_BASE_URL = "https://run.camelai.com/anthropic";
export const CAMELRUN_MODEL = "claude-sonnet-5-5";

const DEFAULT_TIMEOUT_MS = 180_000;

export type CamelrunFailureReason =
  | "not-configured"
  | "provider-error"
  | "session-error"
  | "no-reply"
  | "timeout";

export type CamelrunFailure = {
  ok: false;
  reason: CamelrunFailureReason;
  status?: number;
  detail?: string;
};

export type CamelrunTurn = {
  sessionId: string;
  reply: string;
  stopReason: string;
};

export type CamelrunTurnResult = { ok: true; turn: CamelrunTurn } | CamelrunFailure;

export type CamelrunSession = {
  environmentId: string;
  agentId: string;
  sessionId: string;
};

export type CamelrunSessionResult = { ok: true; session: CamelrunSession } | CamelrunFailure;

export type CamelrunVerifyResult =
  | {
      ok: true;
      sessionId: string;
      testReply: string;
      followUpReply: string;
      remembered: boolean;
    }
  | (CamelrunFailure & { sessionId?: string });

/** CAMELRUN_API_KEY সেট আছে কি না (কী কখনো লগ বা রেসপন্সে যায় না)। */
export function isCamelrunConfigured(): boolean {
  return Boolean(process.env.CAMELRUN_API_KEY);
}

/** সার্ভার-সাইড ক্লায়েন্ট; কী না থাকলে null। */
export function getCamelrunClient(): Anthropic | null {
  const apiKey = process.env.CAMELRUN_API_KEY;
  if (!apiKey) return null;
  return new Anthropic({ baseURL: CAMELRUN_BASE_URL, apiKey });
}

function failureFromError(error: unknown): CamelrunFailure {
  if (error instanceof Anthropic.APIError) {
    return {
      ok: false,
      reason: "provider-error",
      status: error.status,
      detail: error.message.slice(0, 300),
    };
  }
  return {
    ok: false,
    reason: "provider-error",
    detail: error instanceof Error ? error.message.slice(0, 300) : undefined,
  };
}

/** cloud environment + agent + session তৈরি করে (durable agent session)। */
export async function createCamelrunSession(options?: {
  name?: string;
  system?: string;
}): Promise<CamelrunSessionResult> {
  const client = getCamelrunClient();
  if (!client) return { ok: false, reason: "not-configured" };

  const baseName = options?.name?.trim() || "TemoBay Assistant";
  try {
    const environment = await client.beta.environments.create({
      name: `${baseName} env`,
      config: { type: "cloud" },
    });
    const agent = await client.beta.agents.create({
      name: baseName,
      model: CAMELRUN_MODEL,
      system: options?.system,
      tools: [{ type: "agent_toolset_20260401" }],
    });
    const session = await client.beta.sessions.create({
      agent: agent.id,
      environment_id: environment.id,
    });
    return {
      ok: true,
      session: {
        environmentId: environment.id,
        agentId: agent.id,
        sessionId: session.id,
      },
    };
  } catch (error) {
    return failureFromError(error);
  }
}

/**
 * একটি টার্ন চালায়: stream আগে খুলে user.message পাঠায়, তারপর agent.message ও
 * session.status_idle (end_turn, কোনো error নয়) পর্যন্ত অপেক্ষা করে।
 */
export async function sendCamelrunMessage(
  sessionId: string,
  text: string,
  options?: { timeoutMs?: number }
): Promise<CamelrunTurnResult> {
  const client = getCamelrunClient();
  if (!client) return { ok: false, reason: "not-configured" };

  const prompt = text.trim();
  if (!prompt) return { ok: false, reason: "session-error", detail: "empty message" };

  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let timedOut = false;

  try {
    // স্ট্রিম আগে খুলি, তারপর মেসেজ পাঠাই — নাহলে দ্রুত আসা ইভেন্ট মিস হতে পারে।
    const stream = await client.beta.sessions.events.stream(sessionId, {
      event_deltas: ["agent.message"],
    });
    const timer = setTimeout(() => {
      timedOut = true;
      stream.controller.abort();
    }, timeoutMs);

    try {
      await client.beta.sessions.events.send(sessionId, {
        events: [{ type: "user.message", content: [{ type: "text", text: prompt }] }],
      });

      let agentMessageId: string | null = null;
      const parts: string[] = [];
      let stopReason: string | null = null;
      let errorDetail: string | null = null;

      for await (const ev of stream) {
        if (ev.type === "agent.message") {
          agentMessageId = ev.id;
          const messageText = ev.content
            .map((block) => (block.type === "text" ? block.text : ""))
            .join("");
          if (messageText) parts.push(messageText);
        } else if (ev.type === "session.error") {
          // retrying হলে প্ল্যাটফর্ম নিজেই আবার চেষ্টা করে; exhausted/terminal হলে টার্ন ব্যর্থ।
          if (ev.error.retry_status.type !== "retrying") {
            errorDetail = `${ev.error.type}: ${ev.error.message}`;
          }
        } else if (ev.type === "session.status_idle") {
          stopReason = ev.stop_reason.type;
          break;
        } else if (ev.type === "session.status_terminated") {
          errorDetail = errorDetail ?? "session terminated";
          break;
        }
      }

      if (timedOut) {
        return { ok: false, reason: "timeout", detail: `no idle within ${timeoutMs}ms` };
      }
      if (errorDetail) {
        return { ok: false, reason: "session-error", detail: errorDetail.slice(0, 300) };
      }
      if (stopReason !== "end_turn") {
        return {
          ok: false,
          reason: "session-error",
          detail: `turn ended with ${stopReason ?? "no idle event"}`,
        };
      }
      const reply = parts.join("\n").trim();
      if (!agentMessageId || !reply) {
        return { ok: false, reason: "no-reply", detail: "turn ended without agent.message" };
      }
      return { ok: true, turn: { sessionId, reply, stopReason } };
    } finally {
      clearTimeout(timer);
      stream.controller.abort();
    }
  } catch (error) {
    if (timedOut) {
      return { ok: false, reason: "timeout", detail: `no idle within ${timeoutMs}ms` };
    }
    return failureFromError(error);
  }
}

/**
 * এক বার প্রশ্ন: sessionId না দিলে নতুন cloud environment + agent + session খোলে,
 * দিলে সেই একই সেশনে ফলো-আপ পাঠায়।
 */
export async function askCamelrun(
  text: string,
  options?: { sessionId?: string; name?: string; system?: string; timeoutMs?: number }
): Promise<CamelrunTurnResult> {
  let sessionId = options?.sessionId;
  if (!sessionId) {
    const created = await createCamelrunSession({ name: options?.name, system: options?.system });
    if (!created.ok) return created;
    sessionId = created.session.sessionId;
  }
  return sendCamelrunMessage(sessionId, text, { timeoutMs: options?.timeoutMs });
}

/**
 * ইন্টিগ্রেশন যাচাই: নতুন সেশনে একটি টেস্ট মেসেজ, তারপর একই সেশনে ফলো-আপ।
 * দুটি টার্নেই agent.message ও idle (end_turn) দরকার; কোনো error চলবে না।
 */
export async function verifyCamelrun(options?: {
  timeoutMs?: number;
  name?: string;
}): Promise<CamelrunVerifyResult> {
  const created = await createCamelrunSession({
    name: options?.name ?? "TemoBay Assistant",
    system: "You are a concise assistant. Follow the user's formatting request exactly.",
  });
  if (!created.ok) return created;
  const sessionId = created.session.sessionId;

  const first = await sendCamelrunMessage(
    sessionId,
    "Remember this code word: MANGO. Reply with OK.",
    { timeoutMs: options?.timeoutMs }
  );
  if (!first.ok) return { ...first, sessionId };

  const followUp = await sendCamelrunMessage(
    sessionId,
    "What was the code word I asked you to remember? Reply with only the word.",
    { timeoutMs: options?.timeoutMs }
  );
  if (!followUp.ok) return { ...followUp, sessionId };

  return {
    ok: true,
    sessionId,
    testReply: first.turn.reply,
    followUpReply: followUp.turn.reply,
    remembered: followUp.turn.reply.toUpperCase().includes("MANGO"),
  };
}