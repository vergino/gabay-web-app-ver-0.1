import { destinations, findDest, findRoutes, normalize, stops, userStop } from "../data/network.js";
import { distanceM } from "./geo.js";

/** Lightweight NLU for English, Filipino and Taglish. Answers come only from network data. */

export const Intent = { GREET: "GREET", ROUTE: "ROUTE", FARE: "FARE", NEARBY: "NEARBY", HELP: "HELP", UNKNOWN: "UNKNOWN" };

const words = {
  GREET: ["hello", "hi", "hey", "kumusta", "kamusta", "mabuhay", "good morning", "good afternoon", "good evening"],
  NEARBY: ["malapit", "nearby", "pinakamalapit", "multisan", "stop", "stops", "saan may", "saan ang jeep"],
  FARE: ["magkano", "how much", "fare", "pamasahe", "bayad", "presyo", "cost", "bayran"],
  ROUTE: ["route", "paano", "how do i get", "how to get", "how can i go", "pupunta", "pumunta", "get to", "directions", "daan", "biyahe", "byahe", "sakay", "pa"],
  HELP: ["help", "tulong", "ano magagawa", "what can you do", "what can i ask"],
};

// Whole-word/phrase matching ("hi" no longer fires on "which"/"this"). Priority = key order.
const rules = Object.entries(words).map(([intent, list]) => [intent, list.map((w) => normalize(w))]);

export function classify(raw) {
  const q = normalize(raw);
  return rules.find(([, list]) => list.some((w) => q.includes(w)))?.[0] ?? Intent.UNKNOWN;
}

export const greeting = () =>
  'Kumusta! Ako si Gabay AI. Itanong mo lang: "Paano pumunta sa SM Fairview?" o "Magkano pamasahe to Cubao?"';

export function nearestStops(n = 4) {
  return stops
    .filter((s) => s.id !== userStop.id)
    .map((s) => ({ stop: s, meters: distanceM(userStop, s) }))
    .sort((a, b) => a.meters - b.meters)
    .slice(0, n);
}

export function respond(raw) {
  const dest = findDest(raw);
  switch (classify(raw)) {
    case Intent.GREET:
      return greeting();

    case Intent.ROUTE: {
      if (!dest) return `Saan po ang pupuntahan? Available: ${destinations.map((d) => d.name).join(", ")}.`;
      const routes = findRoutes(dest);
      if (!routes.length) return `Open the Routes tab to calculate an OpenStreetMap road route. Available places: ${destinations.map((d) => d.name).join(", ")}.`;
      return `I can show a mapped route to ${dest.name}. Open the Routes tab, choose Commute or Personal Vehicle, set your starting point, then use the matching route button. Personal Vehicle shows an estimated drive time and lets you start navigation on the Map screen.`;
    }

    case Intent.FARE: {
      if (!dest) return `Para saan ang fare? Available places: ${destinations.map((d) => d.name).join(", ")}.`;
      return `For ${dest.name}, open the Routes tab, set your starting point, then choose Commute and tap Calculate commute route & fares. GABAY can compare estimated traditional/modern jeepney, ordinary/air-conditioned city bus, and UV Express fares. The estimates use mapped road distance; they do not confirm the actual PUV line, transfers, or boarding points.`;
    }

    case Intent.NEARBY:
      return "Pinakamalapit na stops: " + nearestStops(2).map((n) => `${n.stop.name} (~${n.meters} m lakad)`).join(" at ") + ".";

    case Intent.HELP:
      return "Kaya kong: 1) mag-recommend ng route, 2) mag-estimate ng fare, 3) hanapin ang malapit na stops, 4) ipakita ang community reports. English, Filipino, o Taglish — okay lang!";

    default:
      return 'Hmm, hindi ko sigurado. Pwede bang mas detalyado? Hal: "Paano pumunta sa SM Fairview" o "Magkano fare to Cubao".';
  }
}

/** Accuracy demo set (Profile screen). */
export const testSet = [
  ["how do i get to mcarthur station", Intent.ROUTE],
  ["magkano pamasahe to cubao", Intent.FARE],
  ["paano pumunta sa sm fairview", Intent.ROUTE],
  ["pinakamalapit na jeep stop", Intent.NEARBY],
  ["saan may multisan", Intent.NEARBY],
  ["what can you do", Intent.HELP],
  ["kumusta", Intent.GREET],
  ["how much is the fare to novaliches", Intent.FARE],
  ["route to batasan", Intent.ROUTE],
  ["tulong", Intent.HELP],
];

export const runAiTest = () => testSet.map(([q, expected]) => ({ q, pass: classify(q) === expected }));
