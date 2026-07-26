import { NextRequest, NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/server-fetch";

const AUTOCOMPLETE_ENDPOINT =
  "https://api.turkiyeapi.com/api/autocomplete";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

type UnknownRecord = Record<string, unknown>;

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

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (query.length < 3 || query.length > 120) {
    return NextResponse.json(
      { error: "Adres sorgusu 3–120 karakter arasında olmalı." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const endpoint = new URL(AUTOCOMPLETE_ENDPOINT);
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("limit", "6");

  try {
    const upstreamResponse = await fetchWithTimeout(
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

    if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) {
      throw new Error("Address service attempted a redirect");
    }

    if (!upstreamResponse.ok) {
      throw new Error(`Address service returned ${upstreamResponse.status}`);
    }

    const payload = asRecord(await upstreamResponse.json());
    const data = Array.isArray(payload?.data) ? payload.data : [];

    const suggestions = data.flatMap((entry) => {
      const item = asRecord(entry);
      if (!item) return [];

      const tkgmId = boundedText(item.tkgm_id, 80);
      const type = boundedText(item.type, 40);
      const label = boundedText(item.label, 160);
      const fullAddress = boundedText(item.fullAddress, 320);

      if (
        !tkgmId ||
        !type ||
        !label ||
        !fullAddress ||
        !TOKEN_PATTERN.test(tkgmId) ||
        !TOKEN_PATTERN.test(type)
      ) {
        return [];
      }

      const streetId = boundedText(item.sokak_id, 80);

      return [
        {
          tkgmId,
          type,
          label,
          fullAddress,
          city: boundedText(item.il_name, 80),
          district: boundedText(item.ilce_name, 100),
          streetId:
            streetId && TOKEN_PATTERN.test(streetId) ? streetId : null,
        },
      ];
    });

    return NextResponse.json(
      { suggestions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Adres servisine şu anda ulaşılamıyor. Biraz sonra tekrar deneyebilirsin.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
