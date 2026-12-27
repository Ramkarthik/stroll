import { aroundProduct, skincarePlan } from "../../convex/lib/skincare.ts";
import { demo, collection, type Storefront } from "./catalog.ts";
import type { Product, Section } from "./layout.ts";
import { guard, medical, withinBudget } from "../../convex/lib/shopping.ts";

import {
  availableProduct,
  resolveSteps,
  shoppingConcerns,
  stepRefs,
  updateConcerns,
  type AdvisorSession,
  type Step,
} from "./advisorSession.ts";
import {
  conflict,
  localRoutine,
  picksFor,
  requestedProduct,
  requestKind,
  routineReply,
  routineTotal,
} from "./routines.ts";

export const advisors = ["Aisha", "Kenji"] as const;
export type Advisor = (typeof advisors)[number];

export interface Chat {
  name: Advisor;
  product?: Product;
}

export interface Reply {
  text: string;
  spoken?: string;
  choices: string[];
  product?: Product;
  section?: Section;
  browsing?: boolean;
  fallback?: boolean;
  routine?: Step[];
  changes?: string[];
  concerns?: string[];
}

export interface Turn {
  question?: string;
  reply: Reply;
}

// Cards are part of the conversation even when the advisor's prose omits names.
function chatHistory(turns: Turn[]) {
  return turns
    .filter(({ question }) => !question || !guard(question))
    .map(({ question, reply }) => {
      const card = (p: Product) => [p.name, p.size].filter(Boolean).join(" · ");
      const text = [
        reply.text,
        ...(reply.changes ?? []),
        ...(reply.product ? [card(reply.product)] : []),
        ...(reply.routine ?? []).map(
          ({ role, product }) => role + ": " + card(product),
        ),
      ].join("\n");
      return { question, reply: text };
    });
}

const welcome = [
  "Build a routine",
  "Help me choose",
  "Find a product",
  "I'm buying a gift",
];
const picks: Partial<Record<Section, string>> = {
  Fragrance: "muse",
  Skincare: "milk",
  Makeup: "peony",
  Haircare: "wash",
};
const aliases: Record<string, string> = {
  cleanser: "milk",
  essence: "rose",
  serum: "dew",
  moisturizer: "cream",
  "face cream": "cream",
  blush: "clay",
  tint: "pearl",
  shampoo: "wash",
  conditioner: "silk",
  "hair oil": "shine",
  "hair mask": "mask",
  lipstick: "peony",
  fig: "fig",
  soleil: "sol",
};
const price = "How much is it?";
const details = "Tell me more";
const alternative = "Another option";

// The chat passes the full tab session even across a detour to another product.
function context(question: string, previous: Reply, session?: AdvisorSession) {
  const concerns = updateConcerns(
    session?.concerns ?? previous.concerns ?? [],
    question,
  );
  const routine = session?.routine ?? previous.routine ?? [];
  const mentioned = updateConcerns([], question).length > 0;
  const kind = requestKind(question, { concerns, routine }, mentioned);
  return { concerns, routine, kind, mentioned };
}

type Context = ReturnType<typeof context>;

function guardedReply(text: string, ctx: Context, store: Storefront): Reply {
  // Apply explicit shopping exclusions locally even if the same message
  // discloses an allergy. Never make a personal safety assessment.
  if (
    text === medical &&
    ctx.routine.length &&
    ctx.routine.some((s) => conflict(s.product, ctx.concerns))
  ) {
    const edit = localRoutine("", store, ctx, true);
    return { ...edit, text, concerns: ctx.concerns };
  }
  return { text, choices: welcome, concerns: ctx.concerns };
}

export async function assist(
  question: string,
  advisor: Advisor,
  previous: Reply,
  store: Storefront,
  turns: Turn[] = [],
  session?: AdvisorSession,
  voice = false,
): Promise<Reply> {
  // A text-only follow-up can separate "this product" from its card.
  if (!previous.product && !previous.routine && aroundProduct(question)) {
    for (let i = turns.length - 1; i >= 0; i--) {
      const reply = turns[i].reply;
      if (reply.routine) break;
      if (reply.product) {
        previous = { ...previous, product: reply.product };
        break;
      }
    }
  }
  const ctx = context(question, previous, session);
  const blocked = guard(question);
  if (blocked) return guardedReply(blocked, ctx, store);
  const query = normalize(question);
  const local = () => catalogReply(question, previous, store, ctx);
  if (
    !store.askAdvisor ||
    /^(help me choose|find a product|im buying a gift|hi|hello|hey|good morning|good evening|thanks|thank you|bye|goodbye)$/.test(
      query,
    ) ||
    (previous.browsing &&
      store.categories.some((s) => normalize(s) === query)) ||
    (previous.product && query === normalize(price))
  )
    return { ...local(), concerns: ctx.concerns };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const concerns = shoppingConcerns(ctx.concerns);
  try {
    const result = await Promise.race([
      store.askAdvisor({
        advisor,
        question,
        ...(voice && { voice }),
        ...(store.campaign && {
          featuredIds: store.products
            .filter((p) => p.featured)
            .map((p) => p.id),
        }),
        productId: previous.product?.id,
        variantId: previous.product?.variantId,
        history: chatHistory(turns),
        ...(concerns.length && { concerns }),
        ...(ctx.routine.length && { routine: stepRefs(ctx.routine) }),
      }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 26000);
      }),
    ]);
    if (result) {
      const memory = { concerns: ctx.concerns };
      const summary = voice && result.spoken ? { spoken: result.spoken } : {};
      if (result.routine) {
        const steps = resolveSteps(store, result.routine);
        const plan =
          store.brand === "STILLWEATHER" && ctx.kind === "routine"
            ? skincarePlan(
                { question, productId: previous.product?.id, concerns },
                store.products,
              )
            : undefined;
        if (
          !steps ||
          (plan?.anchor &&
            !steps.some((s) => s.product.id === plan.anchor?.id)) ||
          (!result.revised && steps.length < 2) ||
          steps.some((s) => conflict(s.product, ctx.concerns)) ||
          !withinBudget(question, routineTotal(steps)) ||
          (ctx.kind === "revise" && !result.revised)
        )
          return { ...local(), ...memory };
        return {
          ...routineReply(
            result.text,
            steps,
            result.revised ? ctx.routine : undefined,
          ),
          ...summary,
          ...memory,
        };
      }
      if (!result.productId) {
        if (
          result.text !== medical &&
          ((ctx.kind === "revise" && ctx.mentioned) ||
            /^build a (new )?routine$/.test(query) ||
            ctx.kind === "routine")
        )
          return { ...local(), ...memory };
        return { text: result.text, choices: welcome, ...summary, ...memory };
      }
      const product = availableProduct(
        store,
        result.productId,
        result.variantId,
      );
      if (!product)
        return {
          text: "That option is unavailable. Would you like to explore a collection?",
          choices: store.categories,
          ...memory,
        };
      if (ctx.kind !== "product" || conflict(product, ctx.concerns))
        return { ...local(), ...memory };
      return { ...about(product, result.text), ...summary, ...memory };
    }
  } catch {
    // A disconnected storefront can still answer from its local catalog.
  } finally {
    clearTimeout(timer);
  }
  return { ...local(), concerns: ctx.concerns, fallback: true };
}

function about(
  product: Product,
  text: string,
  choices = [price, details, alternative],
): Reply {
  const section = product.featured ? "Featured" : (product.category as Section);
  return {
    text,
    product,
    section,
    choices,
  };
}

export function greet(name: Advisor, product?: Product, store = demo): Reply {
  if (product)
    return about(
      product,
      `Hi, I’m ${name}. What would you like to know about ${product.name}?`,
    );
  return {
    text: `Welcome to ${store.name}! I’m ${name}. What can I help you find today?`,
    choices: welcome,
  };
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function matchProduct(query: string, catalog: Product[]) {
  const phrase = " " + query + " ";
  const exact = catalog.find((p) =>
    phrase.includes(" " + normalize(p.name) + " "),
  );
  if (exact) return exact;
  const alias = Object.keys(aliases).find((key) =>
    phrase.includes(" " + key + " "),
  );
  return alias ? catalog.find((p) => p.id === aliases[alias]) : undefined;
}

function matchCategory(query: string): Section | undefined {
  if (/\b(fragrances?|perfumes?|scent|cologne)\b/.test(query))
    return "Fragrance";
  if (/\b(skin ?care|skin)\b/.test(query)) return "Skincare";
  if (/\b(hair ?care|hair)\b/.test(query)) return "Haircare";
  if (/\b(make ?up|cosmetics)\b/.test(query)) return "Makeup";
}

function matchScent(query: string) {
  if (/\b(floral|roses?)\b/.test(query)) return "muse";
  if (/\b(fresh|green)\b/.test(query)) return "fig";
  if (/\b(warm|golden)\b/.test(query)) return "sol";
  if (/\b(woody|rich)\b/.test(query)) return "noir";
}

function browse(section: Section, store: Storefront): Reply {
  return {
    text: `You’ll find these at the ${section} table. Which one would you like to see?`,
    section,
    choices: collection(store, section).map((p) => p.name),
  };
}

function recommend(product: Product, alternativePick = false): Reply {
  const intro = alternativePick
    ? `How about ${product.name}?`
    : `I’d start with ${product.name}.`;
  const [summary, usage] = product.description.split(". ");
  const text = usage ? summary + "." : summary;
  return about(product, `${intro} ${text}`, [
    price,
    usage ? details : "Anything cheaper?",
    alternative,
  ]);
}

function suggest(
  store: Storefront,
  section: Section | undefined,
  scent: string | undefined,
  budget?: RegExpMatchArray,
  product?: Product,
): Reply {
  if (section && section !== "Fragrance") scent = undefined;
  const categories = store.categories;
  const options = collection(store, section).filter(
    (p) => !p.variants || p.variants.some((v) => v.available),
  );
  const matches = budget
    ? options.filter((p) =>
        budget[1] === "up to"
          ? p.price <= Number(budget[2])
          : p.price < Number(budget[2]),
      )
    : options;
  if (product && !matches.includes(product))
    return {
      text: `${product.name} costs ${store.currencySymbol ?? "$"}${product.price}, which is outside that budget. Could I help you find another option?`,
      choices: ["Help me choose", "Find a product"],
    };
  const favorite = product?.id ?? scent ?? (section && picks[section]);
  const pick = matches.find((p) => p.id === favorite) ?? matches[0];
  if (!pick)
    return {
      text: `We don’t have anything${section ? " in " + section : ""} within that budget. Would another collection work?`,
      choices: categories,
    };
  if (scent && pick.id !== favorite)
    return about(
      pick,
      `That scent is outside your budget. Would you like to try ${pick.name} instead? ${pick.description}`,
    );
  return recommend(pick);
}

export function answer(input: string, previous: Reply, store = demo): Reply {
  const ctx = context(input, previous);
  const blocked = guard(input);
  if (blocked) return guardedReply(blocked, ctx, store);
  const result = catalogReply(input, previous, store, ctx);
  return { ...result, concerns: ctx.concerns };
}

function catalogReply(
  input: string,
  previous: Reply,
  store: Storefront,
  ctx: Context,
): Reply {
  const { kind, concerns, mentioned } = ctx;
  if (kind !== "product")
    return localRoutine(input, store, ctx, kind === "revise", previous.product);
  const categories = store.categories;
  const query = normalize(input);
  const product = matchProduct(query, store.products);
  const matched =
    categories.find((s) => query === normalize(s)) ?? matchCategory(query);
  const category =
    matched && categories.includes(matched) ? matched : undefined;
  const current = product ?? (!category ? previous.product : undefined);
  const section =
    (product?.category as Section | undefined) ?? category ?? previous.section;
  if (
    concerns.length &&
    !/^(how much is it|tell me more|where|find a product|help me choose|im buying a gift|hi|hello|thanks|thank you)\b/.test(
      query,
    ) &&
    !(previous.browsing && category)
  ) {
    const options = picksFor(store, concerns, input);
    const exact = product && query.includes(normalize(product.name));
    const pick = exact
      ? options.find((p) => p.id === product.id)
      : requestedProduct(input, options);
    if (pick) return recommend(pick);
    if (product || requestedProduct(input, store.products))
      return {
        text: "I couldn’t find a match for that item with your preferences.",
        choices: welcome,
      };
    if (
      mentioned &&
      !/\b(recommend|suggest|need|want|what|choose|looking)\b/.test(query)
    )
      return {
        text: "I’ll keep that in mind for this tab. Would you like one product or a routine?",
        choices: ["Build a routine", "Recommend one product"],
      };
    if (
      !category &&
      /\b(recommend|suggest|one product|something)\b/.test(query)
    ) {
      const pick = options.find((p) => p.category === "Skincare");
      if (pick) return recommend(pick);
    }
    store = { ...store, products: options };
  }
  if (
    !product &&
    !previous.browsing &&
    !concerns.length &&
    /\b(a|an|one|recommend|suggest|looking for|want|need)\b/.test(query)
  ) {
    const item = requestedProduct(input, picksFor(store, concerns, input));
    if (item) return recommend(item);
  }
  if (query === "find a product") {
    return {
      text: "Tell me the product name or choose a section and I’ll point you there.",
      choices: categories,
      browsing: true,
    };
  }
  if (query === "help me choose") {
    return {
      text: "Of course. Which collection would you like to explore?",
      choices: categories,
    };
  }
  if (/^(thank you|thanks|bye|goodbye)\b/.test(query))
    return {
      text: "You’re very welcome. Enjoy your stroll!",
      choices: welcome,
    };
  if (/^(hi|hello|hey|good morning|good evening)$/.test(query))
    return {
      text: "Hello! Can I show you something from our collections?",
      choices: welcome,
    };
  const budget = input
    .toLowerCase()
    .match(/\b(under|below|up to)\s*\$?\s*(\d+(?:\.\d+)?)/);
  const scent = categories.includes("Fragrance")
    ? matchScent(query)
    : undefined;
  if (budget)
    return suggest(
      store,
      product || category || !scent ? section : "Fragrance",
      scent,
      budget,
      product,
    );
  const locating =
    /\b(where|find|location|directions|aisle|show me|take me)\b/.test(query);
  const reference = /\b(it|that|this|one)\b/.test(query);
  if (locating && (product || reference) && current) {
    return about(
      current,
      `${current.name} is at the ${current.featured ? "Featured" : current.category} table. Shall we head over?`,
    );
  }
  if (category && !product && (locating || previous.browsing))
    return browse(category, store);
  if (current?.info) {
    const faq = current.info.faqs.find(
      (pair) => normalize(pair.question) === query,
    );
    if (faq) return about(current, faq.answer);
    if (/\bingredients?\b/.test(query) && current.info.ingredients)
      return about(current, current.info.ingredients);
    if (/\b(use|apply)\b/.test(query) && current.info.howToUse)
      return about(current, current.info.howToUse);
  }
  if (current && /\b(cost|price|how much|size|how big)\b/.test(query)) {
    return about(
      current,
      `${current.name} is ${store.currencySymbol ?? "$"}${current.price} for ${current.size}.`,
      [details, alternative, "Find a product"],
    );
  }
  if (
    current &&
    /\b(another|alternative|cheaper|less expensive)\b/.test(query)
  ) {
    const options = collection(store, current.category as Section);
    const next = /cheaper|less expensive/.test(query)
      ? options
          .filter((p) => p.price < current.price)
          .sort((a, b) => a.price - b.price)[0]
      : options[
          (options.findIndex((p) => p.id === current.id) + 1) % options.length
        ];
    if (!next)
      return about(
        current,
        `${current.name} is our lowest-priced option in ${current.category}.`,
        [details, alternative, "Help me choose"],
      );
    return recommend(next, true);
  }
  if (
    current &&
    (product ||
      /\b(tell me more|use|ingredients|smell|notes|describe|details|apply|finish)\b/.test(
        query,
      ))
  ) {
    return about(
      current,
      `${current.name} · ${current.size}. ${current.description}`,
      [price, alternative, "Find a product"],
    );
  }
  if (category || scent) return suggest(store, category ?? "Fragrance", scent);
  if (/\bgift\b/.test(query)) {
    if (!categories.includes("Fragrance"))
      return { text: "Which collection would they like?", choices: categories };
    return {
      text: "I’d love to help. What kind of scent do they like?",
      choices: [
        "Floral",
        "Fresh and green",
        "Warm and golden",
        "Rich and woody",
      ],
    };
  }
  if (
    locating ||
    /\b(carry|stock|do you have|sell|looking for|i want)\b/.test(query)
  ) {
    return {
      text: "I can’t find that item in our catalog. Would you like to see something from one of these collections?",
      choices: categories,
      browsing: true,
    };
  }
  if (/\b(recommend|suggest|choose)\b/.test(query))
    return { text: "Which collection interests you?", choices: categories };
  return {
    text: `I can help with ${store.name} products, prices and directions. Try a product name or choose a question below.`,
    choices: welcome,
  };
}
