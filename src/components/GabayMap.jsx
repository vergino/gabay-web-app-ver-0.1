import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { destinations } from "../data/network.js";

const pinIcon = L.divIcon({ className: "gabay-pin-icon", html: '<span class="gabay-pin"></span>', iconSize: [28, 38], iconAnchor: [14, 36] });

function MapEffects({ active, route, transitPlan, selectedMapPoint, selectedOrigin, selectedDestination }) {
  const map = useMap();
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      const transitPoints = transitPlan?.stops?.length ? transitPlan.stops : [...(transitPlan?.boardingCandidates || []), ...(transitPlan?.alightingCandidates || [])];
      if (transitPoints.length) map.fitBounds(transitPoints.map((stop) => [stop.lat, stop.lon]), { padding: [54, 54], maxZoom: 17 });
      else if (route?.coordinates?.length) map.fitBounds(route.coordinates, { padding: [42, 42], maxZoom: 17 });
      else if (selectedMapPoint) map.setView([selectedMapPoint.lat, selectedMapPoint.lon], 18, { animate: true });
      else if (selectedOrigin && selectedDestination) map.fitBounds([[selectedOrigin.lat, selectedOrigin.lon], [selectedDestination.lat, selectedDestination.lon]], { padding: [32, 32], maxZoom: 16 });
      else if (selectedDestination) map.setView([selectedDestination.lat, selectedDestination.lon], 16, { animate: true });
      else if (selectedOrigin) map.setView([selectedOrigin.lat, selectedOrigin.lon], 16, { animate: true });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [active, map, route, transitPlan, selectedMapPoint, selectedOrigin, selectedDestination]);
  return null;
}

function MapPickEvents({ onMapPick }) {
  useMapEvents({
    click(event) { onMapPick?.({ lat: event.latlng.lat, lon: event.latlng.lng, method: "tap" }); },
    contextmenu(event) { onMapPick?.({ lat: event.latlng.lat, lon: event.latlng.lng, method: "long-press/right-click" }); },
  });
  return null;
}

export default function GabayMap({ active = true, route = null, transitPlan = null, onStopSelect, selectable = false, onMapPick, selectedMapPoint = null, selectedOrigin = null, selectedDestination = null }) {
  const center = route?.coordinates?.length ? route.coordinates[0] : [14.6855, 120.977];
  const updateDraggedPin = (event) => {
    const point = event.target.getLatLng();
    onMapPick?.({ lat: point.lat, lon: point.lng, method: "dragged-pin" });
  };
  return (
    <MapContainer center={center} zoom={14} className="map" scrollWheelZoom tapHold doubleClickZoom>
      <MapEffects active={active} route={route} transitPlan={transitPlan} selectedMapPoint={selectedMapPoint} selectedOrigin={selectedOrigin} selectedDestination={selectedDestination} />
      {selectable && <MapPickEvents onMapPick={onMapPick} />}
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap contributors" maxZoom={19} />
      {route?.coordinates?.length > 1 && <Polyline positions={route.coordinates} pathOptions={{ color: "#1677ff", weight: 7, opacity: .92, lineCap: "round", lineJoin: "round" }} />}
      {!route && destinations.map((place) => <CircleMarker key={place.id} center={[place.lat, place.lon]} radius={6} pathOptions={{ color: "#fff", weight: 2, fillOpacity: 1, fillColor: "#16845b" }} eventHandlers={onStopSelect ? { click: () => onStopSelect(place) } : undefined}><Tooltip direction="top" offset={[0, -6]}>{place.name}</Tooltip></CircleMarker>)}
      {!route && selectedOrigin && <CircleMarker center={[selectedOrigin.lat, selectedOrigin.lon]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: "#16845b", fillOpacity: 1 }}><Tooltip>Start: {selectedOrigin.name}</Tooltip></CircleMarker>}
      {!route && selectedDestination && <CircleMarker center={[selectedDestination.lat, selectedDestination.lon]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: "#d32f2f", fillOpacity: 1 }}><Tooltip>Destination: {selectedDestination.name}</Tooltip></CircleMarker>}
      {route?.origin && <CircleMarker center={[route.origin.lat, route.origin.lon]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: "#16845b", fillOpacity: 1 }}><Tooltip>Start: {route.origin.name}</Tooltip></CircleMarker>}
      {route?.destination && <CircleMarker center={[route.destination.lat, route.destination.lon]} radius={9} pathOptions={{ color: "#fff", weight: 2, fillColor: "#d32f2f", fillOpacity: 1 }}><Tooltip>Destination: {route.destination.name}</Tooltip></CircleMarker>}
      {transitPlan?.stops?.map((stop, index) => {
        const isBoard = stop.id === transitPlan.boardingStop?.id;
        const isAlight = stop.id === transitPlan.alightingStop?.id;
        const fillColor = isBoard ? "#16845b" : isAlight ? "#d32f2f" : "#e0a000";
        const label = isBoard ? `BOARD · ${stop.name}` : isAlight ? `GET OFF · ${stop.name}` : `${index + 1}. ${stop.name}`;
        return <CircleMarker key={stop.id} center={[stop.lat, stop.lon]} radius={isBoard || isAlight ? 9 : 6} pathOptions={{ color: "#fff", weight: 2, fillColor, fillOpacity: 1 }}><Tooltip direction="top">{label}</Tooltip><Popup><strong>{label}</strong><br/><span>{Number(stop.lat).toFixed(6)}, {Number(stop.lon).toFixed(6)}</span></Popup></CircleMarker>;
      })}
      {Array.from(new Map([...(transitPlan?.boardingCandidates || []), ...(transitPlan?.alightingCandidates || [])].map((stop) => [stop.id, stop])).values()).map((stop) => <CircleMarker key={`candidate-${stop.id}`} center={[stop.lat, stop.lon]} radius={7} pathOptions={{ color: "#fff", weight: 2, fillColor: "#e0a000", fillOpacity: 1 }}><Tooltip>{`Unverified stop candidate · ${stop.name}`}</Tooltip><Popup><strong>Unverified stop candidate</strong><br/><span>{stop.name}</span><br/><small>{Number(stop.lat).toFixed(6)}, {Number(stop.lon).toFixed(6)}</small></Popup></CircleMarker>)}
      {selectable && selectedMapPoint && <Marker position={[selectedMapPoint.lat, selectedMapPoint.lon]} icon={pinIcon} draggable eventHandlers={{ dragend: updateDraggedPin }}><Popup><div className="map-pick-popup"><strong>{selectedMapPoint.shortName || selectedMapPoint.name || "Selected pin"}</strong><span>{selectedMapPoint.displayName || "Address lookup pending"}</span><small>Lat {Number(selectedMapPoint.lat).toFixed(6)} · Lon {Number(selectedMapPoint.lon).toFixed(6)}</small><small>{selectedMapPoint.id || "Custom coordinate"}</small><em>Drag this pin to fine-tune the position.</em></div></Popup></Marker>}
    </MapContainer>
  );
}
