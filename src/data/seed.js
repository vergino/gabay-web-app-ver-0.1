export const seedReports = [
  { id: 1, type: "DELAY", place: "Quirino Highway", details: "Heavy traffic mula Fairview patungong McArthur.", time: "2:15 PM", verified: true },
  { id: 2, type: "ROUTE_CHANGE", place: "McArthur Station", details: "Temporary reroute ng kongoy jeep sa side road.", time: "1:40 PM", verified: true },
  { id: 3, type: "HAZARD", place: "Dapdap Terminal", details: "Malamig na ulan, may baha sa tapat ng terminal.", time: "12:05 PM", verified: false },
];

export const seedTrips = [
  { id: "t1", dest: "SM City Fairview", fare: 30, minutes: 38, rating: 5, time: "Yesterday 6:20 PM" },
  { id: "t2", dest: "Novaliches", fare: 28, minutes: 26, rating: 4, time: "Mon 8:05 AM" },
];

export const seedSaved = [{ name: "Batasan Grand Central", category: "Favorite" }];
