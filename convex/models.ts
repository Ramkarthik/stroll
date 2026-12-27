import { env } from "./_generated/server";
import { roles } from "./lib/shopping";

export const dimensions = 512;
export const embeddingModel = "text-embedding-3-small";
const chatModel = "gpt-6-luna";

async function request(path: string, data: object) {
  if (!env.OPENAI_API_KEY) throw Error("OpenAI is not configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("https://api.openai.com/v1/" + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.OPENAI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    if (!response.ok) throw Error(`OpenAI ${path} returned ${response.status}`);
    return (await response.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

export async function embed(input: string[]): Promise<number[][]> {
  const { data } = (await request("embeddings", {
    model: embeddingModel,
    dimensions,
    input,
  })) as {
    data: { index: number; embedding: number[] }[];
  };
  if (data.length !== input.length) throw Error("Incomplete embedding batch");
  return data
    .sort((a, b) => a.index - b.index)
    .map(({ index, embedding }, i) => {
      if (
        index !== i ||
        embedding.length !== dimensions ||
        !embedding.every(Number.isFinite)
      )
        throw Error("Invalid embedding");
      return embedding;
    });
}

export async function generate(
  instructions: string,
  context: object,
  voice = false,
): Promise<unknown> {
  if (voice)
    instructions += `\nWrite text as usual. Separately, write spoken as one warm, polite sentence of at most 16 words that answers the question aloud. Give the key point, product name or next step. Keep important caveats. Use only facts in text. No formatting, lists or filler. For missing, off_topic and medical leave spoken empty.`;
  const result = (await request("chat/completions", {
    model: chatModel,
    store: false,
    reasoning_effort: "none",
    max_completion_tokens: 480,
    messages: [
      { role: "system", content: instructions },
      { role: "user", content: JSON.stringify(context) },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "shopping_reply",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            intent: {
              type: "string",
              enum: [
                "product",
                "routine",
                "revise",
                "clarify",
                "missing",
                "off_topic",
                "medical",
              ],
            },
            selection: { type: "integer" },
            variant: { type: "integer" },
            text: { type: "string" },
            ...(voice && { spoken: { type: "string" } }),
            steps: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  role: { type: "string", enum: roles },
                  selection: { type: "integer" },
                  variant: { type: "integer" },
                },
                required: ["role", "selection", "variant"],
              },
            },
          },
          required: [
            "intent",
            "selection",
            "variant",
            "text",
            "steps",
            ...(voice ? ["spoken"] : []),
          ],
        },
      },
    },
  })) as { choices: { message: { content: string | null } }[] };
  const content = result.choices[0]?.message.content;
  if (!content) throw Error("No model response");
  return JSON.parse(content) as unknown;
}
