import { visitUrl } from "./store/storeUrl";
import { useConvex } from "convex/react";
import {
  useEffectEvent,
  useEffect,
  useState,
  useRef,
  type RefObject,
} from "react";
import { api } from "../convex/_generated/api";
import type { Controls, Friend, Pose } from "./store/World";
import { visitLimit } from "./store/arrival";
import type { Avatar } from "./store/layout";

export function SharedVisit({
  room,
  name,
  avatar,
  viewing,
  controls,
  onFriends,
  setStatus,
}: {
  room: string;
  name: string;
  avatar: Avatar;
  viewing: RefObject<Friend["viewing"]>;
  controls: RefObject<Controls | null>;
  onFriends: (friends: Friend[]) => void;
  setStatus: (status: string) => void;
}) {
  const client = useConvex();
  const currentAvatar = useEffectEvent(() => avatar);
  const [secret] = useState(() => crypto.randomUUID());
  useEffect(() => {
    const key = { room, secret };
    let stopped = false,
      busy = false,
      last = 0,
      retryAt = 0;
    let previous: (Pose & Pick<Friend, "viewing">) | undefined;
    const failed = () => {
      if (!stopped) setStatus("Sharing unavailable");
    };
    const subscription = client.watchQuery(api.visits.friends, key);
    const unsubscribe = subscription.onUpdate(() => {
      try {
        const rows = subscription.localQueryResult();
        if (rows) onFriends(rows);
      } catch {
        failed();
      }
    });
    async function send() {
      const current = controls.current?.pose();
      if (!current || busy || document.hidden || Date.now() < retryAt) return;
      const position = {
        ...current,
        avatar: currentAvatar(),
        name,
        viewing: viewing.current,
      };
      if (
        previous &&
        Date.now() - last < 8000 &&
        previous.avatar === position.avatar &&
        previous.viewing === position.viewing &&
        previous.x === position.x &&
        previous.z === position.z &&
        previous.facing === position.facing
      )
        return;
      busy = true;
      try {
        const joined = await client.mutation(api.visits.update, {
          ...key,
          position,
        });
        if (stopped) return;
        if (typeof joined === "object") controls.current?.arrive(joined);
        if (!joined) {
          clearInterval(timer);
          setStatus("Visit full");
          return;
        }
        setStatus("Sharing live");
        previous = position;
        last = Date.now();
      } catch {
        failed();
        retryAt = Date.now() + 2000;
        previous = undefined;
      } finally {
        busy = false;
      }
    }
    const timer = setInterval(() => void send(), 250);
    return () => {
      stopped = true;
      clearInterval(timer);
      unsubscribe();
      void client
        .mutation(api.visits.update, { ...key, position: null })
        .catch(() => {});
    };
  }, [client, room, secret, name, viewing, controls, onFriends, setStatus]);
  return null;
}

export function SharePanel({
  room,
  invite,
  status,
  choices,
  retry,
  count,
  join,
  leave,
}: {
  room?: string;
  invite?: string;
  status: string;
  choices: Avatar[];
  retry?: { name: string; avatar: Avatar };
  count: number;
  join: (id: string, name: string, gender: Avatar) => void;
  leave: () => void;
}) {
  const [id] = useState(() => room ?? invite ?? crypto.randomUUID());
  const [name, setName] = useState(retry?.name ?? "");
  const [gender, setGender] = useState<Avatar | undefined>(retry?.avatar);
  const url = visitUrl(location.href, id);
  const [feedback, setFeedback] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href);
      setFeedback("Invite link copied");
    } catch {
      requestAnimationFrame(() => {
        field.current?.focus();
        field.current?.select();
      });
      setFeedback("Select Copy on your device to copy the highlighted link.");
    }
  }
  return (
    <div className="share-panel">
      {retry ? (
        <p role="alert">
          This visit is full. Only {visitLimit} people can shop together. Try
          again when someone leaves.
        </p>
      ) : room ? (
        <p>
          {count} of {visitLimit} spots taken
          {count === visitLimit ? " · Visit full" : ""}
        </p>
      ) : (
        <p>Each visit has room for one host and two friends.</p>
      )}
      <p>
        Friends can see your name, avatar, where you walk and which product you
        open, including the option you select. Your cart and chats stay private.
      </p>
      {!room ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim() || !gender) return;
            join(id, name.trim(), gender);
            if (!invite) void copy();
          }}
        >
          <label htmlFor="visit-name">Your name</label>
          <input
            id="visit-name"
            required
            maxLength={24}
            autoComplete="nickname"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <fieldset className="visit-gender">
            <legend>Gender</legend>
            <p>This sets your avatar for the visit.</p>
            {choices.map((choice) => (
              <label key={choice}>
                <input
                  type="radio"
                  name="gender"
                  value={choice}
                  required
                  checked={gender === choice}
                  onChange={() => setGender(choice)}
                />
                {choice}
              </label>
            ))}
          </fieldset>
          {!invite && <p>Copying the link starts your shared visit.</p>}
          <button className="primary visit" disabled={!name.trim() || !gender}>
            {invite ? "Join shared visit" : "Copy invite link"}
          </button>
        </form>
      ) : (
        <>
          <label htmlFor="visit-url">Invite link</label>
          <textarea
            id="visit-url"
            readOnly
            rows={3}
            value={url.href}
            ref={field}
            onFocus={(e) => e.target.select()}
          />
          <button className="primary visit" onClick={() => void copy()}>
            Copy invite link
          </button>
          <p role="status">{feedback}</p>

          <p role="status">{status}</p>
          <button className="surface visit" onClick={leave}>
            Leave shared visit
          </button>
        </>
      )}
    </div>
  );
}
