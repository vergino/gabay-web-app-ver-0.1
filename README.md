# GABAY

A React + Vite commuter-assistance prototype for Valenzuela.

## Run locally

```bash
npm install
npm run dev
```

## Address and map selection

- The Routes screen accepts a specific starting address and a separate destination address. Search each field independently to select a mapped OpenStreetMap result.
- **My current location** requests browser/device GPS permission and sets the current GPS coordinates as the route origin. Reverse geocoding is used to show the nearest mapped street or address when available.
- The Routes screen includes an interactive Leaflet map. Choose whether a map tap should set the starting point or destination, zoom in to streets/buildings, then tap the map. The selected coordinate is used immediately and Nominatim reverse geocoding attempts to identify the nearest mapped address.
- Reverse geocoding returns the nearest suitable OSM object; it does not guarantee the exact building, parcel, or side of a road beneath the tapped coordinate. Always check the pin before routing.
- Place search is manual-submit only, not autocomplete, and is bounded to the Valenzuela-area map viewbox. Searches support addresses, street names, barangays, landmarks, and mapped business branches.
- The 33 barangays and common place/business searches are available as text shortcuts. No branch locations are invented or hard-coded beyond the four verified quick-start pins.

## Map and route navigation

- Leaflet renders OpenStreetMap tiles, quick-place markers, selected start/destination points, and route geometry.
- Road routes are requested from the OSRM public demo using OpenStreetMap road-network data. The route line follows mapped roads; it is not a hand-drawn straight line.
- Start navigation returns to the Map tab and shows the route, destination, estimated drive time/distance, and turn instructions. The Next step control advances the instruction manually; live GPS turn-by-turn recalculation and traffic-aware ETAs are not implemented.
- Quick places include OLFU Valenzuela Main Campus, SM City Valenzuela, South Supermarket Valenzuela, and Puregold Jr. Karuhatan.

## External service limits

- Public Nominatim is a community geocoding service. Search and reverse-geocoding requests are throttled to at most one request per second, and search is manual-submit only. Do not turn this into autocomplete or bulk place harvesting. The app origin is sent by the browser as the HTTP referrer; production geocoding at scale should use a dedicated provider or a self-hosted service.
- Public OSRM is best-effort and has no production uptime guarantee. A dedicated routing provider or self-hosted OSRM is recommended for a deployed/high-traffic app.
- OpenStreetMap data can be incomplete or out of date. Verify the pin and route in the real world.

Display attribution: © OpenStreetMap contributors. Route calculation: OSRM.

## Tests

```bash
npm test
npm run build
```

The `.env` file is intentionally not included in this archive. Copy `.env.example` to `.env` and enter your own server-side configuration if needed. Never commit API keys.

## Precision map pin controls

- In the Routes screen, choose whether the next pin is the starting point or destination.
- Tap/click the map to place a pin. On desktop, right-click also places the pin; on supported mobile browsers, long-press does the same.
- Drag the blue pin to fine-tune its exact coordinate. GABAY preserves the pin latitude/longitude for route calculation and uses OpenStreetMap reverse geocoding only to provide a nearby address label.
- The selected pin panel shows latitude, longitude, and a local pin ID. Use Copy coordinates to copy the coordinate pair.
- “My current location” continues to use device GPS as the route origin.
- Bottom navigation uses simple typographic symbols with text labels. The map theme control uses a sun/moon symbol.

The public Nominatim service is rate-limited and is not an exact parcel-address database. Reverse geocoding returns the closest suitable indexed OpenStreetMap object; it may identify a nearby street or building rather than the precise property. See https://operations.osmfoundation.org/policies/nominatim/ and https://nominatim.org/release-docs/develop/api/Reverse/.

## Routes travel modes

Choose **Commute** or **Personal Vehicle** at the top of the Routes screen. The selector is intentionally part of Routes, not Maps, and the selected mode is saved in local browser storage. Existing browsers that saved the old `car` value are automatically migrated to `personal-vehicle`.

- **Commute** calculates a mapped road-distance basis, then offers estimated public-transport fares and mapped boarding/alighting stop details where OpenStreetMap route data supports them.
- **Personal Vehicle** calculates a drivable road route, displays an estimated drive time and road distance, and provides a Start Personal Vehicle Navigation action that opens the active route on the Map screen. The estimate does not include live traffic or GPS-based turn progression.

The main map is also a destination picker: tap or right-click a map point (long-press on supported mobile browsers), then drag the pin to fine-tune its exact coordinates. GABAY reverse-geocodes the point for an address label and keeps the selected coordinates for routing. Choose **Route here** to open the Routes planner with that exact point as the destination. This does not provide live traffic, voice guidance, or automatic GPS navigation.


## Commute fare estimates and stop guidance

- In Commute mode, calculate a mapped road distance to see one-way and round-trip estimates for traditional/modern jeepneys, ordinary/air-conditioned city buses, and traditional/modern UV Express.
- Select any fare option to check OpenStreetMap route relations for the selected PUV family. When one mapped route relation contains an ordered stop near the origin and a later stop near the destination, GABAY displays the route name/ref, boarding stop, intermediate stops, alighting (get-off) stop, and approximate straight-line walking distances to/from those stops.
- Mapped boarding, intermediate, and alighting stops are marked on the Leaflet map. The blue line is still the OSRM road-distance reference; it is not presented as the PUV route trace.
- If no connecting OSM route relation is found, GABAY lists nearby stop objects as unverified candidates only. It explicitly does not claim that the chosen vehicle serves those stops or that the candidate is a safe/valid get-off point.
- The Philippine OpenStreetMap tagging guide uses `route=bus` for buses, jeepneys, multicabs, and UV Express. A matched relation therefore identifies an ordered public-transport corridor, but may not distinguish the selected bus/jeepney/UV Express subtype or traditional vs modern unit. Confirm the vehicle signboard, direction, and destination with the driver/conductor.
- Fare estimates remain indicative calculations using the OSRM road distance, not the exact PUV route length or operator quote. The passenger category selector applies an indicative 20% concessionary discount for students, senior citizens, and PWDs. Bring a valid ID to claim the applicable discount.
- Fare rates reflect reported LTFRB adjustments effective 28 September 2026: traditional jeepney ₱14 for the first 4 km + ₱2.00/km; modern jeepney ₱17 for the first 4 km + ₱2.40/km; ordinary city bus ₱15 for the first 5 km + ₱2.49/km; air-conditioned city bus ₱18 for the first 5 km + ₱2.98/km; traditional UV Express ₱2.60/km; modern UV Express ₱3.00/km. The app rounds estimated fares to the nearest ₱0.25.
- Tricycle and P2P fares are not calculated because they depend on local/operator-specific rates. Taxi and ride-hailing fares require live provider quotes. Rail fares are not guessed until the app can match the selected journey to actual stations and transfers.
- Transit-stop lookup runs only after a fare option is selected and caches repeat requests for the same route endpoints/mode during the session. It uses the community Overpass API, which is a shared best-effort service; production use should use a dedicated/self-hosted service or licensed transit feed, not rely on the public endpoint for guaranteed availability.

Fare-rate references:
- [UNTV News — LTFRB issues new fare matrix for PUVs (28 Sep 2026)](https://www.untvnews.com/news/ltfrb-issues-new-fare-matrix-for-puvs-transport-group-to-launch-nationwide-transport-strike)
- [Philstar — Jeepney, bus and UV Express fare changes (27 Sep 2026)](https://www.philstar.com/business/2026/09/27/2559277/jeepney-fares-p14-starting-sept-28-buses-taxis-tnvs-also-hike-rates/amp)
- [Philippine Information Agency — LTFRB reminds PUVs to display updated fare matrix (28 Sep 2026)](https://pia.gov.ph/news/ltfrb-reminds-puv-operators-drivers-to-display-updated-fare-matrix/)

Transit mapping references:
- [OpenStreetMap Philippines public-transport tagging](https://wiki.openstreetmap.org/wiki/Philippines/Public_transportation) — stop-position and shared-taxi stop tags.
- [OpenStreetMap route relation model](https://wiki.openstreetmap.org/wiki/Buses) — route relations can include stop members and road segments.
- [Overpass API public-service guidance](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) — shared-service quotas and fair-use expectations.
- [SakayPH Metro Manila GTFS repository](https://github.com/sakayph/gtfs) — a separate historical GTFS resource; this project currently queries OSM route relations rather than treating that old feed as live/current service data.


## AI chat image understanding

- Use the **＋** button in AI Chat to attach a photo from the device or camera. Images must be 5 MB or smaller.
- The image and your question are sent to the configured AI model using the chat-completions image input format. Set `VITE_VISION_MODEL` in `.env` to a vision-capable model supported by your API router. If it is omitted, the normal chat model is used and image support depends on that model.
- Gabay AI can describe visible clues and suggest a likely landmark/area when the image supports it. It must communicate uncertainty; an image cannot reliably reveal the photographer's exact or live GPS position. Use **My current location** in Routes for device GPS-based routing.
- Images are sent to the configured AI provider for analysis. Avoid uploading sensitive photos or images of other people without permission.
