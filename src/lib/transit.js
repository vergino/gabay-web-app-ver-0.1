/**
 * Public-transport stop discovery using OpenStreetMap route relations.
 *
 * Important: OSM coverage is incomplete. A route is considered a match only
 * when one mapped route relation contains an ordered boarding and alighting
 * stop near the selected trip endpoints. Nearby stop nodes alone are shown
 * only as unconfirmed candidates, never as a confirmed itinerary.
 */
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const REQUEST_CACHE = new Map();

export function distanceMeters(a, b) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function labelForStop(tags = {}, id) {
  return tags.name || tags.local_ref || tags.ref || tags.operator || `Mapped stop ${id}`;
}

function normalizeStop(node) {
  return {
    id: `osm-${node.osmType || "node"}-${node.id}`,
    osmId: node.id,
    osmType: node.osmType || "node",
    name: labelForStop(node.tags, node.id),
    lat: Number(node.lat),
    lon: Number(node.lon),
    displayName: node.tags?.description || [node.tags?.["addr:street"], node.tags?.["addr:suburb"], node.tags?.["addr:city"]].filter(Boolean).join(", "),
    tags: node.tags || {},
  };
}

function isStopRole(role = "") {
  return /(^|_)(stop|platform)(_|$)/i.test(role) || role === "stop" || role === "platform";
}

function getModeForFare(item) {
  // Philippines OSM guidance uses route=bus for buses, jeepneys, multicabs and UV Express.
  // The relation cannot reliably distinguish the selected vehicle subtype.
  if (["Bus", "Jeepney", "UV Express"].includes(item?.group)) return "bus";
  throw new Error("This transport type does not have mapped stop discovery yet.");
}

function buildQuery(origin, destination, routeType) {
  const south = Math.min(origin.lat, destination.lat) - 0.025;
  const north = Math.max(origin.lat, destination.lat) + 0.025;
  const west = Math.min(origin.lon, destination.lon) - 0.025;
  const east = Math.max(origin.lon, destination.lon) + 0.025;
  const bbox = [south, west, north, east].map((n) => n.toFixed(5)).join(",");
  const originLat = Number(origin.lat).toFixed(6);
  const originLon = Number(origin.lon).toFixed(6);
  const destinationLat = Number(destination.lat).toFixed(6);
  const destinationLon = Number(destination.lon).toFixed(6);
  return `[out:json][timeout:25];\n(\n  relation["type"="route"]["route"="${routeType}"](${bbox});\n  node(around:1500,${originLat},${originLon})["highway"="bus_stop"];\n  node(around:1500,${originLat},${originLon})["public_transport"~"^(platform|stop_position)$"];\n  node(around:1500,${destinationLat},${destinationLon})["highway"="bus_stop"];\n  node(around:1500,${destinationLat},${destinationLon})["public_transport"~"^(platform|stop_position)$"];\n);\nout body;\n>;\nout body qt;`;
}

function getNearbyCandidates(nodes, place, routeType, maxDistance = 1500) {
  return nodes
    .filter((node) => {
      const tags = node.tags || {};
      const stopLike = tags.highway === "bus_stop" || ["platform", "stop_position"].includes(tags.public_transport) || tags.amenity === "bus_station";
      if (!stopLike) return false;
      if (tags.bus === "no" && tags.share_taxi !== "yes") return false;
      return Number.isFinite(Number(node.lat)) && Number.isFinite(Number(node.lon));
    })
    .map(normalizeStop)
    .map((stop) => ({ ...stop, distanceMeters: distanceMeters(place, stop) }))
    .filter((stop) => stop.distanceMeters <= maxDistance)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 5);
}

/** Pure matcher exported so the route matching rules can be tested without network access. */
export function matchTransitRelations(elements = [], origin, destination, routeType, maxAccessMeters = 1500) {
  const nodes = elements.filter((item) => item.type === "node");
  const nodesById = new Map(nodes.map((item) => [String(item.id), item]));
  const waysById = new Map(elements.filter((item) => item.type === "way").map((item) => [String(item.id), item]));
  const relations = elements.filter((item) => item.type === "relation" && item.tags?.type === "route" && item.tags?.route === routeType);
  const candidates = [];

  for (const relation of relations) {
    const orderedStops = (relation.members || [])
      .filter((member) => ["node", "way"].includes(member.type) && isStopRole(member.role))
      .map((member) => {
        if (member.type === "node") return nodesById.get(String(member.ref));
        const way = waysById.get(String(member.ref));
        if (!way?.nodes?.length) return null;
        const points = way.nodes.map((id) => nodesById.get(String(id))).filter(Boolean);
        if (!points.length) return null;
        const lat = points.reduce((sum, point) => sum + Number(point.lat), 0) / points.length;
        const lon = points.reduce((sum, point) => sum + Number(point.lon), 0) / points.length;
        return { id: way.id, osmType: "way", lat, lon, tags: way.tags || {} };
      })
      .filter((node) => node && Number.isFinite(Number(node.lat)) && Number.isFinite(Number(node.lon)))
      .map(normalizeStop)
      .reduce((deduped, stop) => {
        const previous = deduped[deduped.length - 1];
        if (previous && distanceMeters(previous, stop) <= 20) {
          if (previous.name.startsWith("Mapped stop ") && !stop.name.startsWith("Mapped stop ")) deduped[deduped.length - 1] = stop;
          return deduped;
        }
        deduped.push(stop);
        return deduped;
      }, []);

    if (orderedStops.length < 2) continue;

    for (let boardIndex = 0; boardIndex < orderedStops.length - 1; boardIndex += 1) {
      const boardStop = orderedStops[boardIndex];
      const boardDistance = distanceMeters(origin, boardStop);
      if (boardDistance > maxAccessMeters) continue;

      for (let alightIndex = boardIndex + 1; alightIndex < orderedStops.length; alightIndex += 1) {
        const alightStop = orderedStops[alightIndex];
        const alightDistance = distanceMeters(destination, alightStop);
        if (alightDistance > maxAccessMeters) continue;
        const tags = relation.tags || {};
        candidates.push({
          id: `osm-route-${relation.id}`,
          osmId: relation.id,
          name: tags.name || tags.ref || `Mapped ${routeType} route ${relation.id}`,
          ref: tags.ref || "",
          operator: tags.operator || "",
          from: tags.from || "",
          to: tags.to || "",
          routeType,
          boardingStop: { ...boardStop, distanceMeters: boardDistance },
          alightingStop: { ...alightStop, distanceMeters: alightDistance },
          stops: orderedStops.slice(boardIndex, alightIndex + 1),
          walkToBoardMeters: boardDistance,
          walkFromAlightMeters: alightDistance,
          matchScore: boardDistance + alightDistance,
          source: "OpenStreetMap route relation",
        });
      }
    }
  }

  return candidates.sort((a, b) => a.matchScore - b.matchScore).slice(0, 3);
}

export async function findTransitItinerary({ origin, destination, fareOption, signal }) {
  if (!origin || !destination || !Number.isFinite(Number(origin.lat)) || !Number.isFinite(Number(destination.lat))) {
    throw new Error("Choose a valid starting point and destination before checking transit stops.");
  }
  const routeType = getModeForFare(fareOption);
  const query = buildQuery(origin, destination, routeType);
  const cacheKey = `${routeType}:${[origin.lat, origin.lon, destination.lat, destination.lon].map((v) => Number(v).toFixed(4)).join(":")}`;
  let request = REQUEST_CACHE.get(cacheKey);
  if (!request) {
    request = fetch(OVERPASS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", Accept: "application/json" },
      body: new URLSearchParams({ data: query }),
      signal,
    }).then(async (response) => {
      if (!response.ok) {
        const extra = response.status === 429 ? " The shared OpenStreetMap query service is busy; wait a little and try again." : "";
        throw new Error(`Transit stop lookup returned ${response.status}.${extra}`);
      }
      return response.json();
    });
    REQUEST_CACHE.set(cacheKey, request);
    request.catch(() => REQUEST_CACHE.delete(cacheKey));
  }

  const data = await request;
  const elements = data.elements || [];
  const matches = matchTransitRelations(elements, origin, destination, routeType);
  if (matches.length) {
    return {
      matched: true,
      routeType,
      route: matches[0],
      alternatives: matches.slice(1),
      osmTimestamp: data.osm3s?.timestamp_osm_base || null,
      note: "The Philippine OpenStreetMap tagging guide uses route=bus for buses, jeepneys, multicabs and UV Express. This mapped relation therefore identifies a public-transport corridor, but may not identify the exact vehicle subtype or traditional/modern unit you selected. Confirm the signboard, direction and destination with the driver or conductor before boarding.",
    };
  }

  const nodes = elements.filter((item) => item.type === "node");
  return {
    matched: false,
    routeType,
    boardingCandidates: getNearbyCandidates(nodes, origin, routeType),
    alightingCandidates: getNearbyCandidates(nodes, destination, routeType),
    osmTimestamp: data.osm3s?.timestamp_osm_base || null,
    note: "No mapped route relation was found connecting a stop near your starting point to a later stop near your destination. Nearby stop markers are candidates only; they do not confirm that the selected vehicle serves this trip.",
  };
}

export function formatWalkingDistance(meters) {
  if (!Number.isFinite(Number(meters))) return "Distance unavailable";
  if (meters < 1000) return `about ${Math.round(meters / 10) * 10} m`;
  return `about ${(meters / 1000).toFixed(1)} km`;
}
