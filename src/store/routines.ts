import {
  aroundProduct,
  skincarePlan,
  skincareRole,
  timeOfUse,
} from "../../convex/lib/skincare.ts";
import { withinBudget, type Role } from "../../convex/lib/shopping.ts";
import type { Storefront } from "./catalog.ts";
import type { Product } from "./layout.ts";
import type { Reply } from "./advisor.ts";
import {
  availableProduct,
  type AdvisorSession,
  type Step,
} from "./advisorSession.ts";

const types: Partial<Record<Role, RegExp>> = {
  Cleanse: /\b(cleanse|cleansers?|face wash|cleansing (?:milk|balm))\b/i,
  Prep: /\b(essence|toner|mist)\b/i,
  Treat: /\b(serums?|treatment)\b/i,
  Moisturize: /\b(moisturi[sz](?:ers?|e)|cream|weightless moisture)\b/i,
  Protect: /\b(sunscreen|spf)\b/i,
  Wash: /\b(shampoo|silk wash)\b/i,
  Condition: /\bconditioner\b/i,
  Finish: /\b(hair oil|face oil|facial oil)\b/i,
  Base: /\b(foundation|skin tint|pressed base)\b/i,
  Cheeks: /\bblush\b/i,
  Eyes: /\b(mascara|eyeshadow)\b/i,
  Lips: /\b(lipstick|lip|lips)\b/i,
};
const roles = Object.keys(types) as Role[];
function isSkincare(p: Product) {
  return ["Cleanse", "Serums", "Moisturize", "Sun Care", "Skincare"].includes(
    p.category,
  );
}

function roleOf(p: Product) {
  if (isSkincare(p) && p.category !== "Skincare") return skincareRole(p.name);
  if (/brush/i.test(p.name)) return;
  if (
    p.category === "Makeup" &&
    /primer|tinted moisturizer|concealer/i.test(p.name + " " + p.description)
  )
    return "Base";
  if (p.category === "Haircare" && /hair serum/i.test(p.description))
    return "Finish";
  if (p.category === "Skincare" && /hand cream/i.test(p.description)) return;
  return (
    roles.find((r) => types[r]!.test(p.name)) ??
    roles.find((r) => types[r]!.test(p.description.split(". ")[0])) ??
    roles.find((r) => types[r]!.test(p.description))
  );
}

export function requestKind(
  question: string,
  session: AdvisorSession,
  mentioned: boolean,
) {
  const items = roles.filter((r) => types[r]!.test(question));
  const plan =
    /\b(routines?|regimen|regime|ritual|steps|skin ?care plan|what order|layering|use together)\b/i.test(
      question,
    );
  if (
    aroundProduct(question) ||
    (plan &&
      /\b(build|create|make|design|put together)\b/i.test(question) &&
      /\b(with|around|using|including)\b/i.test(question))
  )
    return "routine";
  const single =
    /\b(just|only|one|single|add|a|an) (?:\w+ ){0,2}(product|item|thing|cleanser|serum|moisturi[sz]er|cream|toner|sunscreen)\b/i.test(
      question,
    );
  if (
    items.length > 1 &&
    /\b(and|with|plus|then|followed by)\b|[,+&]/i.test(question) &&
    !/\b(or|vs|versus|compare|difference)\b/i.test(question)
  )
    return "routine";
  if (
    (single ||
      (items.length === 1 &&
        !plan &&
        /\b(recommend|suggest|show|find|need|want)\b/i.test(question))) &&
    !/\b(swap|replace|change)\b/i.test(question)
  )
    return "product";
  if (plan && /\b(new|another|fresh)\b/i.test(question)) return "routine";
  if (
    session.routine.length &&
    (mentioned ||
      /\b(replace|swap|adjust|change|update|avoid|my routine|these steps)\b/i.test(
        question,
      ))
  )
    return "revise";
  if (
    plan ||
    /\b(what (?:should|can) i use|what do i need) (?:every |in the |at )?(?:morning|evening|night|daily)\b/i.test(
      question,
    )
  )
    return "routine";
  return "product";
}

// Catalog description cues steer shopping preferences. Missing ingredient
// information cannot establish that a formula is free of an ingredient.
const scented =
  /\b(scented|floral|rose distillate|perfume|fragrance(?![ -]free))\b/i;
const exfoliating = /\b(exfolia\w*|scrub|peel(?! (?:oil|extract|powder)))\b/i;
const rich =
  /\b(facial oil|(?:rich|heavy|decadent|intensive|buttery)[ ,]+(?:(?:night|face|facial|body|daily|cushiony) ){0,2}(?:cream|moisturi[sz]er|balm|texture|formula|oil))\b/i;
const conflicts: Record<string, RegExp[]> = {
  "sensitive skin": [scented, exfoliating],
  "oily skin": [rich],
  acne: [rich],
  "avoid fragrance": [scented],
  "avoid exfoliants": [exfoliating],
  "avoid alcohol": [/\balcohol\b(?![ -]free)/i],
  "avoid oils": [/\boils?\b(?![ -]free)/i],
  "avoid vitamin C": [/\b(vitamin c|ascorbic acid)\b/i],
  "avoid retinoids": [/\b(retin\w+|vitamin a)\b/i],
};
const matches: Record<string, RegExp> = {
  "sensitive skin": /gentle|sooth|calm|fragrance.free|sensitive/i,
  "dry skin": /hydrat|moistur|glycerin|nourish/i,
  "oily skin": /lightweight|weightless|oil.free|oily/i,
  acne: /blemish|acne|breakout/i,
  redness: /redness|calm/i,
  "fine lines": /fine lines|wrinkles|aging/i,
  "skin barrier": /barrier/i,
  "clogged pores": /pores|congestion/i,
  "uneven texture": /texture|smoothing/i,
  dullness: /radiance|brighten|glow/i,
  "combination skin": /lightweight|combination/i,
  "dark circles": /dark circles/i,
  "dark spots": /pigment|uneven tone|dark spots/i,
  "avoid fragrance": /fragrance.free|unscented/i,
};

function productDetails(product: Product) {
  const info = product.info;
  return [
    product.name,
    product.description,
    info?.details,
    info?.benefits,
    info?.ingredients,
  ].join(" ");
}

export function conflict(product: Product, concerns: string[]) {
  const details = productDetails(product);
  return concerns.find((s) => {
    if (!s.startsWith("avoid") && !isSkincare(product)) return false;
    return conflicts[s]?.some((re) => re.test(details));
  });
}

export function picksFor(
  store: Storefront,
  concerns: string[],
  question: string,
) {
  function score(p: Product) {
    const facts = [
      productDetails(p),
      ...(p.info?.faqs.map((f) => f.answer) ?? []),
    ].join(" ");
    return concerns.filter((s) => matches[s]?.test(facts)).length;
  }
  return store.products
    .filter(
      (p) =>
        (!p.variants || p.variants.some((v) => v.available)) &&
        !conflict(p, concerns) &&
        withinBudget(question, p.price),
    )
    .sort((a, b) => score(b) - score(a));
}

export function routineTotal(steps: Step[]) {
  return (
    steps.reduce((sum, s) => sum + Math.round(s.product.price * 100), 0) / 100
  );
}

export function routineReply(
  text: string,
  routine: Step[],
  prior?: Step[],
): Reply {
  const changes: string[] = [];
  for (const { role, product } of prior ?? []) {
    const next = routine.find((s) => s.role === role)?.product;
    if (!next)
      changes.push(
        `I left out ${product.name}. I couldn’t find a suitable replacement for that step.`,
      );
    else if (next.id !== product.id)
      changes.push(`I replaced ${product.name} with ${next.name}.`);
    else if (next.variantId !== product.variantId)
      changes.push(`I changed ${product.name} to ${next.size}.`);
  }
  return {
    text,
    routine,
    changes,
    section: routine[0]?.product.category as Reply["section"],
    choices: ["Build a new routine", "Find a product"],
  };
}

// Compare complete combinations so an expensive first choice can't crowd
// out the selected item or a required later step.
function buildSkincare(
  plan: NonNullable<ReturnType<typeof skincarePlan>>,
  products: Product[],
  concerns: string[],
  question: string,
): Reply {
  const { anchor, time } = plan;
  const pinned = anchor && skincareRole(anchor.name);
  const choices = ["Build a new routine", "Find a product"];
  if (anchor && timeOfUse(anchor.name) && timeOfUse(anchor.name) !== time)
    return {
      text: `The catalog lists ${anchor.name} for the ${timeOfUse(anchor.name)}. Would you like a routine for that time instead?`,
      choices,
    };
  if (anchor && !products.some((p) => p.id === anchor.id))
    return {
      text: `I can’t include ${anchor.name} with your current preferences, budget and availability. Would you like an alternative?`,
      choices,
    };
  function score(p: Product) {
    const details = p.info?.details ?? "";
    const facts = productDetails(p);
    let value = concerns.filter((c) => matches[c]?.test(facts)).length;
    if (concerns.includes("dry skin") && /Dry|Dehydrated/.test(details))
      value += 5;
    if (
      concerns.some((c) =>
        ["oily skin", "combination skin", "acne"].includes(c),
      ) &&
      /Combination|Humid/.test(details)
    )
      value += 5;
    if (/Daily/.test(details) || /fluid sunscreen/i.test(p.name)) value++;
    if (/pocket|tinted|mask/i.test(p.name)) value--;
    if (timeOfUse(p.name) === time && time === "evening") value++;
    return value;
  }
  let best: Step[] | undefined;
  let bestScore = -Infinity;
  function pick(roles: Role[], steps: Step[], rank: number) {
    if (!withinBudget(question, routineTotal(steps))) return;
    const role = roles[steps.length];
    if (!role) {
      if (rank > bestScore) {
        best = steps;
        bestScore = rank;
      }
      return;
    }
    for (const product of products) {
      if (
        roleOf(product) !== role ||
        (pinned === role && product.id !== anchor?.id)
      )
        continue;
      const when = timeOfUse(product.name);
      if (when && when !== time) continue;
      pick(roles, [...steps, { role, product }], rank + score(product));
    }
  }
  pick(plan.roles, [], 0);
  if (
    !best &&
    pinned !== "Treat" &&
    plan.roles.includes("Treat") &&
    !/serum|treatment/i.test(question)
  )
    pick(
      plan.roles.filter((r) => r !== "Treat"),
      [],
      0,
    );
  if (!best || (anchor && !best.some((s) => s.product.id === anchor.id)))
    return {
      text: "I couldn’t fit all the requested steps within your budget and preferences. Would you like a simpler routine?",
      choices,
    };
  const focus = anchor ? ` around ${anchor.name}` : "";
  return routineReply(
    `Here’s ${time === "evening" ? "an" : "a"} ${time} routine${focus}. Follow the steps in order.`,
    best,
  );
}

export function localRoutine(
  question: string,
  store: Storefront,
  session: AdvisorSession,
  revise: boolean,
  anchor?: Product,
): Reply {
  const { concerns, routine } = session;
  const products = picksFor(store, concerns, question);
  if (revise) {
    const next: Step[] = [];
    for (const { role, product } of routine) {
      const item = availableProduct(store, product.id, product.variantId);
      if (item && !conflict(item, concerns)) next.push({ role, product: item });
      else {
        const swap = products.find(
          (p) =>
            p.category === product.category &&
            (roleOf(p) === role ||
              (role === "Prep" &&
                roleOf(p) === "Treat" &&
                /glycerin/i.test(product.description) &&
                /glycerin/i.test(p.description))) &&
            ![...routine, ...next].some((s) => s.product.id === p.id),
        );
        if (swap) next.push({ role, product: swap });
      }
    }
    if (!withinBudget(question, routineTotal(next)))
      return {
        text: "I couldn’t keep this routine within that budget.",
        choices: ["Build a new routine", "Find a product"],
      };
    const result = routineReply("", next, routine);
    result.text = result.changes?.length
      ? "I adjusted your routine based on the product descriptions."
      : "I’d keep these steps based on the descriptions. Check the labels for full ingredient lists.";
    return result;
  }
  if (/\b(wellness|supplements?|vitamins?)\b/i.test(question))
    return {
      text: "We don’t carry supplements. Please ask your doctor about a supplement regimen.",
      choices: ["Find a product"],
    };
  if (store.brand === "STILLWEATHER") {
    const plan = skincarePlan(
      { question, productId: anchor?.id, concerns },
      store.products,
    );
    if (plan) return buildSkincare(plan, products, concerns, question);
  }
  const requested = roles.filter((r) => types[r]!.test(question));
  const hair = /\bhair\s*care\b|\bhair\b|shampoo/i.test(question);
  const makeup = /make\s*up|cosmetics/i.test(question);
  const category = hair ? "Haircare" : makeup ? "Makeup" : "Skincare";
  const short = /\b(2|two)[ -]steps?\b/i.test(question);
  const order: Role[] =
    requested.length > 1
      ? requested
      : hair
        ? ["Wash", "Condition", "Finish"]
        : makeup
          ? ["Base", "Cheeks", "Eyes", "Lips"]
          : short
            ? ["Cleanse", "Moisturize"]
            : ["Cleanse", "Prep", "Treat", "Moisturize", "Protect"];
  const choices = order
    .map((role) => {
      const product = products.find(
        (p) =>
          (category === "Skincare" ? isSkincare(p) : p.category === category) &&
          roleOf(p) === role,
      );
      return product && { role, product };
    })
    .filter((s): s is Step => !!s);
  // Essence and serum are alternatives for the middle step in the small demo.
  if (
    !requested.length &&
    choices.length > 3 &&
    choices.some((s) => s.role === "Prep") &&
    choices.some((s) => s.role === "Treat")
  ) {
    const skip = concerns.length ? "Prep" : "Treat";
    choices.splice(
      choices.findIndex((s) => s.role === skip),
      1,
    );
  }
  if (
    !requested.length &&
    choices.length > 2 &&
    !withinBudget(question, routineTotal(choices))
  ) {
    const optional = choices.findIndex(
      (s) => s.role === "Treat" || s.role === "Prep",
    );
    if (optional >= 0) choices.splice(optional, 1);
  }
  if (
    choices.length < 2 ||
    choices.length > 5 ||
    !withinBudget(question, routineTotal(choices)) ||
    (requested.length > 1 && requested.length !== choices.length)
  )
    return {
      text: "I can’t put together a full routine that matches from the available products. Would you like to try one product?",
      choices: ["Find a product"],
    };
  return routineReply(
    "Here’s the order I’d use. You can tell me about any concerns and I’ll review each step.",
    choices,
  );
}

export function requestedProduct(question: string, options: Product[]) {
  const role = roles.find((r) => types[r]!.test(question));
  const category =
    role &&
    (["Base", "Cheeks", "Lips", "Eyes"].includes(role)
      ? "Makeup"
      : ["Wash", "Condition"].includes(role) || /hair/i.test(question)
        ? "Haircare"
        : "Skincare");
  return (
    role &&
    options.find(
      (p) =>
        (category === "Skincare" ? isSkincare(p) : p.category === category) &&
        roleOf(p) === role,
    )
  );
}
