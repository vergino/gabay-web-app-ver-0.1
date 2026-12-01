// Run: npm test  (plain Node, no deps) — verifies the NLU + data layer.
import { runAiTest, classify, respond, nearestStops } from "./ai.js";
import { findDest, findRoutes, destinations } from "../data/network.js";
import { searchLocal } from "./search.js";
import { seedReports } from "../data/seed.js";
import { buildSystemPrompt } from "./prompt.js";
import { getFareEstimates, roundToNearestQuarter } from "./fares.js";
import { matchTransitRelations, formatWalkingDistance } from "./transit.js";
import { normalizeTravelMode, isPersonalVehicleMode, TRAVEL_MODE } from "./travelMode.js";

const res = runAiTest();
const ok = res.filter((r) => r.pass).length;
console.log(`Intent accuracy: ${ok}/${res.length}`);
res.filter((r) => !r.pass).forEach((r) => console.log("  FAIL:", r.q));

const transitFixture = [
  { type: "relation", id: 700, tags: { type: "route", route: "bus", name: "Test Valenzuela Bus", ref: "VB-1" }, members: [
    { type: "node", ref: 1, role: "stop" },
    { type: "node", ref: 2, role: "platform" },
    { type: "node", ref: 3, role: "stop" },
  ] },
  { type: "node", id: 1, lat: 14.6801, lon: 120.9801, tags: { name: "Boarding Stop" } },
  { type: "node", id: 2, lat: 14.6850, lon: 120.9805, tags: { name: "Middle Stop" } },
  { type: "node", id: 3, lat: 14.6901, lon: 120.9810, tags: { name: "Alighting Stop" } },
];
const transitMatches = matchTransitRelations(transitFixture, { lat: 14.6800, lon: 120.9800 }, { lat: 14.6900, lon: 120.9810 }, "bus");
const transitWayFixture = [
  { type: "relation", id: 701, tags: { type: "route", route: "bus", name: "Way Stop Test" }, members: [
    { type: "node", ref: 11, role: "stop" },
    { type: "way", ref: 50, role: "platform" },
    { type: "node", ref: 13, role: "stop" },
  ] },
  { type: "node", id: 11, lat: 14.6801, lon: 120.9801, tags: { name: "Way Test Board" } },
  { type: "node", id: 12, lat: 14.6850, lon: 120.9805, tags: {} },
  { type: "node", id: 14, lat: 14.6852, lon: 120.9807, tags: {} },
  { type: "node", id: 13, lat: 14.6901, lon: 120.9810, tags: { name: "Way Test Exit" } },
  { type: "way", id: 50, nodes: [12, 14], tags: { name: "Middle Platform" } },
];
const transitWayMatches = matchTransitRelations(transitWayFixture, { lat: 14.6800, lon: 120.9800 }, { lat: 14.6900, lon: 120.9810 }, "bus");

const checks = [
  ["'which route' is not a greeting", classify("which route to cubao") === "ROUTE"],
  ["'smart' does not resolve to SM", findDest("smart phone") === null],
  ["SM Valenzuela resolves correctly", findDest("SM VAL")?.id === "sm-val"],
  ["Puregold Jr resolves correctly", findDest("Puregold Jr")?.id === "puregold-jr"],
  ["four local quick places exist", destinations.length === 4],
  ["legacy fare routes are not fabricated", findRoutes("Cubao").length === 0],
  ["nearest place is calculated from OLFU", nearestStops()[0].stop.id === "sm-val"],
  ["search finds local place by partial name", searchLocal("South", seedReports).some((l) => l.includes("South Supermarket"))],
  ["search finds community report", searchLocal("baha terminal", seedReports).some((l) => l.includes("Community report"))],
  ["search does not invent route data", searchLocal("cubao", seedReports).every((l) => !l.startsWith("Route to"))],
  ["search ignores filler-only query", searchLocal("the sa ng", seedReports).length === 0],
  ["prompt distinguishes fare estimates from verified PUV routes", buildSystemPrompt().includes("do not by themselves confirm which PUV lines serve a trip")],
  ["traditional jeep fare uses the 2026 minimum fare for 4 km", getFareEstimates(4)[0].fare === 14],
  ["traditional jeep fare adds succeeding-kilometer charge", getFareEstimates(5)[0].fare === 16],
  ["student fare discount is applied", getFareEstimates(4, "discounted")[0].fare === 11.25],
  ["fare values round to 25 centavos", roundToNearestQuarter(15.12) === 15],
  ["UV Express estimate is distance-based", getFareEstimates(10).find((f) => f.id === "uv-modern")?.fare === 30],
  ["transit matcher finds an ordered boarding and alighting pair", transitMatches[0]?.boardingStop.name === "Boarding Stop" && transitMatches[0]?.alightingStop.name === "Alighting Stop"],
  ["transit matcher keeps intermediate stops in order", transitMatches[0]?.stops.map((stop) => stop.name).join(" > ") === "Boarding Stop > Middle Stop > Alighting Stop"],
  ["transit matcher does not reverse a route direction", matchTransitRelations(transitFixture, { lat: 14.6900, lon: 120.9810 }, { lat: 14.6800, lon: 120.9800 }, "bus", 100).length === 0],
  ["transit matcher can resolve a way-based platform stop", transitWayMatches[0]?.stops[1]?.osmType === "way" && transitWayMatches[0]?.stops[1]?.name === "Middle Platform"],
  ["walking-distance formatter labels short access distances", formatWalkingDistance(245) === "about 250 m"],
  ["legacy car preference migrates to Personal Vehicle", normalizeTravelMode("car") === TRAVEL_MODE.PERSONAL_VEHICLE],
  ["Personal Vehicle mode remains selected when restored", normalizeTravelMode("personal-vehicle") === TRAVEL_MODE.PERSONAL_VEHICLE],
  ["unknown saved mode safely defaults to Commute", normalizeTravelMode("unknown") === TRAVEL_MODE.COMMUTE],
  ["Personal Vehicle mode check supports the legacy value", isPersonalVehicleMode("car")],
];
checks.forEach(([n, p]) => console.log(p ? "ok  " : "FAIL", n));
console.log("\n" + respond("paano pumunta sa SM VAL"));
console.log(respond("magkano pamasahe to Puregold Jr"));
console.log(respond("pinakamalapit na stop"));
process.exit(ok === res.length && checks.every(([, p]) => p) ? 0 : 1);
