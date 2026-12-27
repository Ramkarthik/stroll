export function usesInterlude({ searchParams, hash }: URL) {
  return (
    searchParams.get("store") === "interlude" ||
    searchParams.has("campaign") ||
    searchParams.has("studio") ||
    // Older Little Interlude links only specified the room.
    (hash.startsWith("#visit=") && searchParams.get("store") !== "stillweather")
  );
}

export function visitUrl(current: string, room: string) {
  const url = new URL(current);
  if (!usesInterlude(url)) url.searchParams.set("store", "stillweather");
  url.hash = "visit=" + room;
  return url;
}
