import { NextResponse } from "next/server";
import { loadFormatData } from "@/lib/csv";
import { evaluateCardLegality } from "@/lib/legality";
import { fetchCardFromYgoProDeck } from "@/lib/ygoprodeck";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("name")?.trim() ?? "";

  if (!query) {
    return NextResponse.json(
      { error: "Missing name parameter" },
      { status: 400 }
    );
  }

  const { banlists, cardsByLowerName } = loadFormatData();
  const localCard = cardsByLowerName.get(query.toLowerCase());

  if (localCard) {
    return NextResponse.json({
      found: true,
      name: localCard.name,
      formats: evaluateCardLegality(
        localCard.name,
        localCard.releaseDate,
        banlists
      ),
    });
  }

  try {
    const external = await fetchCardFromYgoProDeck(query);
    if (!external.found || !external.name) {
      return NextResponse.json({ found: false, query, formats: [] });
    }

    return NextResponse.json({
      found: true,
      name: external.name,
      formats: evaluateCardLegality(
        external.name,
        external.releaseDate ?? null,
        banlists
      ),
    });
  } catch {
    return NextResponse.json(
      { error: "Card lookup failed" },
      { status: 502 }
    );
  }
}
