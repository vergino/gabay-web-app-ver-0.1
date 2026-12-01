export const TRAVEL_MODE = Object.freeze({
  COMMUTE: "commute",
  PERSONAL_VEHICLE: "personal-vehicle",
});

/**
 * Normalize saved and incoming travel-mode values.
 * The legacy "car" value is migrated to "personal-vehicle" so existing
 * browser preferences continue to work after the label/flow change.
 */
export function normalizeTravelMode(value) {
  if (value === "car" || value === TRAVEL_MODE.PERSONAL_VEHICLE) {
    return TRAVEL_MODE.PERSONAL_VEHICLE;
  }
  return TRAVEL_MODE.COMMUTE;
}

export function isPersonalVehicleMode(value) {
  return normalizeTravelMode(value) === TRAVEL_MODE.PERSONAL_VEHICLE;
}
