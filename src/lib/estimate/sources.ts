/**
 * Every figure the estimate uses, with where it comes from. A factor is
 * either "cited" (a published source states the number) or an
 * "assumption" (no source states it). An assumption is used only after the
 * owner approves it, with the date in approvedOn, and every result lists it
 * so the UI can label it.
 */

export type SourceId = "inmetro-method" | "inmetro-2026-table" | "doe-consumer-guide" | "afdc-driving";

export const SOURCES: Record<SourceId, { title: string; publisher: string; url: string }> = {
  "inmetro-method": {
    title: "Metodologia de cálculo do consumo (PBE Veicular)",
    publisher: "Inmetro",
    url: "https://www.gov.br/inmetro/pt-br/assuntos/regulamentacao/avaliacao-da-conformidade/programa-brasileiro-de-etiquetagem/tabelas-de-eficiencia-energetica/veiculos-automotivos-pbe-veicular",
  },
  "inmetro-2026-table": {
    title: "Tabela PBE Veicular 2026 (column Combinado)",
    publisher: "Inmetro",
    url: "https://www.gov.br/inmetro/pt-br/assuntos/regulamentacao/avaliacao-da-conformidade/programa-brasileiro-de-etiquetagem/tabelas-de-eficiencia-energetica/veiculos-automotivos-pbe-veicular",
  },
  "doe-consumer-guide": {
    title: "Consumer Guide to Fuel Economy",
    publisher: "U.S. Department of Energy",
    url: "https://www.energy.gov/sites/default/files/2021-12/ES-ConsumerGuide-Fuel-Economy-Tips-508.pdf",
  },
  "afdc-driving": {
    title: "Efficient Driving to Conserve Fuel",
    publisher: "U.S. Department of Energy, Alternative Fuels Data Center",
    url: "https://afdc.energy.gov/conserve/driving-behavior",
  },
};

export type FactorId =
  | "range-band"
  | "default-city-share"
  | "air-conditioning"
  | "load"
  | "aggressive-range"
  | "aggressive-likely"
  | "heavy-traffic"
  | "no-credit"
  | "route-speeds"
  | "mostly-highway"
  | "mostly-city"
  | "adult-weight";

export type Factor = {
  id: FactorId;
  status: "cited" | "derived" | "assumption";
  /** For assumptions: the date the owner approved it (ISO). */
  approvedOn?: string;
  /** What the figure is, in plain words. */
  statement: string;
  sources: SourceId[];
};

export const FACTORS: Record<FactorId, Factor> = {
  "range-band": {
    id: "range-band",
    status: "cited",
    statement:
      "Inmetro: 90% of drivers get results within ±20% of the published km/L. The range uses km/L × 0.8 to × 1.2.",
    sources: ["inmetro-method"],
  },
  "default-city-share": {
    id: "default-city-share",
    status: "derived",
    statement:
      "When the city/highway split is unknown, 55% city and 45% highway. A harmonic 55/45 mean reproduces all 984 combustion 'Combinado' values in the 2026 Inmetro table within ±0.1 km/L.",
    sources: ["inmetro-2026-table"],
  },
  "air-conditioning": {
    id: "air-conditioning",
    status: "cited",
    statement:
      "No adjustment. Inmetro's published km/L already includes adjustment factors for greater air-conditioning use.",
    sources: ["inmetro-method"],
  },
  load: {
    id: "load",
    status: "cited",
    statement: "Each extra 100 lb (45.36 kg) lowers fuel economy by about 1%.",
    sources: ["doe-consumer-guide"],
  },
  "aggressive-range": {
    id: "aggressive-range",
    status: "cited",
    statement:
      "Aggressive driving lowers fuel economy by 10%–40% in stop-and-go (city) driving and 15%–30% at highway speeds.",
    sources: ["afdc-driving", "doe-consumer-guide"],
  },
  "aggressive-likely": {
    id: "aggressive-likely",
    status: "assumption",
    statement:
      "For the likely value with aggressive driving, the midpoint of the cited ranges: −25% city, −22.5% highway.",
    sources: [],
    approvedOn: "2026-12-12",
  },
  "heavy-traffic": {
    id: "heavy-traffic",
    status: "assumption",
    statement:
      "Heavy traffic: the highway share is driven at the car's own city km/L (stop-and-go behaves like the city cycle). No source gives a separate multiplier.",
    sources: [],
    approvedOn: "2026-12-12",
  },
  "no-credit": {
    id: "no-credit",
    status: "cited",
    statement:
      "Calm driving, light traffic and no air-conditioning get no bonus over the published figure: Inmetro's figures already represent typical use.",
    sources: ["inmetro-method"],
  },
  "route-speeds": {
    id: "route-speeds",
    status: "assumption",
    statement:
      "City and highway from a drawn route: only an unbroken run of at least 10 km above 60 km/h, as openrouteservice models it, counts as highway; the rest is city.",
    sources: [],
    approvedOn: "2026-12-14",
  },
  "mostly-highway": {
    id: "mostly-highway",
    status: "assumption",
    statement: "A description that says mostly highway, with no figure, is read as 20% city and 80% highway.",
    sources: [],
    approvedOn: "2026-12-14",
  },
  "mostly-city": {
    id: "mostly-city",
    status: "assumption",
    statement: "A description that says mostly city, with no figure, is read as 80% city and 20% highway.",
    sources: [],
    approvedOn: "2026-12-14",
  },
  "adult-weight": {
    id: "adult-weight",
    status: "assumption",
    statement: "A description that mentions extra adults, with no weight, counts 75 kg each. Luggage and children are not included.",
    sources: [],
    approvedOn: "2026-12-14",
  },
};
