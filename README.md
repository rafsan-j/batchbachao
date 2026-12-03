# BatchBachao v2 — AI Pre-Expiry Allocation & Return-Claim Prevention Engine

**Aethermind 2026 National Innovation Challenge (BRAC University Computer Club)**
- **Category:** 2.3 Daily Goods (FMCG) and Retail
- **UN SDG Alignment:** **Target 12.3** — Halve per capita global food waste at the retail and consumer levels and reduce food losses along production and supply chains.
- **License:** MIT License (see `LICENSE`)

> **Round 1 Static Mockup Compliance Notice (Rulebook Sections 3.2 & 5.3):**
> This repository was created on/after November 25, 2026 and currently contains **only the static Round 1 frontend UI prototype and architectural documentation** using deterministic JSON fixtures. Per Aethermind 2026 Rule 5.3, **zero backend, database, API integration, or AI/ML code** is included prior to December 11, 2026 at 12:00 PM.

## What BatchBachao v2 Solves
Regional FMCG distributors in Bangladesh operate on thin **3.5%–4.5% net margins**, where a single expired pack with a 40% unrecovered return-claim write-off wipes out the net profit of 8–10 fresh packs sold. Existing DMS tools (SalesLead, PrismERP, Infoex) are passive ledgers that log expiry returns *after* the loss happens.

BatchBachao v2 sits as a zero-migration AI overlay on top of existing TallyPrime / SalesLead CSV exports. Before morning vans depart a regional depot, our planned 3-stage engine:
1. **Stage 1 — Latent Demand Recovery (`LightGBM`):** Recovers true outlet demand from stockout-censored sales (benchmarked on `Dingdong-Inc/FreshRetailNet-50K`, CC BY 4.0).
2. **Stage 2 — Quantile Sell-Through Forecast (`q10 / q50 / q90`):** Models demand uncertainty under Bangladesh operational shocks (Monsoon Waterlogging, Hartal Disruption, Eid Surge).
3. **Stage 3 — Dual-Channel MILP Optimizer (`SciPy HiGHS`):** Outputs explicit **`ALLOCATE`**, **`DUAL-CHANNEL CLEAR`**, or **`BLOCK MOVE`** decisions and generates a 1-click **Bangla SR Loadsheet (`চালান`)** ready for print or WhatsApp.

## Local Development & Vercel Deployment (Round 1 Static Export)
```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # outputs static site to ./out/
```
Connect this repository directly to **Vercel** (Framework Preset: `Next.js`) for instant public deployment.

## Planned Repository Structure (Round 3: Dec 11–20)
- `src/` — Next.js 15 + Tailwind CSS + Leaflet Depot Command Center (Round 1 active)
- `docs/` — Architecture, MILP formulation, and operational specs
- `ml/` — *(Starts Dec 11, 12:00 PM)* LightGBM censored-demand & quantile pipeline on `FreshRetailNet-50K`
- `backend/` — *(Starts Dec 11, 12:00 PM)* FastAPI + `scipy.optimize.milp` + Supabase Postgres integration

## AI & Third-Party Tool Disclosure (Rulebook Section 7.2)
In accordance with Section 7.2 of the Aethermind 2026 Official Rulebook, we transparently disclose all external tools, libraries, and AI assistance used:
- **AI Coding & Research Assistance:** Gemini and ChatGPT were used for market research synthesis, UI/UX layout iteration, and static mockup scaffolding. All architecture decisions, domain validations, and code reviews are owned by the team.
- **Open-Source Frontend Libraries:** Next.js (MIT), React (MIT), Tailwind CSS (MIT), Leaflet (BSD-2-Clause), Lucide Icons (ISC).
- **Map Tiles:** Esri ArcGIS World Street Map (keyless public tile service).
- **Planned Open Datasets & ML Libraries (Dec 11+):** `Dingdong-Inc/FreshRetailNet-50K` (CC BY 4.0, Hugging Face), LightGBM (MIT), SciPy HiGHS (BSD-3-Clause), FastAPI (MIT), Supabase (Apache-2.0).
