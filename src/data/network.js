// OpenStreetMap-backed Valenzuela quick places. Coordinates are map pins, not fabricated road paths.
export const MODES = { JEEPNEY: "Jeep", BUS: "Bus", UV: "UV Express", TRAIN: "LRT", WALK: "Walk" };
export const REPORT_TYPES = { DELAY: "Delay", ROUTE_CHANGE: "Route Change", HAZARD: "Hazard" };
const place = (id, name, shortName, lat, lon, isHub = false) => ({ id, name, shortName, lat, lon, isHub });

export const destinations = [
  place("olfu", "OLFU Valenzuela (Main Campus)", "OLFU", 14.67805, 120.98085, true),
  place("sm-val", "SM City Valenzuela", "SM VAL", 14.68558, 120.97702, true),
  place("south", "South Supermarket, Valenzuela", "South", 14.69285, 120.97128, true),
  // Puregold Jr. Karuhatan is listed at MacArthur Highway corner A. Pablo Street; this OSM supermarket pin is the nearby mapped location.
  place("puregold-jr", "Puregold Jr. Karuhatan", "Puregold Jr.", 14.68974, 120.97357, true),
];
export const stops = destinations;
export const stopById = Object.fromEntries(stops.map((s) => [s.id, s]));
export const userStop = stopById.olfu;
export const roads = [];
export const findRoutes = () => [];
export const normalize = (s) => " " + String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
export function findDest(text) {
  const q = normalize(text);
  return destinations.find((d) => q.includes(normalize(d.shortName)) || q.includes(normalize(d.name))) ??
    (q.includes("sm val") || q.includes("sm valenzuela") ? stopById["sm-val"] :
    q.includes("puregold") ? stopById["puregold-jr"] : q.includes("south") ? stopById.south : q.includes("olfu") ? stopById.olfu : null);
}
