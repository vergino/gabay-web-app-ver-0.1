import { useEffect, useMemo, useRef, useState } from "react";
import { getFareEstimates, PUV_FARE_EFFECTIVE_DATE } from "../lib/fares.js";
import { findTransitItinerary, formatWalkingDistance } from "../lib/transit.js";

const money = (value) => `₱${Number(value).toFixed(2)}`;

function StopCard({ title, stop, walkLabel }) {
  if (!stop) return null;
  return <div className="transit-stop-card">
    <span className="transit-stop-kicker">{title}</span>
    <strong>{stop.name}</strong>
    {stop.displayName && <span>{stop.displayName}</span>}
    {walkLabel && <small>{walkLabel}</small>}
    <small className="transit-stop-coords">{Number(stop.lat).toFixed(6)}, {Number(stop.lon).toFixed(6)}</small>
  </div>;
}

export default function CommuteFareEstimates({ distanceKm, origin, destination, onTransitPlanChange, onMapScrollRequest }) {
  const [passengerType, setPassengerType] = useState("regular");
  const [selectedId, setSelectedId] = useState(null);
  const [transitResult, setTransitResult] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [lookupError, setLookupError] = useState("");
  const requestSequence = useRef(0);
  const estimates = useMemo(() => getFareEstimates(distanceKm, passengerType), [distanceKm, passengerType]);

  const selectFare = async (item) => {
    const sequence = ++requestSequence.current;
    setSelectedId(item.id);
    onMapScrollRequest?.();
    setTransitResult(null);
    setLookupError("");
    setLoadingId(item.id);
    onTransitPlanChange?.(null);
    try {
      const result = await findTransitItinerary({ origin, destination, fareOption: item });
      if (sequence !== requestSequence.current) return;
      setTransitResult({ item, result });
      onTransitPlanChange?.(result.matched ? result.route : result);
    } catch (error) {
      if (sequence !== requestSequence.current) return;
      setLookupError(error.message || "Could not load mapped public-transport stops. Please try again.");
    } finally {
      if (sequence === requestSequence.current) setLoadingId(null);
    }
  };

  const selectedResult = transitResult?.result;
  const selectedRoute = selectedResult?.route;

  return <section className="commute-fares card" aria-labelledby="commute-fares-title">
    <div className="commute-fares-header">
      <div>
        <h3 id="commute-fares-title">Estimated commute fares</h3>
        <p className="muted small">Select a vehicle to check its mapped boarding and exit stops</p>
      </div>
      <span className="badge">{Number(distanceKm).toFixed(1)} km</span>
    </div>

    <label className="fare-category-field" htmlFor="fare-category">
      <span>Passenger fare category</span>
      <select id="fare-category" value={passengerType} onChange={(event) => { requestSequence.current += 1; setLoadingId(null); setPassengerType(event.target.value); setTransitResult(null); setSelectedId(null); onTransitPlanChange?.(null); }}>
        <option value="regular">Regular passenger</option>
        <option value="discounted">Student / Senior Citizen / PWD (20% discount)</option>
      </select>
      {passengerType === "discounted" && <small>Bring a valid ID to claim the applicable discount.</small>}
    </label>

    <div className="fare-estimate-list">
      {estimates.map((item) => <button type="button" className={`fare-estimate fare-estimate-select ${selectedId === item.id ? "selected" : ""}`} key={item.id} onClick={() => selectFare(item)} disabled={Boolean(loadingId)} aria-expanded={selectedId === item.id}>
        <span className="fare-estimate-copy">
          <strong>{item.name}</strong>
          <span>{item.formula}</span>
          <small>{selectedId === item.id ? (loadingId === item.id ? "Checking mapped stops…" : "Selected · see boarding and exit pins on the map above") : "Select to see where to board and get off"}</small>
        </span>
        <span className="fare-estimate-price">
          <strong>{money(item.fare)}</strong>
          <span>one way</span>
          <small>{money(item.roundTripFare)} round trip</small>
        </span>
      </button>)}
    </div>

    <div className="transit-stop-details-anchor" aria-live="polite">
    {loadingId && <div className="transit-detail card" role="status">
      <strong>Finding mapped {transitResult?.item?.group || "public-transport"} routes and stops…</strong>
      <p className="muted small">Checking OpenStreetMap for a route with an ordered boarding stop and alighting stop near your selected places.</p>
    </div>}

    {lookupError && <div className="transit-detail transit-detail-warning" role="alert">
      <strong>Stop information unavailable</strong>
      <p>{lookupError}</p>
      <small>Fare estimate remains available, but the boarding and alighting points could not be checked.</small>
    </div>}

    {selectedResult && selectedRoute && <section className="transit-detail" aria-live="polite">
      <div className="transit-detail-heading">
        <div><span className="transit-stop-kicker">Mapped route candidate</span><h4>{selectedRoute.name}</h4></div>
        <span className="badge ok">Stops found</span>
      </div>
      {(selectedRoute.ref || selectedRoute.operator || selectedRoute.from || selectedRoute.to) && <p className="transit-route-meta">{[selectedRoute.ref && `Route ${selectedRoute.ref}`, selectedRoute.operator, selectedRoute.from && `From ${selectedRoute.from}`, selectedRoute.to && `To ${selectedRoute.to}`].filter(Boolean).join(" · ")}</p>}
      <div className="transit-stop-sequence">
        <StopCard title="BOARD HERE" stop={selectedRoute.boardingStop} walkLabel={`From your starting point: ${formatWalkingDistance(selectedRoute.walkToBoardMeters)} straight-line distance`} />
        <div className="transit-stop-middle"><span className="transit-stop-connector"/><span>Ride through {Math.max(0, selectedRoute.stops.length - 2)} mapped intermediate stop{selectedRoute.stops.length - 2 === 1 ? "" : "s"}</span></div>
        {selectedRoute.stops.length > 2 && <ol className="transit-intermediate-list">{selectedRoute.stops.slice(1, -1).map((stop) => <li key={stop.id}>{stop.name}</li>)}</ol>}
        <StopCard title="GET OFF HERE" stop={selectedRoute.alightingStop} walkLabel={`To your destination: ${formatWalkingDistance(selectedRoute.walkFromAlightMeters)} straight-line distance`} />
      </div>
      <div className="fare-notice transit-confirmation"><strong>Before boarding</strong><p>{selectedResult.note}</p></div>
      <p className="fare-source">Stop sequence source: OpenStreetMap route relation. The map marks the mapped stops; it does not prove live service, current operating hours, or real-time vehicle location.</p>
    </section>}

    {selectedResult && !selectedRoute && <section className="transit-detail" aria-live="polite">
      <div className="transit-detail-heading"><div><span className="transit-stop-kicker">Where to get off</span><h4>No connected route was confirmed</h4></div><span className="badge warn">Unverified</span></div>
      <p className="muted small">GABAY could not find an OpenStreetMap route relation connecting both ends of this trip. These are only the closest mapped stop candidates, not confirmed stops for the selected vehicle.</p>
      <div className="transit-candidate-grid">
        <div><strong>Near your starting point</strong>{selectedResult.boardingCandidates?.length ? selectedResult.boardingCandidates.slice(0, 2).map((stop) => <div className="transit-candidate" key={stop.id}><span>{stop.name}</span><small>{formatWalkingDistance(stop.distanceMeters)} away</small></div>) : <small>No nearby mapped stop was found.</small>}</div>
        <div><strong>Near your destination</strong>{selectedResult.alightingCandidates?.length ? selectedResult.alightingCandidates.slice(0, 3).map((stop) => <div className="transit-candidate" key={stop.id}><span>{stop.name}</span><small>{formatWalkingDistance(stop.distanceMeters)} away</small></div>) : <small>No nearby mapped stop was found.</small>}</div>
      </div>
      <div className="fare-notice transit-detail-warning"><strong>Do not treat these as a confirmed alighting point</strong><p>{selectedResult.note} Ask the driver or conductor whether the vehicle passes your destination and where you should get off.</p></div>
    </section>}
    </div>

    <div className="fare-notice">
      <strong>Fare and route accuracy</strong>
      <p>The fare is a distance-based estimate, not a quoted fare. Stop details are looked up only after you select a vehicle. A connected route is shown only when OpenStreetMap contains an ordered route relation with stops near both trip endpoints. If no relation exists, GABAY labels nearby stops as unverified candidates instead of inventing a boarding or exit point.</p>
    </div>
    <p className="fare-source">Fare basis: published LTFRB adjustments effective {PUV_FARE_EFFECTIVE_DATE}. Fares are rounded to the nearest ₱0.25. Rates may change; confirm the posted fare matrix before boarding.</p>
    <p className="fare-source">OSM's shared-taxi route category may not distinguish jeepney from UV Express or traditional from modern units. Mapped route availability and stop names depend on contributor coverage. Tricycle, P2P, taxi, ride-hailing, and rail fares are not included in this estimate.</p>
  </section>;
}
