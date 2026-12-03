# BatchBachao v2 — Planned Round 3 Technical Architecture (Starts Dec 11, 12:00 PM)

> **Compliance Note:** Documentation only. No backend, database, or AI/ML code is written or committed prior to December 11, 2026 at 12:00 PM.

## 1. Three-Stage Non-Wrapper AI Pipeline
1. **Stage 1 — Latent Demand Recovery (`LightGBM`):** Trained on uncensored hours (`hours_stock_status == 0`) from `Dingdong-Inc/FreshRetailNet-50K` (19 verified columns, 4.5M train rows / 350k eval rows, CC BY 4.0) to reconstruct stockout-truncated demand via `d_tilde = max(y_obs, f_imp(z))`.
2. **Stage 2 — Quantile Regression (`q10 / q50 / q90`) + Bounded Shock Multipliers:** Three non-crossing LightGBM quantile models adjusted by clipped shock multipliers `[0.50, 2.00]` for Monsoon precipitation, Hartal disruptions, and Eid surges.
3. **Stage 3 — Stochastic Dual-Channel Perishable MILP (`scipy.optimize.milp`):** Maximizes expected net contribution across `(batch, outlet)` pairs under van crate capacity, outlet absorption caps, and expiry write-off penalties, outputting `ALLOCATE`, `DUAL-CHANNEL CLEAR`, or `BLOCK MOVE`.

## 2. Planned Supabase Postgres Schema (5 Tables)
- `depots` (`depot_id`, `name`, `city`, `lat`, `lng`, `van_crate_capacity`)
- `outlets` (`outlet_id`, `depot_id`, `beat_route_id`, `name_en`, `name_bn`, `lat`, `lng`, `clearance_eligible`, `absorption_cap`)
- `batches` (`batch_lot_id`, `depot_id`, `sku_code`, `sku_name`, `mfg_date`, `exp_date`, `qty_on_hand`, `dp_bdt`, `tp_bdt`, `mrp_bdt`, `return_credit_pct`)
- `hourly_sales_stockouts` (`outlet_id`, `sku_code`, `dt`, `sale_amount`, `stock_hour6_22_cnt`, `recovered_demand`)
- `allocation_runs` (`run_id`, `batch_lot_id`, `outlet_id`, `shock_mode`, `x_reg`, `z_clr`, `decision_flag`, `delta_pi_bdt`, `challan_no`)
