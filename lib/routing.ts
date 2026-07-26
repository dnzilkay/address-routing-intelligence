export type SyntheticHub = {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  regionCode: string;
  demoZone: string;
  nodeRole: "Ana düğüm" | "Bölgesel düğüm";
  capacityLabel: "Düşük yoğunluk" | "Orta yoğunluk" | "Yüksek yoğunluk";
  networkDensity: "Seyrek" | "Dengeli" | "Yoğun";
  coverageRadiusKm: number;
  serviceWindow: string;
  referencePointCount: number;
};

export type RankedHub = SyntheticHub & {
  distanceKm: number;
};

export const SYNTHETIC_HUBS: readonly SyntheticHub[] = [
  {
    id: "demo-hub-istanbul-europe",
    name: "Marmara Kuzey Hub",
    city: "İstanbul / Avrupa",
    latitude: 41.0698,
    longitude: 28.7797,
    regionCode: "MRM-N1",
    demoZone: "Demo Bölge 01",
    nodeRole: "Ana düğüm",
    capacityLabel: "Yüksek yoğunluk",
    networkDensity: "Yoğun",
    coverageRadiusKm: 82,
    serviceWindow: "06:00–23:00",
    referencePointCount: 1840,
  },
  {
    id: "demo-hub-istanbul-anatolia",
    name: "Marmara Doğu Hub",
    city: "İstanbul / Anadolu",
    latitude: 40.9339,
    longitude: 29.2922,
    regionCode: "MRM-E2",
    demoZone: "Demo Bölge 02",
    nodeRole: "Ana düğüm",
    capacityLabel: "Yüksek yoğunluk",
    networkDensity: "Yoğun",
    coverageRadiusKm: 74,
    serviceWindow: "06:00–23:00",
    referencePointCount: 1625,
  },
  {
    id: "demo-hub-ankara",
    name: "İç Anadolu Hub",
    city: "Ankara",
    latitude: 39.9719,
    longitude: 32.8102,
    regionCode: "ICA-C1",
    demoZone: "Demo Bölge 03",
    nodeRole: "Ana düğüm",
    capacityLabel: "Yüksek yoğunluk",
    networkDensity: "Yoğun",
    coverageRadiusKm: 118,
    serviceWindow: "06:30–22:30",
    referencePointCount: 1410,
  },
  {
    id: "demo-hub-izmir",
    name: "Ege Hub",
    city: "İzmir",
    latitude: 38.4654,
    longitude: 27.1923,
    regionCode: "EGE-W1",
    demoZone: "Demo Bölge 04",
    nodeRole: "Ana düğüm",
    capacityLabel: "Orta yoğunluk",
    networkDensity: "Yoğun",
    coverageRadiusKm: 96,
    serviceWindow: "06:30–22:00",
    referencePointCount: 1260,
  },
  {
    id: "demo-hub-bursa",
    name: "Güney Marmara Hub",
    city: "Bursa",
    latitude: 40.2142,
    longitude: 29.0601,
    regionCode: "MRM-S3",
    demoZone: "Demo Bölge 05",
    nodeRole: "Bölgesel düğüm",
    capacityLabel: "Orta yoğunluk",
    networkDensity: "Dengeli",
    coverageRadiusKm: 88,
    serviceWindow: "07:00–21:30",
    referencePointCount: 890,
  },
  {
    id: "demo-hub-antalya",
    name: "Akdeniz Batı Hub",
    city: "Antalya",
    latitude: 36.9128,
    longitude: 30.6675,
    regionCode: "AKD-W1",
    demoZone: "Demo Bölge 06",
    nodeRole: "Bölgesel düğüm",
    capacityLabel: "Orta yoğunluk",
    networkDensity: "Dengeli",
    coverageRadiusKm: 104,
    serviceWindow: "07:00–22:00",
    referencePointCount: 760,
  },
  {
    id: "demo-hub-adana",
    name: "Akdeniz Doğu Hub",
    city: "Adana",
    latitude: 36.9964,
    longitude: 35.3976,
    regionCode: "AKD-E2",
    demoZone: "Demo Bölge 07",
    nodeRole: "Bölgesel düğüm",
    capacityLabel: "Orta yoğunluk",
    networkDensity: "Dengeli",
    coverageRadiusKm: 112,
    serviceWindow: "07:00–21:30",
    referencePointCount: 680,
  },
  {
    id: "demo-hub-gaziantep",
    name: "Güneydoğu Hub",
    city: "Gaziantep",
    latitude: 37.0579,
    longitude: 37.3781,
    regionCode: "GDA-E1",
    demoZone: "Demo Bölge 08",
    nodeRole: "Bölgesel düğüm",
    capacityLabel: "Düşük yoğunluk",
    networkDensity: "Seyrek",
    coverageRadiusKm: 126,
    serviceWindow: "07:30–21:00",
    referencePointCount: 420,
  },
] as const;

function degreesToRadians(value: number) {
  return (value * Math.PI) / 180;
}

export function haversineDistanceKm(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
) {
  const earthRadiusKm = 6371.0088;
  const latitudeDelta = degreesToRadians(latitudeB - latitudeA);
  const longitudeDelta = degreesToRadians(longitudeB - longitudeA);
  const startLatitude = degreesToRadians(latitudeA);
  const endLatitude = degreesToRadians(latitudeB);

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) *
      Math.cos(endLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return (
    2 *
    earthRadiusKm *
    Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
}

export function rankSyntheticHubs(
  latitude: number,
  longitude: number,
): RankedHub[] {
  return SYNTHETIC_HUBS.map((hub) => ({
    ...hub,
    distanceKm: haversineDistanceKm(
      latitude,
      longitude,
      hub.latitude,
      hub.longitude,
    ),
  })).sort((hubA, hubB) => hubA.distanceKm - hubB.distanceKm);
}
