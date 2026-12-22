import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  const vercelCountry = request.headers.get("x-vercel-ip-country") || "";
  const cfCountry = request.headers.get("cf-ipcountry") || "";
  const rawCountry = (vercelCountry || cfCountry).trim().toUpperCase();

  let locale: "en" | "id" = "en";
  if (rawCountry === "ID") {
    locale = "id";
  } else if (!rawCountry) {
    const acceptLang = (request.headers.get("accept-language") || "").toLowerCase();
    if (acceptLang.startsWith("id") || acceptLang.includes(",id")) {
      locale = "id";
    }
  }

  return NextResponse.json(
    {
      country: rawCountry || "UNSET",
      locale,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
