import { useSyncExternalStore } from "react";
import { seedReports, seedTrips, seedSaved } from "../data/seed.js";

const KEY = "gabay_state_v1";
const defaults = { userName: "", profileName: "", profilePhoto: "", email: "", phone: "", consent: false, lang: "en", theme: "system", reports: [], trips: [], saved: [] };

function load() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { ...defaults }; }
}

let state = load();
const listeners = new Set();

function set(patch) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full/blocked */ }
  listeners.forEach((l) => l());
}

const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
const getSnapshot = () => state;
export const getState = getSnapshot;

/** Single reactive source of truth — screens re-render automatically (no manual re-querying). */
export const useStore = () => useSyncExternalStore(subscribe, getSnapshot);

export const nowLabel = () =>
  new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const actions = {
  login: (userName, consent) => set(s => ({ userName, profileName: s.profileName || userName, consent })),
  updateProfile: (patch) => set(patch),
  logout: () => set({ userName: "", consent: false }),
  setConsent: (consent) => set({ consent }),
  setLang: (lang) => set({ lang }),
  setTheme: (theme) => set({ theme }),
  addReport: (type, place, details) =>
    set((s) => ({ reports: [{ id: Date.now(), type, place, details, time: nowLabel(), verified: false }, ...s.reports] })),
  addTrip: (t) =>
    set((s) => ({ trips: [{ id: String(Date.now()), time: nowLabel(), ...t }, ...s.trips] })),
  addSaved: (name) =>
    set((s) => ({ saved: [{ name, category: "Saved" }, ...s.saved] })),
};

// Seed + user data, combined where it's read.
export const allReports = (s) => [...s.reports, ...seedReports];
export const allTrips = (s) => [...s.trips, ...seedTrips];
export const allSaved = (s) => [...s.saved, ...seedSaved];
