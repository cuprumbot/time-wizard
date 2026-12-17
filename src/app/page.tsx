import CardSearch from "@/components/CardSearch";
import { loadFormatData } from "@/lib/csv";
import type { FormatId, LegalityStatus } from "@/lib/formats";

export default function HomePage() {
  const { banlists, cards } = loadFormatData();

  const compactCards: [string, string][] = cards.map((card) => [
    card.name,
    card.releaseDate,
  ]);

  const compactBanlists: Record<FormatId, [string, LegalityStatus][]> = {
    goat: Array.from(banlists.goat.entries()),
    edison: Array.from(banlists.edison.entries()),
    hat: Array.from(banlists.hat.entries()),
  };

  return <CardSearch cards={compactCards} banlists={compactBanlists} />;
}
