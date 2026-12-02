/** Accountanz's own video room link ends in /join/<64-hex token>; anything else is an outside link (Meet, Zoom, Teams). */
export const isRoomLink = (link: string) => /\/join\/[0-9a-f]{64}$/.test(link);

/**
 * Where "Join" goes for a meeting: an outside link opens in a new tab; otherwise the built-in video room.
 * `roomHref` is the portal's room page for this meeting.
 */
export function joinTarget(link: string | null | undefined, roomHref: string) {
  if (link && !isRoomLink(link)) return { href: link, external: true } as const;
  return { href: roomHref, external: false } as const;
}
