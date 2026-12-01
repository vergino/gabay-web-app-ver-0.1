import { useCallback, useState } from "react";
import { useStore, actions } from "./lib/store.js";
import { findDest } from "./data/network.js";
import { useTheme } from "./lib/theme.js";
import LoginScreen from "./screens/LoginScreen.jsx";
import HomeScreen from "./screens/HomeScreen.jsx";
import RoutePlannerScreen from "./screens/RoutePlannerScreen.jsx";
import AiChatScreen from "./screens/AiChatScreen.jsx";
import ReportsScreen from "./screens/ReportsScreen.jsx";
import ProfileScreen from "./screens/ProfileScreen.jsx";
import { normalizeTravelMode } from "./lib/travelMode.js";

const TABS = [{ label: "Map", symbol: "⌖" }, { label: "Routes", symbol: "↗" }, { label: "AI", symbol: "✳" }, { label: "Reports", symbol: "▤" }, { label: "Profile", symbol: "○" }];

export default function App() {
  const { userName } = useStore();
  useTheme();
  const [tab, setTab] = useState(0);
  const [request, setRequest] = useState({ dest: null, n: 0 });
  const [navigation, setNavigation] = useState(null);
  const [plannedRoute, setPlannedRoute] = useState(null);
  const [plannedTransitPlan, setPlannedTransitPlan] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [travelMode, setTravelMode] = useState(() => {
    const normalized = normalizeTravelMode(localStorage.getItem("gabay-travel-mode"));
    // Persist the normalized value to migrate the previous "car" preference.
    localStorage.setItem("gabay-travel-mode", normalized);
    return normalized;
  });
  const changeTravelMode = mode => {
    const normalized = normalizeTravelMode(mode);
    setTravelMode(normalized);
    localStorage.setItem("gabay-travel-mode", normalized);
  };
  const onPlan = useCallback(value => {
    const destination = value && typeof value === "object" ? value : (findDest(value) ?? value);
    setRequest(r => ({ dest: destination, n: r.n + 1 }));
    setTab(1);
  }, []);
  const handleRouteStateChange = useCallback((route, transit) => { setPlannedRoute(route); setPlannedTransitPlan(transit); }, []);
  const startNavigation = route => { setNavigation(route); setStepIndex(0); setTab(0); };
  const endTrip = () => {
    if (navigation) actions.addTrip({ dest: navigation.destination.name, distanceKm: navigation.distanceKm, minutes: navigation.durationMin, fare: null, rating: null });
    setNavigation(null);
    setStepIndex(0);
    setTab(0);
  };
  if (!userName) return <LoginScreen />;
  return <div className="app"><main>
    <section hidden={tab !== 0}><HomeScreen active={tab === 0} onPlan={onPlan} navigation={navigation} plannedRoute={plannedRoute} plannedTransitPlan={plannedTransitPlan} stepIndex={stepIndex} onNextStep={setStepIndex} onEndTrip={endTrip} travelMode={travelMode} /></section>
    <section hidden={tab !== 1}><RoutePlannerScreen request={request} onStart={startNavigation} travelMode={travelMode} onTravelModeChange={changeTravelMode} onRouteStateChange={handleRouteStateChange} /></section>
    <section hidden={tab !== 2}><AiChatScreen /></section>
    <section hidden={tab !== 3}><ReportsScreen /></section>
    <section hidden={tab !== 4}><ProfileScreen /></section>
  </main><nav className="tabs" aria-label="Main navigation">{TABS.map(({ label, symbol }, i) => <button key={label} className={tab === i ? "tab active" : "tab"} onClick={() => setTab(i)} aria-current={tab === i ? "page" : undefined}><span className="tab-icon" aria-hidden="true">{symbol}</span><span className="tab-label">{label}</span></button>)}</nav></div>;
}
