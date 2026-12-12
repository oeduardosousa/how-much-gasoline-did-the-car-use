# PBE import spot-check

Each row below was taken from `src/data/cars.json` and compared by eye with a render of the same row in the official Inmetro PDF (the header band and the row band, cropped from the page).

- **Sample:** 32 random rows (`--n 32 --seed 2026`), plus one row each from 2009–2012, the years with a different, rotated layout. That makes 36 rows.
- **Command:** `npx tsx scripts/data/spot-check.ts <outDir> --n 32 --seed 2026 --also-years 2009,2010,2011,2012`
- **Date checked:** 2026-12-12
- **Result:** 36 of 36 rows match, including brand, model, version, fuel and all four km/L values.

The km/L columns are city/highway. A dash means the PDF prints a backslash there (no figure for that fuel). A version shown as a dash is blank or `*****` in the PDF. Brand names are shown as normalized by the importer (for example, `VW` and `V W` become VOLKSWAGEN). For 2009, the PDF prints raw lab values and, in brackets, the adjusted values; the importer uses the bracketed adjusted values, the same basis as later years.

| # | Table year | PDF page | Brand | Model | Version | Fuel | Ethanol km/L | Gasoline km/L | Result |
|---|---|---|---|---|---|---|---|---|---|
| R33 | 2009 | 2 | KIA | Picanto | EX3 LX3 | gasoline | — | 12.1/14.7 | Match |
| R34 | 2010 | 8 | VOLKSWAGEN | Saveiro | CS CS Trooper | flex | 6.7/8.3 | 9.9/12.3 | Match |
| R35 | 2011 | 1 | FIAT | Novo Uno | Attractive Evo | flex | 7.1/8.2 | 10.7/13.2 | Match |
| R36 | 2012 | 1 | FIAT | Novo Uno | Attractive Evo 2 portas | flex | 7.3/9.1 | 10.6/13.3 | Match |
| R18 | 2013 | 4 | PEUGEOT | 207 HB | Active | flex | 6.8/8.7 | 10.6/13.7 | Match |
| R24 | 2013 | 16 | JAC | J6 | 2,0S Comfort 7S | gasoline | — | 7.4/11.6 | Match |
| R25 | 2013 | 11 | VOLVO | S60 | 2,0T5 Dynamic | gasoline | — | 7/9.7 | Match |
| R08 | 2015 | 10 | VOLVO | V40 | 2,0 T5 MOM DRIVE E | gasoline | — | 8.8/12.1 | Match |
| R23 | 2015 | 2 | JAC | J2 | — | gasoline | — | 11.9/12.7 | Match |
| R32 | 2015 | 29 | JINBEI | Topic | SL | gasoline | — | 6/7.3 | Match |
| R07 | 2016 | 6 | HYUNDAI | HB20 | Comfort | flex | 8.5/9.9 | 12.5/14.1 | Match |
| R26 | 2016 | 40 | CHEVROLET | S10 | LS | flex | 4.8/5.5 | 7/7.9 | Match |
| R03 | 2017 | 42 | FIAT | TORO | FREEDOM | flex | 5.9/7.4 | 8.6/10.8 | Match |
| R04 | 2017 | 8 | VOLKSWAGEN | Golf GTI | — | gasoline | — | 10.2/12.1 | Match |
| R12 | 2017 | 9 | SUBARU | IMPREZA | XV | gasoline | — | 9.6/11.6 | Match |
| R31 | 2017 | 44 | PORSCHE | 911 | Carrera / Carrera Cabriolet | gasoline | — | 8.2/10.8 | Match |
| R19 | 2018 | 17 | AUDI | S8 Plus | Sedan | gasoline | — | 6.4/8.8 | Match |
| R01 | 2020 | 41 | RENAULT | Oroch | Expression 4x2 | flex | 7.6/7.7 | 11.1/11.2 | Match |
| R13 | 2020 | 4 | VOLKSWAGEN | Gol | Patrulheiro | flex | 7.7/9 | 11.2/13 | Match |
| R17 | 2020 | 9 | MERCEDES-BENZ | A250 | — | gasoline | — | 10.5/14.6 | Match |
| R29 | 2020 | 13 | MASERATI | Levante | S | gasoline | — | 6.1/8.6 | Match |
| R02 | 2021 | 4 | KIA | STONIC | MHEV LX (MY22) | gasoline | — | 13.7/13.8 | Match |
| R09 | 2021 | 1 | HONDA | Fit | LX | flex | 8.3/9.9 | 12.3/14.1 | Match |
| R16 | 2021 | 7 | VOLKSWAGEN | JETTA | R-LINE 250 TSI | flex | 7.4/9.6 | 10.9/14 | Match |
| R22 | 2022 | 4 | JAGUAR | E-PACE | P250F | flex | 5.4/7 | 7.5/10 | Match |
| R27 | 2022 | 4 | PORSCHE | Cayenne | Turbo | gasoline | — | 5.5/7.2 | Match |
| R28 | 2022 | 3 | PEUGEOT | 3008 | GT LINE | gasoline | — | 9.9/11.9 | Match |
| R30 | 2022 | 6 | CHEVROLET | CAMARO | 2SS | gasoline | — | 6.2/9.4 | Match |
| R06 | 2023 | 9 | JAGUAR | F-PACE | P340 RDYN S | gasoline | — | 7.4/10 | Match |
| R15 | 2023 | 1 | RENAULT | Sandero | LIFE10MT | flex | 10/10.2 | 13.9/14.7 | Match |
| R21 | 2023 | 5 | NISSAN | Sentra | ADVANCE | gasoline | — | 11/13.9 | Match |
| R05 | 2024 | 7 | RENAULT | Kardian | TECH AT | flex | 9/9.7 | 13.1/13.9 | Match |
| R11 | 2025 | 1 | MINI | JCW | 3P | gasoline | — | 10.8/13.9 | Match |
| R14 | 2025 | 13 | PORSCHE | 911 | CAR T MT 2 | gasoline | — | 6.9/9.4 | Match |
| R10 | 2026 | 6 | VOLKSWAGEN | TERA | TSI | flex | 9/10.3 | 12.9/15 | Match |
| R20 | 2026 | 1 | MINI | JCW | CABRIO | gasoline | — | 10.1/12.8 | Match |

## Rows the importer rejected or flagged

These rows were checked against the PDF to make sure the importer reacts to a real problem in the source, not to a parse bug.

| # | Table year | PDF page | Row | What the PDF shows | Importer outcome |
|---|---|---|---|---|---|
| X1 | 2025 | 2 | CHEVROLET ONIX (MY26) LTZ (also PREMIER and RS) | km/L cells are blank | Rejected: no km/L |
| X2 | 2026 | 2 | VW POLO TRACK 1.0 MPI (also TRACK ROBUST) | km/L cells are blank | Rejected: no km/L |
| X3 | 2025 | 6 | Mercedes-Benz EQS 450 4M | Motor "ELÉTRICO", propulsion "Híbrido", gasoline 12.0/14.0 | Rejected: contradictory row |
| X4 | 2024 | 7 | BMW X1 sDrive 20i X Line (first of two rows) | Gasoline 2.3 / 152.4 (a typo in the source) | Rejected: impossible value |
| X5 | 2017 | 36 | LAND ROVER DISCOVERY SPORT Si4 | Fuel code G, but ethanol 7.2/9.6 printed beside gasoline 10.3/13.3 | Kept, flagged for review |

Cars that are rejected are left out of the catalogue. In the app, the user can type their own km/L for them; the app never guesses a figure.
