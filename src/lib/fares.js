/**
 * Metro Manila/Valenzuela PUV distance-based fare estimates.
 * Rates below reflect reported LTFRB fare adjustments effective 28 Sep 2026.
 * This calculates an indicative single-ride fare from a mapped road distance;
 * it does NOT establish that the vehicle route operates between the selected points.
 */
const fareRules = [
  {
    id: "jeep-traditional",
    name: "Traditional jeepney",
    group: "Jeepney",
    baseFare: 14,
    baseKm: 4,
    perKm: 2.0,
    formula: "₱14.00 first 4 km + ₱2.00 per succeeding km",
  },
  {
    id: "jeep-modern",
    name: "Modern jeepney",
    group: "Jeepney",
    baseFare: 17,
    baseKm: 4,
    perKm: 2.4,
    formula: "₱17.00 first 4 km + ₱2.40 per succeeding km",
  },
  {
    id: "bus-ordinary",
    name: "Ordinary city bus",
    group: "Bus",
    baseFare: 15,
    baseKm: 5,
    perKm: 2.49,
    formula: "₱15.00 first 5 km + ₱2.49 per succeeding km",
  },
  {
    id: "bus-aircon",
    name: "Air-conditioned city bus",
    group: "Bus",
    baseFare: 18,
    baseKm: 5,
    perKm: 2.98,
    formula: "₱18.00 first 5 km + ₱2.98 per succeeding km",
  },
  {
    id: "uv-traditional",
    name: "Traditional UV Express",
    group: "UV Express",
    perKm: 2.6,
    formula: "₱2.60 per km",
  },
  {
    id: "uv-modern",
    name: "Modern UV Express",
    group: "UV Express",
    perKm: 3.0,
    formula: "₱3.00 per km",
  },
];

// LTFRB fare guides use 25-centavo fare increments.
export function roundToNearestQuarter(amount) {
  return Math.round((amount + Number.EPSILON) * 4) / 4;
}

export function getFareEstimates(distanceKm, passengerType = "regular") {
  const distance = Number(distanceKm);
  if (!Number.isFinite(distance) || distance <= 0) return [];
  const discount = passengerType === "discounted" ? 0.8 : 1;

  return fareRules.map((rule) => {
    const regularFare = rule.baseFare != null
      ? rule.baseFare + Math.max(0, distance - rule.baseKm) * rule.perKm
      : distance * rule.perKm;
    const fare = roundToNearestQuarter(regularFare * discount);
    return {
      ...rule,
      fare,
      roundTripFare: roundToNearestQuarter(fare * 2),
      passengerType,
      isEstimate: true,
    };
  });
}

export const PUV_FARE_EFFECTIVE_DATE = "28 September 2026";
export const PUV_FARE_SOURCES = [
  "https://www.untvnews.com/news/ltfrb-issues-new-fare-matrix-for-puvs-transport-group-to-launch-nationwide-transport-strike",
  "https://www.philstar.com/business/2026/09/27/2559277/jeepney-fares-p14-starting-sept-28-buses-taxis-tnvs-also-hike-rates/amp",
];
