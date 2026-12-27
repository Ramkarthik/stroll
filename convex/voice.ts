import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env } from "./_generated/server";

const voices = { Aisha: "aai-selena", Kenji: "aai-gregorio" };

async function request<T>(
  url: string,
  body: BodyInit,
  headers: Record<string, string>,
  read: (response: Response) => Promise<T>,
): Promise<T | null> {
  const key = env.ASSEMBLYAI_API_KEY;
  if (!key) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: key, ...headers },
      body,
      signal: controller.signal,
    });
    if (response.ok) return await read(response);
    console.warn("AssemblyAI request failed", response.status);
  } catch {
    // Keep recordings, text and provider payloads out of logs.
    console.warn("AssemblyAI unavailable");
  } finally {
    clearTimeout(timeout);
  }
  return null;
}

export const transcribe = action({
  args: {
    store: v.optional(v.literal("stillweather")),
    audio: v.bytes(),
    format: v.union(v.literal("webm"), v.literal("ogg"), v.literal("mp4")),
  },
  handler: async (ctx, { audio, format, store }): Promise<string | null> => {
    if (
      !env.ASSEMBLYAI_API_KEY ||
      !audio.byteLength ||
      audio.byteLength > 512_000 ||
      !(await ctx.runMutation(internal.advisor.reserve, {
        store,
        service: "transcribe",
      }))
    )
      return null;

    const form = new FormData();
    form.append(
      "audio",
      new Blob([audio], { type: "audio/" + format }),
      "clip." + format,
    );
    return request(
      "https://sync.assemblyai.com/v1/transcribe",
      form,
      { "X-AAI-Model": "universal-3-6-pro" },
      async (response) => {
        const { text } = await response.json();
        return typeof text === "string" ? text.trim() : null;
      },
    );
  },
});

export const synthesize = action({
  args: {
    store: v.optional(v.literal("stillweather")),
    advisor: v.union(v.literal("Aisha"), v.literal("Kenji")),
    text: v.string(),
  },
  handler: async (
    ctx,
    { advisor, text, store },
  ): Promise<ArrayBuffer | null> => {
    if (
      !env.ASSEMBLYAI_API_KEY ||
      !text.trim() ||
      text.length > 140 ||
      !(await ctx.runMutation(internal.advisor.reserve, {
        store,
        service: "synthesize",
      }))
    )
      return null;

    return request(
      "https://tts.us.assemblyai.com/v1/speech",
      JSON.stringify({ voice_id: voices[advisor], text, container: "wav" }),
      { "Content-Type": "application/json" },
      (response) => response.arrayBuffer(),
    );
  },
});
