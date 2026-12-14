# Estimate factors

The calculation lives in `src/lib/estimate/estimate.ts`. Each figure it uses is registered in `src/lib/estimate/sources.ts` as **cited**, **derived** or **assumption**. Every result is labelled an estimate and lists the factors behind it, including any assumptions.

## Starting point

The car's own Inmetro km/L for each fuel, city and highway, comes from `src/data/cars.json`. When a car has no data, the user types their own figure (`manualKmPerLitre`). The app never guesses.

Inmetro's published km/L is already adjusted, using EPA-derived factors adopted in 2010, for more aggressive driving, more congested traffic, higher highway speeds and greater air-conditioning use ([Inmetro methodology](https://www.gov.br/inmetro/pt-br/assuntos/regulamentacao/avaliacao-da-conformidade/programa-brasileiro-de-etiquetagem/tabelas-de-eficiencia-energetica/veiculos-automotivos-pbe-veicular)). The estimate does not count those again.

## Factors

| Input | What it does | Status | Source |
|---|---|---|---|
| Range | Low/high use the car's km/L × 1.2 and × 0.8. 90% of drivers fall within ±20% of the published figure. | Cited | Inmetro methodology |
| City/highway share | Splits the distance harmonically between the two figures; no multiplier. | Arithmetic | — |
| Share unknown | Defaults to 55% city / 45% highway. This reproduces all 984 combustion "Combinado" values in the 2026 table within ±0.1 km/L. | Derived | Inmetro 2026 table |
| Air conditioning | No adjustment; it is already in the published figure. | Cited | Inmetro methodology |
| Calm driving, light traffic | No bonus; the published figure already represents typical use. | Cited | Inmetro methodology |
| Extra load | −1% fuel economy per extra 100 lb (45.36 kg). | Cited | [DOE Consumer Guide to Fuel Economy](https://www.energy.gov/sites/default/files/2021-12/ES-ConsumerGuide-Fuel-Economy-Tips-508.pdf), p. 1 |
| Aggressive driving, range | −10% to −40% in the city and −15% to −30% on the highway, used for the low/high ends. | Cited | [AFDC (DOE)](https://afdc.energy.gov/conserve/driving-behavior); DOE guide p. 1 |
| Aggressive driving, likely value | Midpoint of the cited ranges: −25% city, −22.5% highway. | **Assumption**, approved 2026-12-12 | none |
| Heavy traffic | The highway share is driven at the car's own city km/L. | **Assumption**, approved 2026-12-12 | none |
| "Mostly highway" in a description, no figure | Read as 20% city / 80% highway. | **Assumption**, approved 2026-12-14 | none |
| "Mostly city" in a description, no figure | Read as 80% city / 20% highway. | **Assumption**, approved 2026-12-14 | none |
| Extra adults in a description, no weight | 75 kg each. Luggage and children are not counted. | **Assumption**, approved 2026-12-14 | none |

The last three only fill form fields, which stay editable. Gemini labels the wording; the numbers are applied in `src/lib/trip/extract.ts`, and a result that used one lists it.

## Not used

- **A/C multiplier.** DOE material mentions up to 25% in very hot weather on short trips. I could not open the page that states it (fueleconomy.gov refused connections), and Inmetro's figure already includes A/C use.
- **Roof cargo box.** The DOE guide gives figures for it, but it is not one of the inputs.
