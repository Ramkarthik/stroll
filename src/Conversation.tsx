import { useEffect, useRef, useState } from "react";
import { ArrowUp, Footprints, MessageCircle, X } from "lucide-react";
import { answer, greet, type Advisor, type Reply } from "./store/advisor";
import type { Product, Section } from "./store/layout";
import type { Storefront } from "./store/catalog";
import "./conversation.css";

interface Props {
  store: Storefront;
  name: Advisor;
  product?: Product;
  close: () => void;
  speak: () => void;
  visit: (section: Section, product?: Product) => void;
}

interface Turn {
  question?: string;
  reply: Reply;
}

export default function Conversation({
  store,
  name,
  product,
  close,
  speak,
  visit,
}: Props) {
  const [turns, setTurns] = useState<Turn[]>(() => [
    { reply: greet(name, product, store) },
  ]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const thread = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const last = turns[turns.length - 1].reply;
  useEffect(() => {
    const el = thread.current!;
    el.scrollTop = el.scrollHeight;
  }, [pending, turns]);
  useEffect(() => {
    speak();
  }, [speak, turns]);
  useEffect(() => {
    if (!pending) return;
    const id = window.setTimeout(() => {
      const reply = answer(pending, last, store);
      setTurns((t) => [...t, { question: pending, reply }]);
      setPending("");
    }, 480);
    return () => clearTimeout(id);
  }, [pending, last, store]);
  function send(message: string) {
    if (pending || !message.trim()) return;
    setPending(message.trim());
    setInput("");
    if (window.matchMedia("(pointer:fine)").matches) field.current?.focus();
  }
  return (
    <div className="conversation">
      <div className="advisor-heading">
        <div className="chat-mark">
          <MessageCircle />
        </div>
        <div>
          <h2>{name}</h2>
          <span>Beauty advisor · Scripted demo</span>
        </div>
        <button className="icon" aria-label="End conversation" onClick={close}>
          <X />
        </button>
      </div>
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
            <p className="response">{reply.text}</p>
            {reply.section && (
              <button
                className="direction"
                onClick={() => visit(reply.section!, reply.product)}
              >
                <Footprints />
                <span>
                  {reply.product && (
                    <strong>
                      {reply.product.name} · ${reply.product.price}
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
        {last.choices.map((choice) => (
          <button
            key={choice}
            disabled={!!pending}
            onClick={() => send(choice)}
          >
            {choice}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          ref={field}
          maxLength={240}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label={"Message " + name}
          placeholder={"Ask " + name + " a question…"}
          autoComplete="off"
        />
        <button
          className="send"
          disabled={!input.trim() || !!pending}
          aria-label="Send message"
        >
          <ArrowUp />
        </button>
      </form>
    </div>
  );
}
