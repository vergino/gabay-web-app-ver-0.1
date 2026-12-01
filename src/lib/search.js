import { findDest, findRoutes, normalize, REPORT_TYPES, stops, userStop } from "../data/network.js";
import { distanceM } from "./geo.js";

const FILLER = new Set(["the", "a", "an", "sa", "ng", "na", "ang", "mga", "to", "of", "in", "at", "is", "ba", "po", "saan", "where", "what", "how"]);
const tokens = (s) => normalize(s).trim().split(" ").filter((t) => t.length > 1 && !FILLER.has(t));

/** Search the app's own data: routes, stops, community reports. Pure (reports passed in). */
export function searchLocal(query, reports = []) {
  const q = tokens(query);
  if (!q.length) return [];
  const hit = (text) => { const t = normalize(text); return q.some((w) => t.includes(" " + w)); }; // word-prefix match
  const out = [];

  const dest = findDest(query);
  if (dest) {
    findRoutes(dest).forEach((r) =>
      out.push(`Route to ${dest.name}: ${r.chain}; ₱${r.fare}; ~${r.minutes} min; ${r.transfers} transfer(s)`));
  }
  stops.filter((s) => hit(s.name)).forEach((s) =>
    out.push(`Stop: ${s.name}, ${distanceM(userStop, s)} m from the user`));
  reports.filter((r) => hit(r.place + " " + r.details)).forEach((r) =>
    out.push(`Community report (${REPORT_TYPES[r.type]}, ${r.verified ? "verified" : "unverified"}, ${r.time}): ${r.place} — ${r.details}`));

  return out.slice(0, 8);
}

/** General web lookup via Wikipedia's public API (no key, CORS-enabled). Never throws. */
export async function searchWeb(query, signal) {
  try {
    const url = "https://en.wikipedia.org/w/api.php?" + new URLSearchParams({
      action: "query", list: "search", srsearch: query, srlimit: "3", format: "json", origin: "*",
    });
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.query?.search ?? []).map((r) =>
      `Wikipedia — ${r.title}: ` +
      r.snippet.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#039;/g, "'"));
  } catch {
    return [];
  }
}
