import { demo, collection, type Storefront } from "./catalog.ts";
import type { Product, Section } from "./layout.ts";

export const advisors = ["Aisha", "Kenji"] as const;
export type Advisor = (typeof advisors)[number];

export interface Reply {
  text: string;
  choices: string[];
  product?: Product;
  section?: Section;
  browsing?: boolean;
}

const welcome = ["Help me choose", "Find a product", "I'm buying a gift"];
const caution =
  "For allergies or skin concerns, please check with your doctor before use.";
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

function about(
  product: Product,
  text: string,
  choices = [price, details, alternative],
): Reply {
  const section = product.category as Section;
  return {
    text: section === "Skincare" ? text + " " + caution : text,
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
  if (/\b(wellness|supplements?|elixirs?)\b/.test(query)) return "Wellness";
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
      text: `${product.name} costs $${product.price}, which is outside that budget. Could I help you find another option?`,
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
  const categories = store.categories;
  const query = normalize(input);
  const product = matchProduct(query, store.products);
  const matched = matchCategory(query);
  const category =
    matched && categories.includes(matched) ? matched : undefined;
  const current = product ?? (!category ? previous.product : undefined);
  const section =
    (product?.category as Section | undefined) ?? category ?? previous.section;
  if (
    /\b(allerg\w*|sensitive|rash|acne|eczema|pregnan\w*|irritation|safe|reaction|doctor|medical)\b/.test(
      query,
    )
  ) {
    return {
      text: `I can share the product description, but I can’t confirm whether it’s safe for you. ${caution}`,
      product: current,
      section,
      choices: current ? [details, "Find a product"] : welcome,
    };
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
      `${current.name} is at the ${current.category} table. Shall we head over?`,
    );
  }
  if (category && !product && (locating || previous.browsing))
    return browse(category, store);
  if (current && /\b(cost|price|how much|size|how big)\b/.test(query)) {
    return about(
      current,
      `${current.name} is $${current.price} for ${current.size}.`,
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
