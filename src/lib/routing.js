const OSRM = "https://router.project-osrm.org/route/v1/driving";
const NOMINATIM = "https://nominatim.openstreetmap.org";
let lastRouteAt = 0;
let lastGeocodeAt = 0;
let nominatimQueue = Promise.resolve();
const VALENZUELA_VIEWBOX = "120.925,14.755,121.035,14.645"; // west,north,east,south

const maneuverText = (m, road) => {
  const type = m?.type || "continue";
  const modifier = m?.modifier ? ` ${m.modifier}` : "";
  const action = ({ depart: "Head", arrive: "Arrive at", turn: "Turn", continue: "Continue", merge: "Merge", fork: "Keep", ramp: "Take the ramp", roundabout: "Enter the roundabout", rotary: "Enter the rotary", "end of road": "At the end of the road, turn" })[type] || "Continue";
  return `${action}${modifier}${road ? ` onto ${road}` : ""}`.trim();
};

function waitForRateLimit(lastAt, gap, signal) {
  const wait = Math.max(0, gap - (Date.now() - lastAt));
  if (!wait) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, wait);
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", abort, { once: true });
  });
}

export async function getDrivingRoute(origin, destination, signal) {
  await waitForRateLimit(lastRouteAt, 1050, signal);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  lastRouteAt = Date.now();
  const coords = `${origin.lon},${origin.lat};${destination.lon},${destination.lat}`;
  const url = `${OSRM}/${coords}?overview=full&geometries=geojson&steps=true&alternatives=true&continue_straight=true`;
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Routing service returned ${response.status}. Please try again.`);
  const data = await response.json();
  if (data.code !== "Ok" || !data.routes?.length) throw new Error("No drivable route was found between these points.");
  const route = data.routes[0];
  const legSteps = route.legs.flatMap((leg) => leg.steps || []).map((step) => ({
    instruction: maneuverText(step.maneuver, step.name),
    distance: step.distance,
    duration: step.duration,
    location: [step.maneuver.location[1], step.maneuver.location[0]],
    type: step.maneuver.type,
  })).filter((step) => step.distance > 2 || step.type === "arrive");
  return {
    origin, destination,
    coordinates: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
    distanceKm: route.distance / 1000,
    durationMin: Math.max(1, Math.round(route.duration / 60)),
    steps: legSteps,
    alternatives: data.routes.slice(1).map((r) => ({ distanceKm: r.distance / 1000, durationMin: Math.round(r.duration / 60) })),
    source: "OpenStreetMap road network · OSRM",
  };
}

async function waitForNominatim(signal) {
  const beginRequest = async () => {
    await waitForRateLimit(lastGeocodeAt, 1100, signal);
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    lastGeocodeAt = Date.now();
  };
  const scheduled = nominatimQueue.then(beginRequest, beginRequest);
  nominatimQueue = scheduled.catch(() => {});
  await scheduled;
}

function mapResultToPlace(result, fallbackName = "Mapped location") {
  const address = result.address || {};
  const barangay = address.suburb || address.neighbourhood || address.quarter || address.city_district || address.village || "Valenzuela";
  const name = result.name || result.namedetails?.name || result.display_name?.split(",")[0] || fallbackName;
  return {
    id: `osm-${result.osm_type || "point"}-${result.osm_id || `${result.lat}-${result.lon}`}`,
    name,
    shortName: name,
    displayName: result.display_name || `${Number(result.lat).toFixed(6)}, ${Number(result.lon).toFixed(6)}`,
    barangay,
    lat: Number(result.lat),
    lon: Number(result.lon),
    isHub: false,
    category: result.type || result.class || "location",
    osmType: result.osm_type,
    osmId: result.osm_id,
  };
}

/** Manual-submit place search within the Valenzuela-area map viewbox. */
export async function searchPlaces(query, signal) {
  const clean = query.trim();
  if (clean.length < 2) throw new Error("Enter at least 2 characters to search.");
  await waitForNominatim(signal);
  const params = new URLSearchParams({
    format: "jsonv2", addressdetails: "1", namedetails: "1", limit: "12", countrycodes: "ph",
    viewbox: VALENZUELA_VIEWBOX, bounded: "1",
    q: `${clean}, Valenzuela, Metro Manila, Philippines`,
  });
  const response = await fetch(`${NOMINATIM}/search?${params}`, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`OpenStreetMap place search returned ${response.status}.`);
  const results = await response.json();
  return results.map((result) => mapResultToPlace(result, clean))
    .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lon));
}

/** Convert a tapped map coordinate into its nearest suitable mapped address or point of interest. */
export async function reverseGeocode(lat, lon, signal) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Invalid map coordinates.");
  await waitForNominatim(signal);
  const params = new URLSearchParams({
    format: "jsonv2", addressdetails: "1", namedetails: "1", zoom: "18",
    lat: String(lat), lon: String(lon),
  });
  const response = await fetch(`${NOMINATIM}/reverse?${params}`, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Address lookup returned ${response.status}.`);
  const result = await response.json();
  if (result.error || !result.display_name) throw new Error("No mapped address was found near that point.");
  return mapResultToPlace(result, "Selected map point");
}

export async function geocodePlace(query, signal) {
  const results = await searchPlaces(query, signal);
  if (!results.length) throw new Error("No matching mapped place found inside Valenzuela. Try a barangay, street, landmark, or a more specific business name.");
  return results[0];
}
