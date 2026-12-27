import { visitUrl } from "./store/storeUrl";
import { useAction, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import CampaignStudio from "./CampaignStudio";
import {
  radiance,
  campaignStore,
  readCampaign,
  interlude,
} from "./store/campaign";
import { SharedVisit, SharePanel } from "./SharedVisit";
import { useCart } from "./useCart";
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useMemo,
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
  ShoppingBag,
  Share2,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import Conversation from "./Conversation";
import { advisors, type Advisor, type Chat } from "./store/advisor";
import {
  fromConvex,
  collection,
  displayStock,
  optionName,
  variantDetails,
  viewedProduct,
  type Storefront,
} from "./store/catalog";
import { Cart } from "./Cart";
import { type Avatar, type Product, type Section } from "./store/layout";
import type { Controls, View, Friend } from "./store/World";
const World = lazy(() => import("./store/World"));

const icons = {
  Cleanse: Droplets,
  Serums: SprayCan,
  Moisturize: Flower2,
  "Sun Care": Sparkles,
  Skincare: Droplets,
  Makeup: Brush,
  Haircare: Flower2,
  Featured: Sparkles,
  Fragrance: SprayCan,
};
const avatars: Avatar[] = ["Male", "Female", "Prefer not to say"];
type Panel = "share" | "cart" | "products" | "avatar" | "help";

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
  const [failed, setFailed] = useState("");
  if (p.image && p.image !== failed)
    return (
      <img
        className="photo catalog-photo"
        alt={p.name}
        src={p.image}
        loading="lazy"
        onError={() => setFailed(p.image!)}
      />
    );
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
        <span>
          {p.image?.includes("stillweather-")
            ? "STILLWEATHER"
            : p.variants
              ? "LITTLE INTERLUDE"
              : "LUMIÈRE"}
        </span>
      </div>
    </div>
  );
}

function FriendActivity({
  friends,
  store,
  open,
  self,
}: {
  friends: Friend[];
  store: Storefront;
  open: (product: Product) => void;
  self?: string;
}) {
  const cards = friends.map(({ id, name, viewing }) => {
    const product = viewedProduct(store, viewing);
    if (!product) return self ? <span key={id}>{name}</span> : null;
    return (
      <button className="friend-item" key={id} onClick={() => open(product)}>
        <Pack product={product} />
        <span>
          <small>
            <b>{name}</b> is viewing
          </small>
          <strong>{product.name}</strong>
          <small>
            {store.currencySymbol ?? "$"}
            {product.price}
            {product.size !== "Standard" && " · " + product.size}
          </small>
        </span>
        <ChevronRight aria-hidden="true" />
      </button>
    );
  });
  if (!self && !cards.some(Boolean)) return null;
  return (
    <div className={self ? "visit-names" : "visit-inline"} aria-live="polite">
      {self && <span>{self} (you)</span>}
      {cards}
    </div>
  );
}

function Products({
  store,
  add,
  category,
  setCategory,
  visit,
  ask,
  friends,
  onView,
  initial,
}: {
  store: Storefront;
  add: (product: string, variant: string) => void;
  category?: Section;
  initial?: Product;
  friends?: Friend[];
  onView?: (selection: Friend["viewing"]) => void;
  setCategory: (s?: Section) => void;
  visit?: (s: Section, product?: Product) => void;
  ask?: (product: Product) => void;
}) {
  const [search, setSearch] = useState("");
  const [choice, choose] = useState(initial?.id);
  const [variantId, setVariantId] = useState(initial?.variantId);
  function select(p?: Product) {
    choose(p?.id);
    setVariantId(undefined);
  }
  const item = store.products.find((p) => p.id === choice);
  const variant =
    item?.variants?.find((v) => v.id === variantId) ??
    item?.variants?.find((v) => v.available) ??
    item?.variants?.[0];
  const selected =
    item && variant ? { ...item, ...variantDetails(item, variant) } : item;
  const productId = selected?.id;
  const optionId = variant?.id;
  useEffect(() => {
    if (!onView || !productId) return;
    onView({ productId, variantId: optionId });
    return () => onView(null);
  }, [onView, productId, optionId]);
  const activity = friends && (
    <FriendActivity
      friends={friends}
      store={store}
      open={(p) => {
        setCategory(p.featured ? "Featured" : (p.category as Section));
        setSearch("");
        choose(p.id);
        setVariantId(p.variantId);
      }}
    />
  );
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.closest("dialog, .fallback")?.scrollTo(0, 0);
  }, [choice]);
  const products = collection(store, category).filter((p) =>
    [p.name, p.description.split(".")[0], p.category].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  if (selected)
    return (
      <>
        <div ref={top} />
        {activity}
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
          <strong>
            {store.currencySymbol ?? "$"}
            {selected.price}
          </strong>
        </div>
        {selected.variants && variant && (
          <>
            {selected.variants.length > 1 && (
              <div className="categories">
                {selected.variants.map((v) => (
                  <button
                    key={v.id}
                    aria-pressed={variant.id === v.id}
                    onClick={() => setVariantId(v.id)}
                  >
                    {optionName(v.title)}
                  </button>
                ))}
              </div>
            )}
            <button
              className="primary visit"
              disabled={!variant.available}
              onClick={() => add(selected.id, variant.id)}
            >
              <ShoppingBag />
              {variant.available ? "Add to cart" : "Sold out"}
            </button>
          </>
        )}
        <p>{selected.description}</p>
        {selected.info && (
          <>
            <p>{selected.info.details}</p>
            <details>
              <summary>How to use</summary>
              <p>{selected.info.howToUse}</p>
            </details>
            <details>
              <summary>Ingredients</summary>
              <p>{selected.info.ingredients}</p>
            </details>
            {selected.info.faqs.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </>
        )}
        {ask && (
          <button className="surface ask" onClick={() => ask(selected)}>
            <MessageCircle />
            Ask help
          </button>
        )}
        {visit && (
          <button
            className="primary visit"
            onClick={() =>
              visit(
                selected.featured ? "Featured" : (selected.category as Section),
                selected,
              )
            }
          >
            Walk to {selected.featured ? "Featured" : selected.category}
            <ArrowUpRight />
          </button>
        )}
      </>
    );
  return (
    <>
      {activity}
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
        {[
          undefined,
          ...store.categories,
          ...(store.campaign || category === "Featured"
            ? ["Featured" as const]
            : []),
        ].map((s) => (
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
              {store.currencySymbol ?? "$"}
              {p.price} · {p.size}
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

type StoreProps = { store: Storefront };
function CatalogFallback({ store }: StoreProps) {
  const cart = useCart(store.campaign?.ids, store.cartEndpoint);
  const [review, setReview] = useState(false);
  const [category, setCategory] = useState<Section>();
  return (
    <main className="fallback" style={theme(store)}>
      <Banner store={store} />
      <div className="content">
        <h1>
          <img src="/stroll.svg" alt="" />
          Stroll
        </h1>
        <p>
          The 3D store couldn’t load. You can still browse {store.name} here.
        </p>
        {store.cartEndpoint && (
          <button className="back" onClick={() => setReview(true)}>
            Cart ({cart.count})
          </button>
        )}
        {review ? (
          <Cart store={store} cart={cart} back={() => setReview(false)} />
        ) : (
          <Products
            store={store}
            add={(p, v) => {
              cart.update(p, v, 1);
              setReview(true);
            }}
            category={category}
            setCategory={setCategory}
          />
        )}
      </div>
    </main>
  );
}

export default function App({ store }: StoreProps) {
  const params = new URLSearchParams(location.search);
  const campaign = store.fixtures.some((f) => f.name === "Featured")
    ? readCampaign(params)
    : undefined;

  if (params.has("studio") && store.fixtures.some((f) => f.name === "Featured"))
    return <CampaignStudio store={store} />;
  if (campaign) {
    const shop = campaignStore(store, campaign);
    if (!collection(shop, "Featured").length)
      return (
        <div className="loading">
          This campaign is unavailable.{" "}
          <a href="?store=interlude">Visit the store</a>
        </div>
      );
    return <StoreBoundary store={shop} />;
  }
  return <StoreBoundary store={store} />;
}

class StoreBoundary extends Component<StoreProps> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <CatalogFallback {...this.props} />
    ) : (
      <Store {...this.props} />
    );
  }
}

function theme(store: Storefront) {
  return store.campaign
    ? ({
        "--wine": store.campaign.accent,
        "--trim": store.campaign.trim,
      } as React.CSSProperties)
    : undefined;
}
function Banner({ store, open }: { store: Storefront; open?: () => void }) {
  const campaign = store.campaign;
  if (!campaign?.banner) return null;
  return (
    <button className="campaign-banner" onClick={open} disabled={!open}>
      <img
        alt=""
        src={campaign.banner}
        onError={(e) => (e.currentTarget.hidden = true)}
      />
      <span>{campaign.title}</span>
    </button>
  );
}

function Store({ store }: StoreProps) {
  const cart = useCart(store.campaign?.ids, store.cartEndpoint);
  const [view, setView] = useState<View>("third");
  const [name, setName] = useState("");
  const [nearby, setNearby] = useState<Section>();
  const [dismissed, setDismissed] = useState(false);
  const approach = useCallback((section?: Section) => {
    setNearby(section);
    setDismissed(false);
  }, []);
  const controls = useRef<Controls>(null);
  const labels = useRef<HTMLDivElement>(null);
  const viewing = useRef<Friend["viewing"]>(null);
  const shareView = useCallback((selection: Friend["viewing"]) => {
    viewing.current = selection;
  }, []);
  const [friends, setFriends] = useState<Friend[]>([]);
  const together = friends.length > 0;
  const [status, setStatus] = useState("Connecting…");
  const [room, setRoom] = useState<string>();
  const invite = location.hash.match(/^#visit=([a-f0-9-]{36})$/)?.[1];
  const [avatar, setAvatar] = useState<Avatar>("Prefer not to say");
  const [panel, setPanel] = useState<Panel | undefined>(
    invite && store.sharedVisits ? "share" : undefined,
  );
  const members = useRef<string[]>([]);
  const updateFriends = useCallback(
    (rows: Friend[]) => {
      if (rows.some((friend) => !members.current.includes(friend.id))) {
        setPanel((current) => (current === "share" ? undefined : current));
      }
      members.current = rows.map((friend) => friend.id);
      setFriends(rows);
    },
    [setPanel],
  );
  const visitStatus = useCallback(
    (next: string) => {
      setStatus(next);
      if (next === "Visit full") {
        setRoom(undefined);
        updateFriends([]);
        setPanel("share");
      }
    },
    [setPanel, setRoom, setStatus, updateFriends],
  );
  const [category, setCategory] = useState<Section>();
  const [initial, setInitial] = useState<Product>();
  const browse = useCallback(
    (section?: Section, product?: Product) => {
      setInitial(product);
      setCategory(section);
      setPanel("products");
    },
    [setCategory, setInitial, setPanel],
  );
  const signs = useRef<HTMLDivElement>(null);
  const [chat, setChat] = useState<Chat>();
  const talk = useCallback(
    (name: Advisor, product?: Product) => setChat({ name, product }),
    [],
  );
  const ask = (product?: Product) =>
    talk(controls.current?.nearest() ?? "Aisha", product);
  const speak = useCallback(
    (product?: Product) =>
      setChat((current) => current && { ...current, product }),
    [],
  );
  const close = () => {
    if (chat) setChat(undefined);
    else setPanel(undefined);
  };
  const visit = (s: Section, product?: Product) => {
    setChat(undefined);
    setPanel(undefined);
    controls.current?.visit(product?.featured ? "Featured" : s, product);
  };
  return (
    <main style={theme(store)} className={view === "map" ? "map" : "immersive"}>
      <Suspense fallback={<div className="loading">Opening {store.name}…</div>}>
        <World
          friends={friends}
          onNearby={approach}
          store={store}
          view={view}
          controls={controls}
          labels={labels}
          avatar={avatar}
          browse={browse}
          paused={!!panel || !!chat}
          chat={chat}
          signs={signs}
          talk={talk}
        />
      </Suspense>
      {room && (
        <SharedVisit
          room={room}
          name={name}
          viewing={viewing}
          avatar={avatar}
          controls={controls}
          onFriends={updateFriends}
          setStatus={visitStatus}
        />
      )}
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
        {store.fixtures.map((s) => {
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
        <div className="you">{together ? name : "You"}</div>
        {friends.map((friend) => (
          <div className="you friend" key={friend.id}>
            {friend.name}
          </div>
        ))}
      </div>
      <header>
        <div className="identity">
          <h1>
            <img src="/stroll.svg" alt="" />
            Stroll
          </h1>
          <span>
            <MapPin />
            {store.campaign && !store.campaign.banner
              ? store.campaign.title
              : store.name}
          </span>
        </div>
        <Banner store={store} open={() => browse("Featured")} />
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
          {store.cartEndpoint && (
            <button
              className="surface"
              aria-label={"Cart (" + cart.count + ")"}
              onClick={() => setPanel("cart")}
            >
              <ShoppingBag />
              {cart.count}
            </button>
          )}
          {store.sharedVisits && (
            <button
              className="surface share-action"
              aria-label="Invite"
              title="Invite"
              onClick={() => setPanel("share")}
            >
              <Share2 />
              <span>Invite</span>
              {room && <b aria-label={status}>{friends.length + 1}</b>}
            </button>
          )}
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
      {together && (
        <FriendActivity
          friends={friends}
          self={name}
          store={store}
          open={(p) =>
            browse(p.featured ? "Featured" : (p.category as Section), p)
          }
        />
      )}
      {nearby && !dismissed && !chat && !panel && (
        <aside
          className="nearby"
          aria-label={nearby + " products"}
          key={nearby}
        >
          <div className="panel-title">
            <h2>{nearby}</h2>
            <button
              aria-label="Close nearby products"
              onClick={() => setDismissed(true)}
            >
              <X />
            </button>
          </div>
          <div className="nearby-list">
            {displayStock(store, nearby).map((product) => (
              <button
                key={product.id}
                className="product"
                onClick={() => browse(nearby, product)}
              >
                <Pack product={product} />
                <strong>{product.name}</strong>
                <span>
                  {store.currencySymbol ?? "$"}
                  {product.price} · {product.size}
                </span>
              </button>
            ))}
          </div>
        </aside>
      )}
      <nav className="quick-visit" aria-label="Walk to a display">
        {(store.fixtures.some((f) => f.name === "Featured")
          ? ["Featured" as const, ...store.categories]
          : store.categories
        ).map((section) => {
          const Icon = icons[section];
          return (
            <button
              key={section}
              onClick={() => {
                visit(
                  section,
                  displayStock(store, section).find((p) => p.side === "front"),
                );
              }}
            >
              <Icon />
              {section}
            </button>
          );
        })}
      </nav>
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
                key={chat.name}
                store={store}
                cart={cart}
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
                    share:
                      invite && !room ? "Join shared visit" : "Invite friends",
                    cart: "Your cart",
                    products: "Products",
                    help: "Exploring the store",
                  }[panel]
                : ""
          }
          close={close}
        >
          {panel === "share" && (
            <SharePanel
              room={room}
              invite={invite}
              status={status}
              choices={avatars}
              count={friends.length + 1}
              retry={status === "Visit full" ? { name, avatar } : undefined}
              join={(id, visitorName, gender) => {
                setAvatar(gender);
                setName(visitorName);
                history.replaceState(null, "", visitUrl(location.href, id));
                setStatus("Connecting…");
                setRoom(id);
                if (invite) close();
              }}
              leave={() => {
                setRoom(undefined);
                updateFriends([]);
                setName("");
                history.replaceState(
                  null,
                  "",
                  location.pathname + location.search,
                );
                close();
              }}
            />
          )}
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
          {panel === "cart" && (
            <Cart store={store} cart={cart} back={() => browse()} />
          )}
          {panel === "products" && (
            <Products
              store={store}
              add={(p, v) => {
                cart.update(p, v, 1);
                setPanel("cart");
              }}
              friends={friends}
              onView={room && !chat ? shareView : undefined}
              initial={initial}
              category={category}
              setCategory={setCategory}
              visit={visit}
              ask={ask}
            />
          )}
          {panel === "help" && (
            <div className="guide">
              {store.fixtures.some((f) => f.name === "Featured") && (
                <>
                  {" "}
                  <h3>Collections</h3>
                  <p>
                    <a
                      href={
                        store.campaign
                          ? "?store=interlude"
                          : "?campaign=" + radiance.slug
                      }
                    >
                      {store.campaign
                        ? "Return to the regular store"
                        : radiance.title}
                    </a>
                  </p>
                  <p>
                    <a
                      href={
                        location.search
                          ? location.search + "&studio"
                          : "?studio"
                      }
                    >
                      Campaign studio
                    </a>
                  </p>
                </>
              )}
              <h3>Walk around</h3>
              <p>
                Tap the floor to walk and swipe to look around. On phones, tap a
                department to walk there automatically.{" "}
                <span className="keyboard">
                  You can also move with WASD or the arrow keys. The camera
                  follows your turns. Press A or D to turn left or right, S to
                  turn around, and W to continue forward. The map stays oriented
                  as you walk.
                </span>
              </p>
              <h3>See what’s on the shelf</h3>
              <p>
                Walk up to a shelf or table to see its products. Walk away to
                hide the list. Select a product for details or a display label
                to browse the collection.
              </p>
              <h3>Change your view</h3>
              <p>
                Drag to look around. Use + and − or scroll to zoom. Switch
                between third person, first person and the store map with the
                camera controls.
              </p>
              <h3>Meet the team</h3>
              <p>
                Select a speech bubble{" "}
                <span className="keyboard">or press E </span>to talk to a beauty
                advisor. You can also choose Ask help on a product.{" "}
                {store.voice &&
                  "Tap the mic to start and tap again to send, or hold while speaking and release to send. AssemblyAI transcribes your audio and voices a short reply. Typed messages stay silent. "}
                {store.askAdvisor
                  ? "AI replies use the store catalog. Avoid sharing personal details. "
                  : "Replies are scripted. "}
                {store.checkout === "shopify"
                  ? "Continue to the Shopify cart to review your items and check out."
                  : store.cartEndpoint
                    ? "Checkout is a simulation. No order will be placed."
                    : "Checkout is unavailable in this preview."}
              </p>
            </div>
          )}
        </Dialog>
      )}
    </main>
  );
}

export function ConnectedStore({ snapshot }: { snapshot?: Storefront }) {
  const feed = useQuery(api.catalog.storefront, snapshot ? "skip" : {});
  const askAdvisor = useAction(api.advisor.ask);
  const transcribe = useAction(api.voice.transcribe);
  const synthesize = useAction(api.voice.synthesize);
  const store = useMemo<Storefront | undefined | null>(
    () =>
      snapshot
        ? {
            ...snapshot,
            sharedVisits: true,
            askAdvisor: (input) =>
              askAdvisor({ ...input, store: "stillweather" }),
            voice: {
              transcribe: (input) =>
                transcribe({ ...input, store: "stillweather" }),
              synthesize: (input) =>
                synthesize({ ...input, store: "stillweather" }),
            },
          }
        : feed && {
            ...fromConvex(feed),
            sharedVisits: feed.sharedVisits,
            askAdvisor,
            voice: { transcribe, synthesize },
          },
    [snapshot, feed, askAdvisor, transcribe, synthesize],
  );
  if (store === undefined)
    return <div className="loading">Opening Little Interlude…</div>;
  if (!store) return <App store={interlude} />;
  return <App store={store} />;
}
