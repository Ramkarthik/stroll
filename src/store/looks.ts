import type { Avatar } from "./layout.ts";

export const peopleFiles = [
  "emma",
  "carlos",
  "olivia",
  "aisha",
  "kenji",
  "james",
  "priya",
  "andre",
] as const;
export type Look = (typeof peopleFiles)[number];

const looks: Record<Avatar, [Look, Look]> = {
  "Prefer not to say": ["emma", "andre"],
  Female: ["olivia", "priya"],
  Male: ["carlos", "james"],
};

export function shopperLook(avatar: Avatar, slot: number) {
  return {
    model: looks[avatar][slot % 2],
    tint: ["#f3dac0", "#879b93", "#bc886c"][slot % 3],
  };
}
