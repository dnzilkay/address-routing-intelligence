import { NextRequest, NextResponse } from "next/server";
import { rankSyntheticHubs } from "@/lib/routing";
import { fetchWithTimeout } from "@/lib/server-fetch";

const COORDINATES_ENDPOINT =
  "https://api.turkiyeapi.com/api/coordinates";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

type UnknownRecord = Record<string, unknown>;

type ValidatedSuggestion = {
  tkgmId: string;
  type: string;
  label: string;
  fullAddress: string;
  streetId: string | null;
};

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === "object" && value !== null
    ? (value as UnknownRecord)
    : null;
}

function boundedText(value: unknown, maximumLength: number) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 && text.length <= maximumLength ? text : null;
}

function validateSuggestion(value: unknown): ValidatedSuggestion | null {
  const item = asRecord(value);
  if (!item) return null;

  const tkgmId = boundedText(item.tkgmId, 80);
  const type = boundedText(item.type, 40);
  const label = boundedText(item.label, 160);
  const fullAddress = boundedText(item.fullAddress, 320);
  const streetId = boundedText(item.streetId, 80);

  if (
    !tkgmId ||
    !type ||
    !label ||
    !fullAddress ||
    !TOKEN_PATTERN.test(tkgmId) ||
    !TOKEN_PATTERN.test(type)
  ) {
    return null;
  }

  return {
    tkgmId,
    type,
    label,
    fullAddress,
    streetId:
      streetId && TOKEN_PATTERN.test(streetId) ? streetId : null,
  };
}

async function fetchCoordinates(type: string, tkgmId: string) {
  const endpoint = `${COORDINATES_ENDPOINT}/${encodeURIComponent(type)}/${encodeURIComponent(tkgmId)}`;
  const response = await fetchWithTimeout(
    endpoint,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
      redirect: "manual",
    },
    8_000,
  );

  if (response.status >= 300 && response.status < 400) {
    throw new Error("Coordinate service attempted a redirect");
  }

  if (!response.ok) {
    throw new Error(`Coordinate service returned ${response.status}`);
  }

  const payload = asRecord(await response.json());
  const data = asRecord(payload?.data);
  const coordinates = asRecord(data?.coordinates);
  const latitude = coordinates?.lat;
  const longitude = coordinates?.lng;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < 35 ||
    latitude > 43 ||
    longitude < 25 ||
    longitude > 46
  ) {
    throw new Error("Coordinate response is invalid");
  }

  return {
    latitude,
    longitude,
    label: boundedText(data?.label, 160),
    fullAddress: boundedText(data?.fullAddress, 320),
  };
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 4_096) {
    return NextResponse.json(
      { error: "İstek gövdesi izin verilen boyutu aşıyor." },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  let suggestion: ValidatedSuggestion | null = null;
  try {
    suggestion = validateSuggestion(await request.json());
  } catch {
    suggestion = null;
  }

  if (!suggestion) {
    return NextResponse.json(
      { error: "Geçerli bir adres önerisi seçmelisin." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    let coordinates;
    let coordinatePrecision: "exact" | "street-fallback" = "exact";

    try {
      coordinates = await fetchCoordinates(
        suggestion.type,
        suggestion.tkgmId,
      );
    } catch (error) {
      if (suggestion.type !== "numarataj" || !suggestion.streetId) {
        throw error;
      }

      coordinates = await fetchCoordinates("sokak", suggestion.streetId);
      coordinatePrecision = "street-fallback";
    }

    const rankedHubs = rankSyntheticHubs(
      coordinates.latitude,
      coordinates.longitude,
    );

    return NextResponse.json(
      {
        address: {
          label: coordinates.label ?? suggestion.label,
          fullAddress: coordinates.fullAddress ?? suggestion.fullAddress,
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          coordinatePrecision,
        },
        nearestHub: rankedHubs[0],
        alternatives: rankedHubs.slice(0, 3),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Bu adres için koordinat bulunamadı. Başka bir öneri deneyebilirsin.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
