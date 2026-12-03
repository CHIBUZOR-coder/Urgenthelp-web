// Curated quick-select landmarks for the location picker. Nearby-helper
// matching only ever uses latitude/longitude (verified against the live
// backend) — these exist purely to give users a fast, zero-network way to
// set accurate coordinates without typing, the same way ride-hailing apps
// offer "popular places" chips above a search box.
//
// Lagos-only for now since that's where the current helper/category data
// lives; extend this array (new city, same shape) as coverage grows.
export interface Landmark {
  label: string;
  latitude: number;
  longitude: number;
}

// Haversine distance in km — used to show the nearest landmarks first once
// the device's location is known, instead of a fixed city-wide order that's
// equally irrelevant no matter where in Lagos the user actually is.
function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

export function landmarksNear(latitude: number | null, longitude: number | null): Landmark[] {
  if (latitude == null || longitude == null) return LAGOS_LANDMARKS;
  return [...LAGOS_LANDMARKS].sort(
    (a, b) => distanceKm(latitude, longitude, a.latitude, a.longitude) - distanceKm(latitude, longitude, b.latitude, b.longitude)
  );
}

export const LAGOS_LANDMARKS: Landmark[] = [
  { label: 'Ikeja Under-Bridge', latitude: 6.6018, longitude: 3.3515 },
  { label: 'Lekki Toll Gate', latitude: 6.4349, longitude: 3.4737 },
  { label: 'Ojuelegba Bus-Stop', latitude: 6.5083, longitude: 3.362 },
  { label: 'Oshodi Bus Terminal', latitude: 6.555, longitude: 3.348 },
  { label: 'Computer Village, Ikeja', latitude: 6.5953, longitude: 3.3364 },
  { label: 'National Theatre, Iganmu', latitude: 6.4698, longitude: 3.3764 },
  { label: 'Murtala Muhammed Airport', latitude: 6.5774, longitude: 3.3212 },
  { label: 'Tafawa Balewa Square', latitude: 6.4521, longitude: 3.3958 },
  { label: 'Third Mainland Bridge (Adeniji)', latitude: 6.4698, longitude: 3.4015 },
  { label: 'Mile 2 Bus Stop', latitude: 6.4698, longitude: 3.298 },
  { label: 'Yaba Bus Stop', latitude: 6.5095, longitude: 3.3711 },
  { label: 'Berger Bus Stop, Ojota', latitude: 6.5724, longitude: 3.3792 },
  { label: 'Ajah Roundabout', latitude: 6.4698, longitude: 3.5706 },
  { label: 'National Stadium, Surulere', latitude: 6.4986, longitude: 3.3608 },
  { label: 'Festac Town Gate', latitude: 6.4615, longitude: 3.2847 },
  { label: 'Allen Avenue, Ikeja', latitude: 6.6007, longitude: 3.3517 },
  { label: 'Falomo Bridge, Victoria Island', latitude: 6.4531, longitude: 3.4223 },
  { label: 'Apapa Wharf', latitude: 6.4472, longitude: 3.3598 },
  { label: 'Agege Motor Road', latitude: 6.6155, longitude: 3.3195 },
  { label: 'Ikorodu Garage', latitude: 6.6018, longitude: 3.5106 },
];
