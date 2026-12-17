import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadFormatData, parseCsv } from "../src/lib/csv.ts";
import { FORMATS } from "../src/lib/formats.ts";
import { evaluateCardLegality } from "../src/lib/legality.ts";

describe("CSV parsing and data integrity", () => {
  it("parses quoted fields with commas and escaped quotes", () => {
    const rows = parseCsv(
      'card_name,release_date\n"Brionac, Dragon of the Ice Barrier",2009-11-01\n"Maxx ""C""",2011-02-11\n'
    );
    assert.equal(rows.length, 3);
    assert.deepEqual(rows[1], [
      "Brionac, Dragon of the Ice Barrier",
      "2009-11-01",
    ]);
    assert.deepEqual(rows[2], ['Maxx "C"', "2011-02-11"]);
  });

  it("has valid sorted cards.csv and non-empty banlists per format", () => {
    const cardsPath = path.join(process.cwd(), "data/cards.csv");
    const cardRows = parseCsv(fs.readFileSync(cardsPath, "utf8")).slice(1);
    assert.ok(cardRows.length > 6000, "cards.csv should contain full card pool");

    const seen = new Set<string>();
    const hatCutoff = FORMATS[FORMATS.length - 1].cutoffDate;
    for (let i = 0; i < cardRows.length; i++) {
      const [name, date] = cardRows[i];
      assert.ok(name.length > 0);
      assert.ok(!seen.has(name), `Duplicate card in cards.csv: ${name}`);
      seen.add(name);
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(
        date <= hatCutoff,
        `${name} (${date}) exceeds HAT cutoff (${hatCutoff})`
      );
      if (i > 0) {
        assert.ok(
          cardRows[i - 1][0].localeCompare(name) <= 0,
          `cards.csv not sorted alphabetically at ${name}`
        );
      }
    }

    for (const fmt of FORMATS) {
      const banPath = path.join(process.cwd(), `data/banlists/${fmt.id}.csv`);
      const banRows = parseCsv(fs.readFileSync(banPath, "utf8")).slice(1);
      assert.ok(banRows.length > 50, `${fmt.id} banlist should be populated`);
    }
  });
});

describe("Format legality evaluation", () => {
  const { banlists, cardsByLowerName } = loadFormatData();

  it("evaluates iconic cross-format banlist cards accurately", () => {
    const pot = cardsByLowerName.get("pot of greed");
    assert.ok(pot);
    assert.deepEqual(
      evaluateCardLegality(pot.name, pot.releaseDate, banlists),
      [
        { format: "goat", label: "Goat", status: "limited" },
        { format: "edison", label: "Edison", status: "forbidden" },
        { format: "hat", label: "HAT", status: "forbidden" },
      ]
    );

    const bls = cardsByLowerName.get(
      "black luster soldier - envoy of the beginning"
    );
    assert.ok(bls);
    assert.deepEqual(
      evaluateCardLegality(bls.name, bls.releaseDate, banlists),
      [
        { format: "goat", label: "Goat", status: "limited" },
        { format: "edison", label: "Edison", status: "forbidden" },
        { format: "hat", label: "HAT", status: "limited" },
      ]
    );
  });

  it("excludes cards from formats before their TCG release date", () => {
    assert.deepEqual(
      evaluateCardLegality("Exarion Universe", "2005-09-01", banlists),
      [
        { format: "edison", label: "Edison", status: "unlimited" },
        { format: "hat", label: "HAT", status: "unlimited" },
      ]
    );

    assert.deepEqual(
      evaluateCardLegality("Infernity Barrier", "2010-05-07", banlists),
      [{ format: "hat", label: "HAT", status: "limited" }]
    );

    assert.deepEqual(
      evaluateCardLegality("El Shaddoll Construct", "2014-08-14", banlists),
      []
    );

    assert.deepEqual(
      evaluateCardLegality("OCG Only Card", null, banlists),
      []
    );
  });
});
