import { medical } from "../../convex/lib/shopping.ts";
import type { Reply } from "./advisor.ts";

function brief(line: string) {
  return line.length <= 140 && line.split(/\s+/).length <= 18;
}

// Local catalog answers and guardrails don't pass through the language model.
export function spokenReply({
  text,
  spoken,
  product,
  routine,
  changes,
}: Reply) {
  if (text === medical)
    return "I can’t confirm personal safety. Please check with your doctor before use.";
  if (spoken && brief(spoken)) return spoken;
  if (changes?.length)
    return "I’ve adjusted your routine. You can review the changes in the chat.";
  if (routine?.length && text.startsWith("Here’s the order")) {
    const line = `I’d start your ${routine.length}-step routine with ${routine[0].product.name}.`;
    if (brief(line)) return line;
    return `I’ve put together a ${routine.length}-step routine for you.`;
  }
  if (brief(text) && !text.includes(" · ")) return text;
  // Speak a complete thought, preserving decimals in amounts and sizes.
  const sentences = text.split(/(?<=[.!?])\s+/);
  const first = sentences[0].includes(" · ") ? sentences[1] : sentences[0];
  if (first && brief(first)) return first;
  if (product) {
    const line = `I’ve shared the details for ${product.name} in the chat.`;
    if (brief(line)) return line;
  }
  if (routine?.length) return "Here’s the routine I’d suggest for you.";
  return "I’ve put the details in the chat for you.";
}
