import type { Role } from "./shopping";

type Item = { id: string; name: string };
type Request = { question: string; productId?: string; concerns?: string[] };

// Stillweather's shelves mix different uses, e.g. the Cleanse shelf also holds
// a rinse-off mask. Classify by the product itself, never its description.
export function skincareRole(name: string): Role | undefined {
  if (/sunscreen/i.test(name)) return "Protect";
  if (/lip balm/i.test(name)) return "Lips";
  if (/face oil/i.test(name)) return "Finish";
  if (/cleanser|cleansing/i.test(name)) return "Cleanse";
  if (/face mist|clay mask/i.test(name)) return "Prep";
  if (/serum/i.test(name)) return "Treat";
  if (/moisturizer|lotion|cream/i.test(name)) return "Moisturize";
}

export function timeOfUse(name: string) {
  if (/sunscreen|Daybreak/i.test(name)) return "morning";
  if (/overnight|face oil|cleansing (oil|balm)/i.test(name)) return "evening";
}

export function aroundProduct(question: string) {
  return (
    /\b(routines?|regimen|ritual|steps?|plan)\b/i.test(question) &&
    /\b(around|with|using|include|including|incorporate|featuring|based on|for)\s+(?:this|that|it|the product|my current)\b/i.test(
      question,
    )
  );
}

export function skincarePlan(input: Request, items: Item[]) {
  const q = input.question.toLowerCase();
  if (
    !/\b(routines?|regimen|ritual|steps?|skin ?care plan)\b/.test(q) ||
    /\b(hair|haircare|shampoo|supplements?|wellness|makeup routine|swap|replace|change|adjust)\b/.test(
      q,
    ) ||
    /\b(?:a|one|an) (?:cleanser|serum|moisturi[sz]er|sunscreen|product) for (?:my |a )?routine/.test(
      q,
    )
  )
    return;
  const named = items.find((p) =>
    q.includes(p.name.toLowerCase().split(" ").slice(0, 2).join(" ")),
  );
  const anchor =
    named ??
    (aroundProduct(q)
      ? items.find((p) => p.id === input.productId)
      : undefined);
  const pinned = anchor && skincareRole(anchor.name);
  const evening =
    /\b(night|nighttime|evening|pm|bedtime)\b/.test(q) ||
    (!/\b(am|daytime|morning)\b/.test(q) &&
      !!anchor &&
      timeOfUse(anchor.name) === "evening");
  const time = evening ? "evening" : "morning";
  const short = /\b(two|2)[ -]steps?\b/.test(q);
  const treatment =
    pinned === "Treat" ||
    /\b(serum|treatment|four|4)\b/.test(q) ||
    (evening && /\b(three|3)\b/.test(q)) ||
    (!!input.concerns?.some((c) => !c.startsWith("avoid ")) &&
      !/\b(simple|basic|three|3)\b/.test(q));
  const roles: Role[] = ["Cleanse"];
  if (pinned === "Prep" || (!short && /\b(mask|mist)\b/.test(q) && !named))
    roles.push("Prep");
  if (
    treatment &&
    !short &&
    (pinned === "Treat" || !/\b(?:no|skip|without) (?:a )?serum\b/.test(q))
  )
    roles.push("Treat");
  roles.push("Moisturize");
  if (pinned === "Finish" || pinned === "Lips") roles.push(pinned);
  if (!evening && !short && !/\b(without|no|skip) (?:spf|sunscreen)\b/.test(q))
    roles.push("Protect");
  if (short && pinned && pinned !== "Cleanse" && pinned !== "Moisturize") {
    const pair: Role[] =
      pinned === "Treat" || pinned === "Prep"
        ? [pinned, "Moisturize"]
        : ["Moisturize", pinned];
    return { time, anchor, roles: pair };
  }
  return { time, anchor, roles };
}
