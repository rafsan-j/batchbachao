# BatchBachao v2 — Planned Round 3 Technical Architecture (Starts Dec 11, 12:00 PM)

> **Rule 5.3 Compliance:** Documentation only. Zero backend, database, API integration, or AI/ML code is written or committed prior to December 11, 2026 at 12:00 PM.

## 1. Three-Stage Non-Wrapper AI Pipeline
1. **Stage 1 — Latent Demand Recovery (`LightGBM`):** Trained on uncensored hours (`hours_stock_status == 0`) from `Dingdong-Inc/FreshRetailNet-50K` (4.5M train + 350K eval = 4.85M rows, 19 columns, CC BY 4.0; `arXiv:2505.16319`). Reconstructs stockout-truncated demand via `d_tilde = max(y_obs, f_imp(z))`. *(Note: published `-7.37% -> 0.57%–2.58%` WPE recovery comes from iTransformer/TimesNet baselines; Round 3 benchmarks LightGBM directly against raw sales on the same holdout split.)*
2. **Stage 2 — Non-Crossing Quantiles (`q10 / q50 / q90`) + Bounded Shock Multipliers:** Three LightGBM quantile regressors adjusted by clipped shock multipliers `[0.50, 2.00]` calibrated to precipitation (`precpt`), holidays (`holiday_flag`), and clearance markdowns (`discount`).
3. **Stage 3 — Dual-Channel Perishable MILP (`scipy.optimize.milp`):** Aligned with **Mostafiz, Debnath, & Anzum (Oct 2026)** (*Cleaner Engineering and Technology*, Vol. 34, 101310, KUET). Maximizes expected net contribution across `(batch, outlet)` pairs subject to:
   - Strict stock conservation: `sum_j (x_bj + z_bj) + U_b == Q_b`
   - Van crate capacity: `sum_{b, j in r} v_b * (x_bj + z_bj) <= C_r`
   - Operational cutoff buffer: `departure + transit + shockDelay <= cutoff - 120 min`
   - Downside safety floor: `q10SellThroughPct >= 60%` and `deltaPi >= 150 BDT`

## 2. Planned Supabase Postgres Schema (5 Tables)
- `depots` (`depot_id`, `name`, `city`, `lat`, `lng`, `van_crate_capacity`)
- `outlets` (`outlet_id`, `depot_id`, `beat_route_id`, `name_en`, `name_bn`, `lat`, `lng`, `base_transit_min`, `cutoff_hour`, `clearance_eligible`)
- `batches` (`batch_lot_id`, `depot_id`, `sku_code`, `sku_name`, `unit_weight_kg`, `mfg_date`, `exp_date`, `qty_on_hand`, `dp_bdt`, `tp_bdt`, `mrp_bdt`, `return_credit_pct`)
- `hourly_sales_stockouts` (`outlet_id`, `sku_code`, `dt`, `sale_amount`, `stock_hour6_22_cnt`, `recovered_demand`)
- `allocation_runs` (`run_id`, `batch_lot_id`, `outlet_id`, `shock_mode`, `departure_offset_min`, `x_reg`, `z_clr`, `decision_flag`, `delta_pi_bdt`, `approval_status`, `challan_no`)
