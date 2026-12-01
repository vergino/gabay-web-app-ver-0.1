import { useEffect } from "react";
import { actions, getState, useStore } from "./store.js";

const mq = window.matchMedia("(prefers-color-scheme: dark)");
export const resolveTheme = (pref) => (pref === "system" ? (mq.matches ? "dark" : "light") : pref);
export const applyTheme = (pref) => { document.documentElement.dataset.theme = resolveTheme(pref); };

/** Call once at startup (before render) to avoid a light flash. */
export const initTheme = () => applyTheme(getState().theme);

export function useTheme() {
  const { theme } = useStore();
  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const onChange = () => applyTheme("system"); // follow the OS while on "system"
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const resolved = resolveTheme(theme);
  return {
    theme, resolved, set: actions.setTheme,
    toggle: () => actions.setTheme(resolved === "dark" ? "light" : "dark"),
  };
}
