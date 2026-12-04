# BatchBachao v2 — Depot Pre-Expiry Allocation OS

**Aethermind 2026 National Innovation Challenge (BRAC University Computer Club)**
- **Category:** 2.3 Daily Goods (FMCG) & Retail
- **UN SDG Alignment:** **Target 12.3** (Halve retail and supply-chain food losses by 2030)
- **License:** MIT License (`LICENSE`)

> **Round 1 Static Mockup Compliance (Rulebook Sections 3.2 & 5.3):**
> This repository was created on/after November 25, 2026 and contains **only the static Round 1 frontend prototype and architectural documentation** using deterministic JSON fixtures (`SNAPSHOT_DATE = 2026-12-04`). Zero backend, database, API integration, or AI/ML code is included prior to December 11, 2026 at 12:00 PM.

## Round 1 Submission Links
- **Live Interactive Demo (Vercel):** `[INSERT_VERCEL_LIVE_URL]`
- **3-Minute Pitch Video (YouTube):** `[INSERT_YOUTUBE_PITCH_URL]`
- **7-Slide Lean Canvas Deck (Google Drive PDF):** `[INSERT_GOOGLE_DRIVE_PDF_URL]`

---

## 1. Problem Statement
Tier-2 and Tier-3 multi-brand FMCG distributors in Bangladesh operate on razor-thin **3.5%–4.5% net margins**. On short-shelf-life consignment/return-policy SKUs (packaged bread, layer cakes, UHT dairy, biscuits), depot managers make morning van allocation decisions using passive DMS averages that ignore two costly realities:
1. **Stockout Censoring:** Historical sales undercount true demand at high-velocity *mudi dokans* that sell out early, starving fast outlets of near-expiry stock.
2. **Blinded Dispatch & Cutoff Risk:** Pushing near-expiry packs onto low-velocity beats—or dispatching late during monsoon waterlogging or hartals—triggers `35%–50%` unrecovered expiry write-offs (after partial return credits) and wastes van capacity.

## 2. Solution: Single Verifiable Pre-Dispatch Decision Loop
BatchBachao v2 sits as a zero-migration decision layer on top of existing TallyPrime / SalesLead CSV exports (no hardware, no pulling paid stock off retail shelves). Every `(batch, outlet)` pair receives one of four auditable solver outputs:
- **`ALLOCATE`** — Full Trade Price (TP) dispatch to a high-velocity outlet where downside (`q10`) sell-through clears the `60%` floor and van arrival beats the 2-hour store cutoff buffer.
- **`DUAL-CHANNEL CLEAR`** — Split dispatch (regular TP + targeted clearance offer such as `Buy 10 Get 1 Free` or `5%–8% TP` clearance) to beat expiry write-off cost.
- **`BLOCK MOVE`** — Hold at depot when downside sell-through falls below `60%` or net recovery `< ৳150`.
- **`BLOCKED: CUTOFF MISSED`** — Automatic operational block when van departure + transit + shock delay breaches the 2-hour store sell-through buffer.

## 3. Market Research, Target Audience & Business Model
- **Primary Buyer:** Multi-brand FMCG super-distributors and regional depots across Bangladesh (initial pilot focus: **Dhaka** and **Sylhet** general-trade beats).
- **Positioning vs. Incumbents:** Unlike passive record-keeping ERPs/DMS platforms (SalesLead, PrismERP, Infoex) or B2B marketplaces (ShopUp/Mokam), BatchBachao is a **pre-expiry margin-protection layer** that outputs a print-ready and WhatsApp-ready **Bangla SR Loadsheet (`চালান` / `মূসক ৬.৭`)**.
- **Pricing & Unit Economics (Illustrative Pilot Targets):**
  - **Regional Hub SaaS:** `৳25,000–৳60,000 / hub / month` (zero hardware, CSV drop-in).
  - **Enterprise Brand Tier:** `৳1.5–৳3.0 Lakh / brand / month` + optional `5%` gainshare on verified return-claim savings.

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
- **Open-Source Frontend & Map Assets:** Next.js 15.5.29 (MIT), React 19 (MIT), Tailwind CSS (MIT), Chart.js (MIT), Leaflet (BSD-2-Clause), Lucide Icons (ISC), Google Fonts (`Inter`, `Plus Jakarta Sans`, `IBM Plex Mono`, `Noto Sans Bengali` — SIL OFL 1.1), Esri ArcGIS World Street Map & CartoDB Positron public tiles.
- **Planned ML & OR Stack (Starts Dec 11, 12:00 PM):** `Dingdong-Inc/FreshRetailNet-50K` (CC BY 4.0), LightGBM (MIT), SciPy HiGHS (BSD-3-Clause), FastAPI (MIT), Supabase (Apache-2.0).
