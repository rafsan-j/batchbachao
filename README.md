# BatchBachao — Depot Pre-Expiry Allocation OS

**Aethermind 2026 National Innovation Challenge (BRAC University Computer Club)**
- **Category:** 2.3 Daily Goods (FMCG) & Retail
- **UN SDG Alignment:** **Target 12.3** (Halve retail and supply-chain food losses by 2030)
- **License:** MIT License (`LICENSE`)

> **Round 1 Static Mockup Compliance (Rulebook Sections 3.2 & 5.3):**
> This repository was created on/after November 25, 2026 and contains **only the static Round 1 frontend prototype and architectural documentation** using deterministic JSON fixtures (`SNAPSHOT_DATE = 2026-12-05`). Zero backend, database, API integration, or AI/ML code is included prior to December 11, 2026 at 12:00 PM.

## Round 1 Submission Links
- **Live Interactive Demo (Vercel):** `https://batchbachao-eight.vercel.app/`
- **3-Minute Pitch Video (YouTube):** `https://youtu.be/5EIgtCKYHHY`
- **7-Slide Lean Canvas Deck (Google Drive PDF):** `https://drive.google.com/file/d/16LHGbFqkc8CN89gSvB9PDYCXSQwVpizx/view?usp=drivesdk`

---

## 1. Problem Statement
Tier-2 and Tier-3 multi-brand FMCG distributors in Bangladesh operate on thin margins — the 3.5%–4.5% net margin figure used in this repo is a **pilot hypothesis to be measured, not a published Bangladesh rate** (see Section 3.6). On short-shelf-life consignment/return-policy SKUs (packaged bread, layer cakes, UHT dairy, biscuits), depot managers make morning van allocation decisions using passive DMS averages that ignore two costly realities:
1. **Stockout Censoring:** Historical sales undercount true demand at high-velocity *mudi dokans* that sell out early, starving fast outlets of near-expiry stock.
2. **Blinded Dispatch & Cutoff Risk:** Pushing near-expiry packs onto low-velocity beats—or dispatching late during monsoon waterlogging or hartals—triggers unrecovered expiry write-offs and wastes van capacity. The 35%–50% write-off range in this repo is a **pilot hypothesis to be measured on real depot batches**, not a published market rate — no published expiry/return rate for these SKUs in Bangladesh was found in secondary research on Dec 5, 2026.

## 2. Solution: Single Verifiable Pre-Dispatch Decision Loop
BatchBachao sits as a zero-migration decision layer on top of existing TallyPrime / SalesLead CSV exports (no hardware, no pulling paid stock off retail shelves). Every `(batch, outlet)` pair receives one of four auditable solver outputs:
- **`ALLOCATE`** — Full Trade Price (TP) dispatch to a high-velocity outlet where downside (`q10`) sell-through clears the `60%` floor and van arrival beats the 2-hour store cutoff buffer.
- **`DUAL-CHANNEL CLEAR`** — Split dispatch (regular TP + targeted clearance offer such as `Buy 10 Get 1 Free` or `5%–8% TP` clearance) to beat expiry write-off cost.
- **`BLOCK MOVE`** — Hold at depot when downside sell-through falls below `60%` or net recovery `< ৳150`.
- **`BLOCKED: CUTOFF MISSED`** — Automatic operational block when van departure + transit + shock delay breaches the 2-hour store sell-through buffer.

## 3. Market Research, Target Audience & Business Model

### 3.1 The problem in one sentence
A depot manager at 7am has 180 packs of PRAN Milk Bread expiring in 2 days. He guesses which mudi dokans will sell them before the cutoff. He guesses wrong, the packs come back, and the depot absorbs the write-off. BatchBachao replaces that guess with one auditable decision per (batch, outlet) pair before the van leaves.

### 3.2 Market size — TAM / SAM / SOM

- **TAM — Bangladesh FMCG:** ~USD 4 billion (2023–2025), expanding 7–8% a year (The Business Standard, FMCG Markets: Bangladesh vs Indonesia, 2025). Packaged food alone is ~USD 4.8 billion today, projected to ~USD 5.8 billion by 2030 (CPD citing BIDA, via The Daily Star, Nov 11, 2025).
- **National context for SDG 12.3:** ~34% of food produced in Bangladesh is lost or wasted, worth ~4% of GDP, ~13% of GHG emissions (World Bank diagnostic presented at CPD conference, Dhaka, Sep 29, 2025). The $2.4bn figure quoted at that conference is for rice + fruit/vegetables — do NOT apply it to packaged bread/cake/UHT. BatchBachao attacks the depot-to-shop slice for short-shelf-life packaged goods, where a wrong dispatch is a direct, same-week cash loss.
- **SAM — Short-shelf-life packaged food in general trade:** packaged bread, layer cakes, UHT dairy, biscuits and similar SKUs sold through mudi dokans in Dhaka and Sylhet first. No public source breaks this slice out separately, so we do not invent a SAM number here. SAM is sized in the pilot from real depot turnover, not from the TAM.
- **SOM — Year 1 pilot:** 2 pilot hubs — Jatrabari, Dhaka and Amberkhana, Sylhet — 14 beats per hub in the mockup, scaling to the 100-depot, 8-division network modelled in the app. SOM is 10 hubs in Year 1, not "all of Bangladesh on day one."
- **Retail structure:** ~4.5 million mudi dokans, 98% of retail (industry estimate, 2020–2021, widely cited — not a 2026 census).

### 3.3 Target customer — named, not "all distributors"

- **User (daily):** Depot supervisor / dispatch manager at a Tier-2 / Tier-3 multi-brand super-distributor. He opens the Dispatch Command at 6:30–7:00am, approves the pick list, prints / WhatsApps the Bangla SR Challan (`চালান` / `মূসক ৬.৭`) to the SR.
- **Payer:** The super-distributor (hub SaaS) and, at network scale, the brand (PRAN, Olympic, Aarong Dairy, Dan Cake and similar) whose return claims fall. The shopkeeper does not pay — he receives the right stock, on time, with a clearance offer only when it beats a write-off.
- **First SKUs only:** PRAN All Time Milk Bread 350g, Dan Cake Vanilla Layer Cake, Aarong Dairy UHT Milk 500ml, Olympic Energy Plus Biscuits 185g.
  Verified in the repo: MRP / TP / return credit / net write-off per pack: Bread ৳50 / ৳44 / 60% / ৳17.60; Cake ৳300 / ৳264 / 65% / ৳92.40; UHT ৳60 / ৳55 / 50% / ৳27.50; Biscuits ৳50 / ৳44.50 / 55% / ৳20.03. Net write-off = TP × (1 − return credit). That arithmetic is the whole business case.
- **Expiry windows differ — do not merge them:** packaged bread is a 2–3 day product at normal temperature (BSTI via Dhaka Tribune); UHT milk is 6 months unopened, pasteurised milk 7 days (The Daily Star). UHT risk is slow-moving stock and near-expiry batches already in the depot, not a 72-hour window.

### 3.4 Why existing tools do not solve this

| Tool today | What it does | What it does NOT do in any public description found |
|---|---|---|
| SalesLead / PrismERP (DMS/ERP) | Records sales, stock, returns, claims after the order — SalesLead DMS "controls everything after the order: challans, dispatch, delivery, returns, claims and live stock" | No pre-dispatch allocation, no expiry solver, no cutoff guard in its public feature list |
| ShopUp / Mokam (B2B marketplace) | Lets a shop order stock online, 24-hour delivery, logistics + BNPL credit | No per-batch expiry allocation, no dual-channel clearance, no BLOCK MOVE in its public description |
| Excel / phone / DMS average (what depots actually use) | Morning guess based on yesterday's average sales | Blind to stockout censoring — a shop that sold out at 10am looks like a low-demand shop |
| **BatchBachao** | **Pre-dispatch solver on top of their TallyPrime / SalesLead CSV — no migration, no hardware** | **Outputs ALLOCATE / DUAL-CHANNEL CLEAR / BLOCK MOVE / BLOCKED: CUTOFF MISSED, with a Bangla challan** |

Wording note: we do NOT claim competitors "cannot" do expiry allocation — only that no public material found describes it. A competitor could have an unlisted feature.

### 3.5 Unit economics — worked example, labelled illustrative

Use the bread fixture in the repo. One pack that expires costs the depot ৳17.60 in unrecovered write-off (TP ৳44 × 40% unrecovered), plus van handling ~৳3/pack.

- If 50 packs in a 180-pack batch would expire under a naive dispatch: loss = 50 × ৳17.60 = **৳880** for that batch alone, before van cost.
- If the solver diverts 40 of those 50 to a high-velocity beat at full TP, and clears 10 more at 5% off TP: recovered ≈ 40 × ৳17.60 + 10 × (৳17.60 − ৳2.20 clearance cost) ≈ **৳858** saved on that batch.
- For a Dan Cake batch the same maths is larger: 1 pack expiring costs ৳92.40. Diverting 10 packs saves ~৳924.

This is an illustrative calculation from the static fixtures in `src/data/fixtures.ts`, not a measured pilot result. The pilot will measure it for real — see 3.6.

**Pricing (pilot targets, unchanged):**
- **Regional Hub SaaS:** `৳25,000–৳60,000 / hub / month` (zero hardware, CSV drop-in).
- **Enterprise Brand Tier:** `৳1.5–৳3.0 Lakh / brand / month` + optional `5%` gainshare on verified return-claim savings.

**Pilot success rule (what we will prove in Round 3):**
A hub passes if, over 4 weeks of real batches, measured saving > 3× the SaaS fee for that hub, with zero dispatches below the 60% q10 floor and zero dispatches inside the 2-hour cutoff buffer. If saving is < 3× fee, we do not scale that hub.

### 3.6 Primary evidence — honest status

- **Secondary evidence (verified Dec 5, 2026, full pack in the submission workspace):** FMCG ~$4bn / packaged food $4.8bn → $5.8bn by 2030; food loss ~34%, ~4% of GDP; ~4.5m mudi dokans, 98% of retail (2020–2021 estimate); bread 2–3 days, UHT 6 months; SalesLead DMS is post-order record-keeping; ShopUp/Mokam is ordering + logistics + credit. Sources: CPD / World Bank Sep 2025, The Business Standard, The Daily Star Nov 11 2025, Financial Express, SalesLead DMS page, ShopUp company profile.
- **Primary evidence:** No live depot interview was completed before this submission — the user could not do interviews on Dec 5. No interview quote, depot name, manager name, weekly expiry count, or LOI is invented in this repo. A 6-question, 20-minute interview template is ready (which SKUs expire most, how allocation is decided this morning, what happens when a van is late, who pays on expiry, what they would pay if half was saved, will they share 4 weeks of Tally CSVs). Quotes and weekly expiry counts will be added to the deck appendix and README after real interviews, and a pilot LOI is the target for Dec 6–10.
- **The 35–50% figure and the 3.5–4.5% margin figure:** both are pilot hypotheses to be measured, not market facts. No published Bangladesh source for either rate was found in secondary research on Dec 5, 2026.

### 3.7 Why now

- Sep 2025: World Bank / CPD diagnostic puts food loss at ~34% and 4% of GDP — expiry is now a board-level cost, not a warehouse nuisance.
- Brands are already paying for return claims on the same SKUs in this repo. A solver that cuts those claims has a payer on day one, without asking a mudi dokan to pay or to change how he sells.
- No hardware, no new app for the shopkeeper, no migration from TallyPrime. That is why a 10-day build can start from a CSV, not from a new ERP.

## 4. Planned Round 3 Architecture (Starts Dec 11, 12:00 PM)
```mermaid
flowchart LR
    A[TallyPrime / SalesLead CSV Export] --> B[Stage 1: LightGBM Latent Demand Recovery]
    B -->|Trained on FreshRetailNet-50K stockout flags| C[Stage 2: Non-Crossing Quantiles q10 / q50 / q90]
    D[BD Shock Multipliers 0.50x–2.00x + Van Cutoff Guard] --> C
    C --> E[Stage 3: SciPy HiGHS Dual-Channel MILP]
    E --> F{Decision Gate}
    F --> G[ALLOCATE - Full TP]
    F --> H[DUAL-CHANNEL CLEAR - Split Offer]
    F --> I[BLOCK MOVE / CUTOFF MISSED]
    G & H --> J[Supervisor Approval + Bangla SR Challan]
```

### Grounded Research Benchmarks & Verified Bangladesh SKUs
- **Censored Demand Recovery:** Benchmarked on `Dingdong-Inc/FreshRetailNet-50K` (**4.5M train + 350K eval = 4.85M rows**, 50,000 store-SKU series, 898 stores; [arXiv:2505.16319](https://arxiv.org/abs/2505.16319)), where two-stage latent demand recovery reduced systematic underestimation from **`-7.37%` to `0.57%–2.58%` WPE** (published iTransformer / TimesNet baselines). Round 3 implements this two-stage framework with `LightGBM` for fast CPU tabular inference.
- **Dual-Channel Perishable Clearance:** Formulated following **Mostafiz, P., Debnath, D., & Anzum, K. M. T. (Oct 2026)**, *"A stochastic dual-channel clearance strategy for food waste prevention in perishable FMCG supply chains,"* *Cleaner Engineering and Technology*, Vol. 34, 101310 (KUET, Bangladesh).

| Batch ID | Verified Bangladesh SKU | Hub | MRP | Trade Price (TP) | Return Credit | Net Write-Off / Pack | Net Wt (kg) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `AT-MB-261202A` | PRAN All Time Milk Bread 350g | Dhaka (Jatrabari) | ৳50.00 | ৳44.00 | 60% | ৳17.60 | 0.350 |
| `DC-VL-261110B` | Dan Cake Vanilla Layer Cake (12-pk) | Dhaka (Jatrabari) | ৳300.00 | ৳264.00 | 65% | ৳92.40 | 0.324 |
| `AD-UHT-260912C` | Aarong Dairy UHT Milk 500ml | Sylhet (Amberkhana) | ৳60.00 | ৳55.00 | 50% | ৳27.50 | 0.500 |
| `OE-BS-260615D` | Olympic Energy Plus Biscuits 185g | Sylhet (Amberkhana) | ৳50.00 | ৳44.50 | 55% | ৳20.03 | 0.185 |

## 5. UN SDG Target 12.3 Measurable Indicators
| Indicator | Measurement Formula | Pilot Target |
| :--- | :--- | :--- |
| **Packs Diverted from Expiry** | `∑ (Allocated + Cleared packs sold prior to DTE = 0)` | `35%–50%` reduction in expired return units |
| **Edible Food Mass Saved (kg)** | `∑ (Diverted packs × SKU unitWeightKg)` | Tracked per batch, hub, and brand network |
| **CO2e Avoided (Illustrative Proxy)** | `Edible kg saved × 2.5 kg CO2e/kg` | Reported alongside verified kg saved |
| **Margin-Negative Moves Blocked** | Count of `BLOCK MOVE` & `CUTOFF MISSED` guards | Zero dispatches below `60%` `q10` floor |

## 6. Local Setup & Static Preview
```bash
npm install
npm run dev        # local dev server at http://localhost:3000
npm run typecheck  # strict TypeScript check
npm run build      # static export to ./out/
npm run preview    # serve ./out/ locally
```

## 7. AI & Third-Party Tool Disclosure (Rulebook Section 7.2)
- **AI Coding & Research Assistance:** Gemini and ChatGPT were used for market research synthesis, UI/UX layout iteration, and static mockup scaffolding. All architecture specs, financial arithmetic, and code reviews were verified by the team.
- **Open-Source Frontend & Map Assets:** Next.js 15.5.29 (MIT), React 19.2.1 (MIT), Tailwind CSS (MIT), Chart.js (MIT), Leaflet (BSD-2-Clause), Lucide Icons (ISC), Google Fonts (`Inter`, `Plus Jakarta Sans`, `IBM Plex Mono`, `Noto Sans Bengali` — SIL OFL 1.1), Esri ArcGIS World Street Map & CartoDB Positron public tiles.
- **Planned ML & OR Stack (Starts Dec 11, 12:00 PM):** `Dingdong-Inc/FreshRetailNet-50K` (CC BY 4.0), LightGBM (MIT), SciPy HiGHS (BSD-3-Clause), FastAPI (MIT), Supabase (Apache-2.0).
