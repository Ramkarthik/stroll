import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Footprints,
  MessageCircle,
  Mic,
  Minus,
  Plus,
  ShoppingBag,
  Square,
  ListOrdered,
  X,
} from "lucide-react";
import { assist, greet, type Advisor, type Turn } from "./store/advisor";
import {
  readSession,
  resolveSteps,
  saveSession,
  shoppingConcerns,
  stepRefs,
  updateConcerns,
  type AdvisorSession,
  type Step,
} from "./store/advisorSession";
import { conflict, routineTotal } from "./store/routines";
import type { Product, Section } from "./store/layout";
import { variantDetails, type Storefront } from "./store/catalog";
import type { useCart } from "./useCart";
import { chatCheckout, routineAdditions } from "./store/cart";
import { useVoice } from "./useVoice";
import "./conversation.css";

interface Props {
  store: Storefront;
  cart: ReturnType<typeof useCart>;
  name: Advisor;
  product?: Product;
  close: () => void;
  speak: (product?: Product) => void;
  visit: (section: Section, product?: Product) => void;
}

function ChatProduct({
  store,
  cart,
  product,
  step,
}: Pick<Props, "store" | "cart"> & { product: Product; step?: string }) {
  const item = store.products.find((p) => p.id === product.id);
  const variant = item?.variants?.find((v) => v.id === product.variantId);
  if (!item || (item.variants && !variant?.available))
    return <small className="chat-product">{product.name} · Unavailable</small>;

  const { image, price, size } = variant ? variantDetails(item, variant) : item;
  const quantity =
    cart.lines.find(
      (line) =>
        line.shopifyProductId === item.id &&
        line.shopifyVariantId === variant?.id,
    )?.quantity ?? 0;
  const checkout =
    !step &&
    chatCheckout(store, cart.lines, [
      { productId: item.id, variantId: variant?.id },
    ]);
  const update = (delta: number) =>
    variant && cart.update(item.id, variant.id, delta);
  return (
    <div
      className={checkout ? "chat-product purchasable" : "chat-product"}
      role="group"
      aria-label={item.name + " " + size}
    >
      {image && <img src={image} alt="" />}
      <div className="chat-product-info">
        {step && <span className="step-label">{step}</span>}
        <strong>{item.name}</strong>
        {size !== "Standard" && size + " · "}
        {store.currencySymbol ?? "$"}
        {price}
      </div>
      {store.cartEndpoint && variant && (
        <div className={checkout ? "chat-actions" : undefined}>
          {quantity ? (
            <div className="chat-quantity">
              <button
                aria-label={"Remove one " + item.name}
                onClick={() => update(-1)}
              >
                <Minus />
              </button>
              <span>
                {quantity}
                {!step && " in cart"}
              </span>
              <button
                aria-label={"Add one " + item.name}
                onClick={() => update(1)}
              >
                <Plus />
              </button>
            </div>
          ) : (
            <button
              className="chat-add"
              aria-label={step ? "Add " + item.name + " to cart" : undefined}
              onClick={() => update(1)}
            >
              <ShoppingBag /> {step ? "Add" : "Add to cart"}
            </button>
          )}
          {checkout && (
            <a className="chat-checkout" href={checkout.url} rel="noreferrer">
              Buy
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function Routine({
  store,
  cart,
  steps,
}: Pick<Props, "store" | "cart"> & { steps: Step[] }) {
  const refs = stepRefs(steps);
  const current = resolveSteps(store, refs);
  const additions = current && routineAdditions(cart.lines, refs);
  const complete = additions?.length === 0;
  const checkout = current && chatCheckout(store, cart.lines, refs);
  return (
    <section className="routine" aria-label="Your routine">
      <div className="routine-title">
        <ListOrdered />
        <h3>Your routine</h3>
        {current && (
          <span>
            {store.currencySymbol ?? "$"}
            {checkout?.total ?? routineTotal(current)} total
          </span>
        )}
      </div>
      {store.cartEndpoint && (
        <div className="chat-actions">
          <button
            type="button"
            className="chat-add routine-add"
            aria-live="polite"
            disabled={!additions?.length}
            onClick={() => additions?.length && cart.addItems(additions)}
          >
            {complete ? <Check /> : <ShoppingBag />}
            {!additions
              ? "Some items unavailable"
              : complete
                ? "All items in cart"
                : additions.length === steps.length
                  ? "Add all to cart"
                  : additions.length === 1
                    ? "Add last item to cart"
                    : `Add ${additions.length} remaining items`}
          </button>
          {checkout && (
            <a className="chat-checkout" href={checkout.url} rel="noreferrer">
              Checkout
            </a>
          )}
        </div>
      )}
      <ol>
        {steps.map(({ role, product }, index) => (
          <li key={role}>
            <ChatProduct
              store={store}
              cart={cart}
              product={product}
              step={`${index + 1} · ${role}`}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Conversation({
  store,
  cart,
  name,
  product,
  close,
  speak,
  visit,
}: Props) {
  const [initialProduct] = useState(product);
  const [session, setSession] = useState(() => readSession(store));
  const [turns, setTurns] = useState<Turn[]>(() => [
    {
      reply: {
        ...greet(name, product, store),
        routine:
          !product &&
          session.routine.length &&
          !session.routine.some((s) => conflict(s.product, session.concerns))
            ? session.routine
            : undefined,
      },
    },
  ]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const thread = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const last = turns[turns.length - 1].reply;
  const voice = useVoice(store.voice, name, (question) => send(question, true));
  useEffect(() => {
    const el = thread.current!;
    const response = el.lastElementChild?.querySelector(".response");
    if (!pending && last.routine?.length && response)
      el.scrollTop +=
        response.getBoundingClientRect().top -
        el.getBoundingClientRect().top -
        8;
    else el.scrollTop = el.scrollHeight;
  }, [pending, turns, last]);
  useEffect(() => {
    if (turns.length > 1) speak(last.product ?? last.routine?.[0]?.product);
  }, [speak, last, turns.length]);
  function remember(next: AdvisorSession) {
    setSession(next);
    saveSession(store, next);
  }
  function clearMemory() {
    voice.cancel();
    remember({ concerns: [], routine: [] });
    setTurns([{ reply: greet(name, initialProduct, store) }]);
    speak(initialProduct);
  }
  async function send(message: string, spoken = false) {
    const question = message.trim();
    if (pending || !question) return;
    setPending(question);
    if (!spoken) {
      voice.cancel();
      setInput("");
      if (window.matchMedia("(pointer:fine)").matches) field.current?.focus();
    }
    const concerns = updateConcerns(session.concerns, question);
    remember({ ...session, concerns });
    const reply = await assist(
      question,
      name,
      last,
      store,
      turns,
      session,
      spoken,
    );
    if (!thread.current) return;
    if (reply.routine) remember({ concerns, routine: reply.routine });
    setTurns((t) => [...t, { question, reply }]);
    setPending("");
    return reply;
  }
  return (
    <div className="conversation">
      <div className="advisor-heading">
        <div className="chat-mark">
          <MessageCircle />
        </div>
        <div>
          <h2>{name}</h2>
          <span>
            {store.askAdvisor
              ? "AI advisor · Avoid personal details"
              : "Beauty advisor · Scripted demo"}
          </span>
        </div>
        <button className="icon" aria-label="End conversation" onClick={close}>
          <X />
        </button>
      </div>
      {(session.concerns.length > 0 || session.routine.length > 0) && (
        <div className="advisor-memory">
          <span>
            This tab · {session.concerns.join(", ") || "Routine saved"}
          </span>
          <button
            disabled={!!pending}
            onClick={clearMemory}
            aria-label="Clear chat, concerns and routine"
          >
            Clear chat &amp; memory
          </button>
        </div>
      )}
      <div
        className="thread"
        ref={thread}
        role="log"
        aria-label="Conversation"
        aria-live="polite"
      >
        {turns.map(({ question, reply }, i) => (
          <div key={i}>
            {question && <p className="question">{question}</p>}
            <p className="response">
              {reply.fallback && <small>AI unavailable · Catalog help</small>}
              {(reply.product || reply.routine) && !!reply.concerns?.length && (
                <small>Keeping in mind · {reply.concerns.join(", ")}</small>
              )}
              {reply.text}
              {reply.changes?.map((change) => (
                <strong className="routine-change" key={change}>
                  {change}
                </strong>
              ))}
              {(reply.product || reply.routine) &&
                reply.concerns &&
                shoppingConcerns(reply.concerns).length <
                  reply.concerns.length && (
                  <span className="condition-note">
                    I can’t verify personal safety. Please check with your
                    doctor before use.
                  </span>
                )}
            </p>
            {!!reply.routine?.length && (
              <Routine store={store} cart={cart} steps={reply.routine} />
            )}
            {reply.product && store.cartEndpoint && (
              <ChatProduct store={store} cart={cart} product={reply.product} />
            )}
            {reply.section &&
              (!reply.product ||
                !store.cartEndpoint ||
                /\b(where|directions?|walk|take me|lead me|location|aisle)\b/i.test(
                  question ?? "",
                )) && (
                <button
                  className="direction"
                  onClick={() => visit(reply.section!, reply.product)}
                >
                  <Footprints />
                  <span>
                    {reply.product && !store.cartEndpoint && (
                      <strong>
                        {reply.product.name} · {store.currencySymbol ?? "$"}
                        {reply.product.price}
                      </strong>
                    )}
                    Walk to {reply.section}
                  </span>
                </button>
              )}
          </div>
        ))}
        {pending && (
          <>
            <p className="question">{pending}</p>
            <p className="response waiting">{name} is typing…</p>
          </>
        )}
      </div>
      <div className="replies">
        {last.product && store.brand === "STILLWEATHER" && (
          <button
            type="button"
            disabled={!!pending}
            onClick={() => void send("Build a routine around this product")}
          >
            Build a routine around this
          </button>
        )}
        {last.choices.map((choice) => (
          <button
            key={choice}
            disabled={!!pending}
            onClick={() => void send(choice)}
          >
            {choice}
          </button>
        ))}
      </div>
      <div className="voice-status" role="status">
        {voice.label}
        {voice.label &&
          (voice.recording || voice.speaking || voice.mic.disabled) && (
            <button type="button" onClick={() => voice.cancel()}>
              {voice.speaking ? "Stop audio" : "Cancel"}
            </button>
          )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <input
          ref={field}
          maxLength={240}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label={"Message " + name}
          placeholder={
            store.voice
              ? "Type, tap or hold the mic…"
              : "Ask " + name + " a question…"
          }
          autoComplete="off"
        />
        {store.voice && (
          <button
            type="button"
            className="mic"
            aria-label={
              voice.recording
                ? "Stop and send voice message"
                : "Tap or hold to talk"
            }
            title={
              voice.recording
                ? "Stop and send"
                : "Tap to start and stop, or hold to talk"
            }
            aria-pressed={voice.recording}
            {...voice.mic}
            disabled={!!pending || voice.mic.disabled}
          >
            {voice.recording ? <Square fill="currentColor" /> : <Mic />}
          </button>
        )}
        <button
          className="send"
          disabled={!input.trim() || !!pending}
          aria-label="Send message"
        >
          <ArrowUp />
        </button>
      </form>
      <small className="chat-hint">
        Allergies or skin concerns? Check with your doctor before use.
      </small>
    </div>
  );
}
