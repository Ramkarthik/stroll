import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { arrivalSpot, availableSlot, visitLimit } from "../src/store/arrival";
import { pose, viewing } from "./schema";

const key = { room: v.string(), secret: v.string() };
const lifetime = 30000;
const token = /^[a-f0-9-]{36}$/;

export const friends = query({
  args: key,
  handler: async (ctx, { room, secret }) => {
    const rows = await ctx.db
      .query("visitors")
      .withIndex("by_room", (q) => q.eq("room", room))
      .take(visitLimit);
    const self = rows.find((row) => row.secret === secret);
    if (!self) return [];
    return rows
      .filter((row) => row.secret !== secret)
      .map(({ _id, x, z, facing, avatar, name, viewing, slot }) => ({
        id: _id,
        slot: slot ?? 0,
        selfSlot: self.slot ?? 0,
        viewing: viewing ?? null,
        name: name ?? "Guest",
        x,
        z,
        facing,
        avatar,
      }));
  },
});

export const update = mutation({
  args: {
    ...key,
    position: v.union(
      v.null(),
      v.object({ ...pose, name: v.string(), viewing: v.optional(viewing) }),
    ),
  },
  handler: async (ctx, { room, secret, position }) => {
    if (!token.test(room) || !token.test(secret)) throw Error("Invalid visit");
    const previous = await ctx.db
      .query("visitors")
      .withIndex("by_room", (q) => q.eq("room", room).eq("secret", secret))
      .unique();
    if (!position) {
      if (previous) await ctx.db.delete("visitors", previous._id);
      return true;
    }
    if (!(
      Math.abs(position.x) <= 9 &&
      Math.abs(position.z) <= 8 &&
      Number.isFinite(position.facing)
    ))
      throw Error("Invalid position");
    position.name = position.name.trim();
    if (!position.name || position.name.length > 24)
      throw Error("Invalid name");
    const item = position.viewing;
    if (
      item &&
      (!item.productId ||
        item.productId.length > 128 ||
        (item.variantId?.length ?? 0) > 128)
    )
      throw Error("Invalid product selection");
    const updated = Date.now();
    if (previous) {
      if (
        updated - previous.updated >= 100 ||
        previous.viewing?.productId !== item?.productId ||
        previous.viewing?.variantId !== item?.variantId
      )
        await ctx.db.patch("visitors", previous._id, { ...position, updated });
    } else {
      const visitors = await ctx.db
        .query("visitors")
        .withIndex("by_room", (q) => q.eq("room", room))
        .take(visitLimit);
      // Read capacity and insert in one transaction so simultaneous joins cannot overbook.
      const slot = availableSlot(visitors);
      if (slot === null) return false;
      const spot = arrivalSpot(position, visitors);
      const id = await ctx.db.insert("visitors", {
        room,
        secret,
        slot,
        updated,
        ...position,
        ...spot,
      });
      await ctx.scheduler.runAfter(lifetime, internal.visits.expire, { id });
      if (spot) return spot;
    }
    return true;
  },
});

export const expire = internalMutation({
  args: { id: v.id("visitors") },
  handler: async (ctx, { id }) => {
    const visitor = await ctx.db.get("visitors", id);
    if (!visitor) return;
    const remaining = visitor.updated + lifetime - Date.now();
    if (remaining <= 0) await ctx.db.delete("visitors", id);
    else
      await ctx.scheduler.runAfter(remaining, internal.visits.expire, { id });
  },
});
