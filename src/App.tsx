import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  Droplets,
  Flower2,
  Grid2X2,
  Brush,
  MapPin,
  MessageCircle,
  Maximize,
  Minus,
  MousePointer2,
  Move3d,
  Map,
  Eye,
  Footprints,
  Plus,
  Search,
  SprayCan,
  UserRound,
  X,
} from "lucide-react";
import Conversation from "./Conversation";
import { advisors, type Advisor } from "./store/advisor";
import catalog from "./catalog.json";
import {
  sections,
  type Avatar,
  type Product,
  type Section,
} from "./store/layout";
import type { Controls, View } from "./store/World";
const World = lazy(() => import("./store/World"));

const icons = {
  Skincare: Droplets,
  Makeup: Brush,
  Haircare: Flower2,
  Fragrance: SprayCan,
};
const avatars: Avatar[] = ["Male", "Female", "Prefer not to say"];
type Panel = "products" | "avatar" | "help";

function Dialog({
  title,
  close,
  children,
  conversation,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  conversation?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const chatting = !!conversation;
  useEffect(() => {
    ref.current
      ?.querySelector<HTMLButtonElement>(
        chatting ? ".advisor-heading button" : ".panel-title button",
      )
      ?.focus({ preventScroll: true });
  }, [chatting]);
  return (
    <dialog
      className={chatting ? "chat-dialog" : undefined}
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      {conversation}
      <div className="content" hidden={chatting}>
        <div className="panel-title">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function Pack({ product: p }: { product: Product }) {
  return (
    <div
      className={"photo " + (p.shape === "bottle" ? "toner" : p.shape)}
      aria-hidden="true"
    >
      <div
        className="bottle"
        style={{ backgroundColor: p.shape === "lip" ? "#40282b" : p.color }}
      >
        <div
          className="cap"
          style={p.shape === "lip" ? { backgroundColor: p.color } : undefined}
        />
        <span>LUMIÈRE</span>
      </div>
    </div>
  );
}

function Products({
  category,
  setCategory,
  visit,
  ask,
  initial,
}: {
  category?: Section;
  initial?: Product;
  setCategory: (s?: Section) => void;
  visit?: (s: Section) => void;
  ask?: (product: Product) => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, select] = useState<Product | undefined>(initial);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.closest("dialog, .fallback")?.scrollTo(0, 0);
  }, [selected]);
  const products = catalog.filter(
    (p) =>
      (!category || category === p.category) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (selected)
    return (
      <>
        <div ref={top} />
        <button className="back" onClick={() => select(undefined)}>
          <ArrowLeft />
          Back to {category ?? "products"}
        </button>
        <Pack product={selected} />
        <div className="eyebrow">
          {selected.category} · {selected.size}
        </div>
        <div className="detail">
          <h3>{selected.name}</h3>
          <strong>${selected.price}</strong>
        </div>
        <p>{selected.description}</p>
        {ask && (
          <button className="surface ask" onClick={() => ask(selected)}>
            <MessageCircle />
            Ask help
          </button>
        )}
        {visit && (
          <button
            className="primary visit"
            onClick={() => visit(selected.category as Section)}
          >
            Walk to {selected.category}
            <ArrowUpRight />
          </button>
        )}
      </>
    );
  return (
    <>
      <label className="search">
        <Search />
        <input
          type="search"
          placeholder="Search products"
          aria-label="Search products"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="categories">
        {[undefined, ...sections.map((s) => s.name)].map((s) => (
          <button
            key={s ?? "all"}
            aria-pressed={category === s}
            onClick={() => setCategory(s)}
          >
            {s ?? "All"}
          </button>
        ))}
      </div>
      {visit && category && (
        <button className="back" onClick={() => visit(category)}>
          <MapPin />
          Walk to {category}
          <ChevronRight />
        </button>
      )}
      <div className="grid">
        {products.map((p) => (
          <button className="product" onClick={() => select(p)} key={p.id}>
            <Pack product={p} />
            <strong>{p.name}</strong>
            <span>
              ${p.price} · {p.size}
            </span>
          </button>
        ))}
      </div>
      {!products.length && (
        <p>No products found. Try another name or category.</p>
      )}
    </>
  );
}

function CatalogFallback() {
  const [category, setCategory] = useState<Section>();
  return (
    <main className="fallback">
      <div className="content">
        <h1>
          <img src="/stroll.svg" alt="" />
          Stroll
        </h1>
        <p>
          The 3D store couldn’t load. You can still browse Lumière Beauty here.
        </p>
        <Products category={category} setCategory={setCategory} />
      </div>
    </main>
  );
}

export default class App extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <CatalogFallback /> : <Store />;
  }
}

function Store() {
  const [view, setView] = useState<View>("third");
  const controls = useRef<Controls>(null);
  const labels = useRef<HTMLDivElement>(null);
  const [avatar, setAvatar] = useState<Avatar>("Prefer not to say");
  const [panel, setPanel] = useState<Panel>();
  const [category, setCategory] = useState<Section>();
  const [initial, setInitial] = useState<Product>();
  const browse = useCallback((section?: Section, product?: Product) => {
    setInitial(product);
    setCategory(section);
    setPanel("products");
  }, []);
  const signs = useRef<HTMLDivElement>(null);
  const [chat, setChat] = useState<{ name: Advisor; product?: Product }>();
  const talk = useCallback(
    (name: Advisor, product?: Product) => setChat({ name, product }),
    [],
  );
  const ask = (product?: Product) =>
    talk(controls.current?.nearest() ?? "Aisha", product);
  const speak = useCallback(() => controls.current?.speak(), []);
  const close = () => {
    if (chat) setChat(undefined);
    else setPanel(undefined);
  };
  const visit = (s: Section) => {
    setChat(undefined);
    setPanel(undefined);
    controls.current?.visit(s);
  };
  return (
    <main className={view === "map" ? "map" : "immersive"}>
      <Suspense fallback={<div className="loading">Opening Lumière…</div>}>
        <World
          view={view}
          controls={controls}
          labels={labels}
          avatar={avatar}
          browse={browse}
          paused={!!panel || !!chat}
          advisor={chat?.name}
          signs={signs}
          talk={talk}
        />
      </Suspense>
      <div className="advisors" ref={signs}>
        {advisors.map((name) => (
          <button
            key={name}
            aria-label={"Talk to " + name}
            onClick={() => talk(name)}
          >
            <MessageCircle />
            <span>Talk to {name}</span>
          </button>
        ))}
      </div>
      <div className="labels" ref={labels}>
        {sections.map((s) => {
          const Icon = icons[s.name];
          return (
            <button
              className="label"
              key={s.name}
              aria-label={s.name}
              onClick={() => browse(s.name)}
            >
              <Icon />
              <span>{s.name}</span>
            </button>
          );
        })}
        <div className="you">You</div>
      </div>
      <header>
        <div className="identity">
          <h1>
            <img src="/stroll.svg" alt="" />
            Stroll
          </h1>
          <span>
            <MapPin />
            Lumière Beauty
          </span>
        </div>
        <div className="actions">
          <button
            className="surface contact"
            aria-label="Ask a rep"
            title="Ask a rep (E)"
            onClick={() => ask()}
          >
            <MessageCircle />
            <span>Ask a rep</span>
          </button>
          <button
            className="surface"
            aria-label="Products"
            onClick={() => browse()}
          >
            <Grid2X2 />
            <span>Products</span>
          </button>
          <button
            className="primary"
            aria-label="My avatar"
            onClick={() => setPanel("avatar")}
          >
            <UserRound />
            <span>My avatar</span>
          </button>
        </div>
      </header>
      <footer>
        <button
          className="surface icon"
          aria-label="Help"
          onClick={() => setPanel("help")}
        >
          <CircleHelp />
        </button>
        <div className="tips surface">
          <span>
            <MousePointer2 /> <b>Click to walk</b>
          </span>
          <span className="keyboard">
            <i>
              {["W", "A", "S", "D"].map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </i>{" "}
            Move
          </span>
          <span>
            <Move3d />
            {view === "map" ? "Drag to rotate" : "Drag to look"}
          </span>
        </div>
        <div className="view-tools">
          <div className="views surface">
            {(
              [
                ["third", "Third person", Footprints],
                ["first", "First person", Eye],
                ["map", "Store map", Map],
              ] as const
            ).map(([id, name, Icon]) => (
              <button
                key={id}
                aria-label={name}
                title={name}
                aria-pressed={view === id}
                onClick={() => setView(id)}
              >
                <Icon />
                {view === id && (
                  <span>
                    {id === "third"
                      ? "Third person"
                      : id === "first"
                        ? "First person"
                        : "Store map"}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="tools surface">
            <button
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => controls.current?.zoom(-1)}
            >
              <Minus />
            </button>
            <button
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => controls.current?.zoom(1)}
            >
              <Plus />
            </button>
            <button
              aria-label="Reset view"
              title="Reset view"
              onClick={() => controls.current?.reset()}
            >
              <Maximize />
            </button>
          </div>
        </div>
      </footer>
      {(panel || chat) && (
        <Dialog
          conversation={
            chat && (
              <Conversation
                {...chat}
                speak={speak}
                close={close}
                visit={visit}
              />
            )
          }
          title={
            chat
              ? "Talk to " + chat.name
              : panel
                ? {
                    avatar: "My avatar",
                    products: "Products",
                    help: "Exploring the store",
                  }[panel]
                : ""
          }
          close={close}
        >
          {panel === "avatar" && (
            <>
              <p>Choose how you appear in the store.</p>
              {avatars.map((a, i) => (
                <button
                  className="option"
                  key={a}
                  aria-pressed={avatar === a}
                  onClick={() => setAvatar(a)}
                >
                  <span className={"portrait style" + i}>
                    <UserRound />
                  </span>
                  {a}
                  {a === avatar && <Check />}
                </button>
              ))}
              <button className="primary visit" onClick={close}>
                Back to the store
              </button>
            </>
          )}
          {panel === "products" && (
            <Products
              initial={initial}
              category={category}
              setCategory={setCategory}
              visit={visit}
              ask={ask}
            />
          )}
          {panel === "help" && (
            <div className="guide">
              <h3>Walk around</h3>
              <p>
                Click or tap an open spot on the floor. You can also move with
                WASD or the arrow keys. The camera follows your turns. Press A
                or D to turn left or right, S to turn around, and W to continue
                forward. The map stays oriented as you walk.
              </p>
              <h3>See what’s on the shelf</h3>
              <p>
                Select a bottle on a table for details, or a display label to
                browse the collection. Open Products to search the whole store
                and walk to a collection.
              </p>
              <h3>Change your view</h3>
              <p>
                Drag to look around. Use + and − or scroll to zoom. Switch
                between third person, first person and the store map with the
                camera controls.
              </p>
              <h3>Meet the team</h3>
              <p>
                Select a speech bubble or press E to talk to a beauty advisor.
                You can also choose Ask help on a product. Replies are scripted.
                Checkout is unavailable in this preview.
              </p>
            </div>
          )}
        </Dialog>
      )}
    </main>
  );
}
