import { roles, type StepRef } from "../../convex/lib/shopping.ts";
import { variantDetails, type Storefront } from "./catalog.ts";
import type { Product } from "./layout.ts";

// Only these labels can enter session storage, never the shopper's message.
const signals: Record<string, RegExp> = {
  "dry skin": /\b(dry(?:ness)?|flaky|flaking|dehydrated|dehydration)\b/i,
  "oily skin": /\b(oily|oiliness|greasy|excess oil)\b/i,
  "combination skin": /\bcombination(?: skin)?\b/i,
  "sensitive skin":
    /\b(sensitive|sensitivity|reactive|easily irritated|irritated easily)\b/i,
  acne: /\b(acne|break ?outs?|pimples?|blemishes?|blackheads?)\b/i,
  redness: /\b(redness|red skin|flushing)\b/i,
  "dark spots":
    /\b(dark spots?|hyperpigmentation|pigmentation|uneven (?:skin )?tone|melasma)\b/i,
  "fine lines": /\b(fine lines?|aging|ageing|wrinkles?|mature skin)\b/i,
  "uneven texture":
    /\b(uneven texture|rough skin|bumpy skin|large pores|enlarged pores)\b/i,
  dullness: /\b(dull(?:ness)?|lackluster)\b/i,
  "dark circles": /\bdark circles?\b/i,
  "clogged pores": /\b(clogged pores?|congested skin|congestion)\b/i,
  "skin barrier":
    /\b(?:(?:damaged|compromised|weak) (?:skin )?barrier|barrier repair)\b/i,
  "avoid fragrance":
    /\b(?:fragrance|perfume|scent)[ -]free\b|\bunscented\b|\b(?:no|avoid(?:ing)?|without|sensitive to|allergic to|can't (?:use|tolerate)) (?:added )?(?:fragrances?|perfumes?|scents?)\b/i,
  "avoid retinoids":
    /\b(?:no|avoid(?:ing)?|without|sensitive to|allergic to|can't (?:use|tolerate)) (?:retinol|retinoids?|retinal|vitamin a)\b/i,
  "avoid exfoliants":
    /\b(?:no|avoid|without|sensitive to|can't tolerate) (?:exfolia\w*|scrubs?)\b/i,
  "avoid alcohol":
    /\b(alcohol[ -]free|no alcohol|avoid alcohol|without alcohol)\b/i,
  "avoid oils": /\b(oil[ -]free|no oils?|avoid oils?)\b/i,
  "avoid vitamin C":
    /\b(?:no|avoid(?:ing)?|without|sensitive to|allergic to|can't (?:use|tolerate)) vitamin c\b/i,
};

const conditions: Record<string, RegExp> = {
  eczema: /\beczema\b/i,
  dermatitis: /\bdermatitis\b/i,
  psoriasis: /\bpsoriasis\b/i,
  rosacea: /\brosacea\b/i,
  allergies: /\ballerg\w*\b/i,
  pregnancy: /\bpregnan\w*\b/i,
  nursing: /\b(nursing|breastfeed\w*)\b/i,
  irritation: /\b(irritation|rash|reaction)\b/i,
};

export function shoppingConcerns(concerns: string[]) {
  return concerns.filter((s) =>
    Object.prototype.hasOwnProperty.call(signals, s),
  );
}

const labels = { ...signals, ...conditions };
export function updateConcerns(prior: string[], message: string) {
  const result = new Set(prior);
  const text = message.toLowerCase().replace(/’/g, "'");
  if (
    /\b(for|my) (?:my |a )?(?:friend|sister|brother|mother|mom|dad|wife|husband|partner|daughter|son|someone|gift)\b|\b(?:she|he|they) (?:has|have)\b/.test(
      text,
    )
  )
    return prior;
  if (
    /^(?:forget|reset|clear) (?:my |all )?(?:skin )?(concerns|preferences|conditions)\b/.test(
      text,
    )
  )
    return [];
  for (const clause of text.split(/[.,;!?]|\b(?:but|actually|instead)\b/)) {
    if (
      /\b(?:dry hair|dry ends|dry shampoo|dry scalp|oily hair|oily scalp)\b/.test(
        clause,
      )
    )
      continue;
    for (const [label, pattern] of Object.entries(labels)) {
      const match = pattern.exec(clause);
      if (!match) continue;
      const before = clause.slice(0, match.index);
      if (
        label.startsWith("avoid") &&
        /\b(not|no longer|don't) (?:need to |have to )?$/.test(before)
      ) {
        if (before.includes("no longer")) result.delete(label);
        continue;
      }
      if (
        /\b(?:not|no longer|no|don't have|do not have|isn't|forget|remove|never had) (?:any |a |very |really |have |my )*$/.test(
          before,
        ) ||
        /^(?: skin)? (?:isn't|is not|is no longer) (?:a )?(?:problem|concern|issue)/.test(
          clause.slice(match.index + match[0].length),
        )
      ) {
        result.delete(label);
        continue;
      }
      // Product research and safety questions don't establish a personal history.
      if (
        !label.startsWith("avoid") &&
        /\b(what is|what causes|does it|does this|is it|is this|can it|can this|if i (?:have|had))\b/.test(
          before,
        ) &&
        !/\b(i have|my|i'm|i am)\b/.test(before)
      )
        continue;
      result.add(label);
    }
  }
  return [...result].slice(-12);
}

export interface Step {
  role: StepRef["role"];
  product: Product;
}
export interface AdvisorSession {
  concerns: string[];
  routine: Step[];
}

export function stepRefs(steps: Step[]): StepRef[] {
  return steps.map(({ role, product }) => ({
    role,
    productId: product.id,
    ...(product.variantId && { variantId: product.variantId }),
  }));
}

export function availableProduct(
  store: Storefront,
  productId: string,
  variantId?: string,
) {
  const item = store.products.find((p) => p.id === productId);
  if (!item?.variants) return variantId ? undefined : item;
  const variant = item.variants.find((v) => v.id === variantId && v.available);
  return variant ? { ...item, ...variantDetails(item, variant) } : undefined;
}

export function resolveSteps(
  store: Storefront,
  refs: StepRef[],
): Step[] | undefined {
  if (!Array.isArray(refs) || refs.length > 5) return;
  const steps: Step[] = [];
  for (const ref of refs) {
    if (
      !roles.includes(ref?.role) ||
      steps.some((s) => s.role === ref.role || s.product.id === ref.productId)
    )
      return;
    const product = availableProduct(store, ref.productId, ref.variantId);
    if (!product || product.category === "Wellness") return;
    steps.push({ role: ref.role, product });
  }
  return steps;
}

function key(store: Storefront) {
  return "stroll:advisor:" + store.brand;
}

export function readSession(store: Storefront): AdvisorSession {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key(store)) ?? "{}");
    const concerns = Array.isArray(saved.concerns)
      ? saved.concerns
          .filter(
            (s: unknown) =>
              typeof s === "string" &&
              Object.prototype.hasOwnProperty.call(labels, s),
          )
          .slice(-12)
      : [];
    return { concerns, routine: resolveSteps(store, saved.routine) ?? [] };
  } catch {
    return { concerns: [], routine: [] };
  }
}

export function saveSession(
  store: Storefront,
  { concerns, routine }: AdvisorSession,
) {
  try {
    if (!concerns.length && !routine.length)
      sessionStorage.removeItem(key(store));
    else
      sessionStorage.setItem(
        key(store),
        JSON.stringify({ concerns, routine: stepRefs(routine) }),
      );
  } catch {
    // Keep using the open conversation when browser storage is restricted.
  }
}
