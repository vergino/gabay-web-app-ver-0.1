import { useState } from "react";
import GabayMap from "../components/GabayMap.jsx";
import { destinations } from "../data/network.js";
import { reverseGeocode } from "../lib/routing.js";
import { useTheme } from "../lib/theme.js";
import { isPersonalVehicleMode } from "../lib/travelMode.js";

export default function HomeScreen({ active, onPlan, navigation, plannedRoute, plannedTransitPlan, stepIndex, onNextStep, onEndTrip, travelMode = "commute" }) {
  const [query, setQuery] = useState("");
  const [pickedPoint, setPickedPoint] = useState(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [pickError, setPickError] = useState("");
  const { resolved, toggle } = useTheme();
  const isPersonalVehicle = isPersonalVehicleMode(travelMode);
  const submit = (event) => { event.preventDefault(); if (query.trim()) onPlan(query.trim()); };
  const currentStep = navigation?.steps?.[Math.min(stepIndex, Math.max(0, navigation.steps.length - 1))];
  const nextStep = () => onNextStep(Math.min(stepIndex + 1, Math.max(0, navigation.steps.length - 1)));
  const selectMapPoint = async ({ lat, lon }) => {
    const id = `home-pin-${lat.toFixed(6)}-${lon.toFixed(6)}`;
    setPickedPoint({ id, lat, lon, name: "Selected map point", shortName: "Selected map point", displayName: `${lat.toFixed(6)}, ${lon.toFixed(6)}` });
    setPickError("");
    setLookupBusy(true);
    try {
      const address = await reverseGeocode(lat, lon);
      setPickedPoint({ ...address, id, lat, lon, pinLat: lat, pinLon: lon, coordinateSource: "Leaflet map pin" });
    } catch {
      setPickError("Address lookup unavailable. The selected coordinates can still be used.");
    } finally { setLookupBusy(false); }
  };
  const routeToPicked = () => { if (pickedPoint) onPlan(pickedPoint); };
  return <div className={`home ${isPersonalVehicle ? "home-personal-vehicle-mode" : "home-commute-mode"}`}>
    <div className="home-topline">
      <button type="button" className="btn small secondary theme-toggle" onClick={toggle} aria-label={resolved === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={resolved === "dark" ? "Light mode" : "Dark mode"}><span aria-hidden="true">{resolved === "dark" ? "☼" : "☾"}</span></button>
    </div>
    <form className="search" onSubmit={submit}>
      <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Where do you want to go?" aria-label="Destination" />
      <button className="btn small" type="submit">Go</button>
    </form>
    {!navigation && <><h4 className="h">Usual places</h4><div className="chips scroll-x">{destinations.map(place => <button key={place.id} className="chip" onClick={() => onPlan(place.name)}>{place.shortName}</button>)}</div></>}
    {navigation && <div className={`nav-guidance ${isPersonalVehicle ? "nav-guidance-personal-vehicle" : ""}`}>
      <div className="nav-top"><span className="nav-turn" aria-hidden="true">↗</span><div className="grow"><span className="small">{stepIndex === 0 ? "UP NEXT" : "CONTINUE"}</span><strong>{currentStep?.instruction || `Continue to ${navigation.destination.name}`}</strong><span className="small">{currentStep ? `${Math.round(currentStep.distance)} m` : "Route guidance"}</span></div><div className="nav-eta"><strong>{navigation.durationMin}</strong><span>min</span></div></div>
      <div className="nav-bottom"><span>{navigation.destination.name} · {navigation.distanceKm.toFixed(1)} km</span><div className="row"><button className="link" onClick={nextStep} disabled={stepIndex >= navigation.steps.length - 1}>Next step</button><button className="link end-nav" onClick={onEndTrip}>End</button></div></div>
    </div>}
    <div className="map-wrap home-map-wrap"><GabayMap active={active} route={navigation || plannedRoute} transitPlan={plannedTransitPlan} selectable={!navigation} onMapPick={selectMapPoint} selectedMapPoint={pickedPoint} onStopSelect={!navigation ? place => onPlan(place.name) : undefined} />
      <div className="map-attribution">© OpenStreetMap contributors</div>
      {!navigation && <button type="button" className="map-location-button" onClick={() => { if (!navigator.geolocation) { setPickError("Location is not supported by this browser."); return; } navigator.geolocation.getCurrentPosition(({coords}) => selectMapPoint({lat:coords.latitude, lon:coords.longitude}), () => setPickError("Could not access your location. Check location permission."), {enableHighAccuracy:true, timeout:15000}); }} aria-label="Use my current location" title="My current location">◎</button>}
    </div>
    {!navigation && pickedPoint && <div className="home-picked-location card"><div className="home-picked-heading"><strong>{pickedPoint.name || "Selected location"}</strong><span>{lookupBusy ? "Finding address…" : "Map pin selected"}</span></div><p>{pickedPoint.displayName}</p><small>{Number(pickedPoint.lat).toFixed(6)}, {Number(pickedPoint.lon).toFixed(6)}</small><div className="row"><button className="btn small" type="button" onClick={routeToPicked}>Route here</button><button className="btn small secondary" type="button" onClick={() => setPickedPoint(null)}>Clear pin</button></div></div>}
    {pickError && <p className="muted small" role="status">{pickError}</p>}
    {!navigation && !pickedPoint && <div className="home-map-hint"><strong>{plannedRoute ? `${plannedRoute.origin.name} → ${plannedRoute.destination.name}` : isPersonalVehicle ? "Personal Vehicle" : "Commute"}</strong><span>{plannedRoute ? `${plannedRoute.distanceKm.toFixed(1)} km route · ${isPersonalVehicle ? `${plannedRoute.durationMin} min estimated drive` : "Commute route and stop details"}. Your planned route stays visible when switching tabs.` : isPersonalVehicle ? "Your personal-vehicle route will appear here after planning it in Routes." : "Select a place on the map or open Routes to plan your commute."}</span></div>}
  </div>;
}
