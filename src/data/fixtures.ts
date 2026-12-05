export type CityKey =
  | 'dhaka'
  | 'chattogram'
  | 'sylhet'
  | 'rajshahi'
  | 'khulna'
  | 'rangpur'
  | 'barishal'
  | 'mymensingh';

export type ShockKey = 'normal' | 'monsoon' | 'hartal' | 'eid';
export type ScaleKey = 'batch' | 'hub' | 'network';
export type DecisionType = 'ALLOCATE' | 'DUAL-CHANNEL CLEAR' | 'BLOCK MOVE' | 'BLOCKED: CUTOFF MISSED';
export type ApprovalStatus = 'pending' | 'approved' | 'dispatched';

export const SNAPSHOT_DATE = '2026-12-05';

export const DIVISIONS: { key: CityKey; label: string; bn: string; pilot?: boolean }[] = [
  { key: 'dhaka', label: 'Dhaka', bn: 'ঢাকা', pilot: true },
  { key: 'sylhet', label: 'Sylhet', bn: 'সিলেট', pilot: true },
  { key: 'chattogram', label: 'Chattogram', bn: 'চট্টগ্রাম' },
  { key: 'rajshahi', label: 'Rajshahi', bn: 'রাজশাহী' },
  { key: 'khulna', label: 'Khulna', bn: 'খুলনা' },
  { key: 'rangpur', label: 'Rangpur', bn: 'রংপুর' },
  { key: 'barishal', label: 'Barishal', bn: 'বরিশাল' },
  { key: 'mymensingh', label: 'Mymensingh', bn: 'ময়মনসিংহ' },
];

export interface OutletAllocation {
  id: string;
  nameEn: string;
  nameBn: string;
  beat: string;
  lat: number;
  lng: number;
  baseTransitMin: number;
  cutoffMinutesFromMidnight: number;
  naivePacks: number;
  p50Packs: number;
  q10Packs: number;
  q90Packs: number;
  q10SellThroughPct: number;
  reg: number;
  clr: number;
  offer: string;
  decision: DecisionType;
  recovery: number;
  etaLabel: string;
  cutoffLabel: string;
  rationale: string;
}

export interface BatchItem {
  id: string;
  skuName: string;
  city: CityKey;
  depotId: string;
  depotName: string;
  depotLat: number;
  depotLng: number;
  expDate: string;
  dteDays: number;
  qtyOnHand: number;
  unitWeightKg: number;
  mrpBdt: number;
  tpBdt: number;
  dpBdt: number;
  returnCreditPct: number;
  base: Omit<OutletAllocation, 'etaLabel' | 'cutoffLabel'>[];
}

export const SHOCKS: Record<ShockKey, { label: string; mult: number; transitPenaltyMin: number; badge: string; note: string }> = {
  normal: { label: 'Normal', mult: 1.0, transitPenaltyMin: 0, badge: '1.00x baseline', note: 'Standard weekday/weekend Bangladesh general-trade sell-through velocity.' },
  monsoon: { label: 'Monsoon', mult: 0.72, transitPenaltyMin: 25, badge: '0.72x demand · +25m transit', note: 'Heavy precipitation dampens walk-in footfall and slows divisional road transit.' },
  hartal: { label: 'Hartal', mult: 0.55, transitPenaltyMin: 40, badge: '0.55x demand · +40m transit', note: 'Severe shutter-down risk forces MILP to block marginal routes and protect van margin.' },
  eid: { label: 'Eid Surge', mult: 1.35, transitPenaltyMin: 15, badge: '1.35x demand · +15m traffic', note: 'Pre-festival velocity absorbs near-expiry stock at full Trade Price (capped by qtyOnHand).' }
};

export const DEPARTURE_OPTIONS = [
  { offsetMin: -30, label: '06:30 Early' },
  { offsetMin: 0, label: '07:00 Std' },
  { offsetMin: 45, label: '+45m Jam' },
  { offsetMin: 90, label: '+90m Late' },
] as const;

export const SCALE_MODES: Record<ScaleKey, { label: string; factor: number; desc: string }> = {
  batch: { label: 'Single Batch', factor: 1, desc: 'Active batch on current morning run' },
  hub: { label: 'Regional Hub (14 Beats)', factor: 14 * 12, desc: 'Modeled monthly across 14 active beats' },
  network: { label: '8-Division Network (100 Depots)', factor: 100 * 14 * 12, desc: 'Nationwide monthly rollout projection' },
};

export const SAMPLE_TALLY_CSV = `batch_id,sku_name,city,qty_on_hand,dte_days,mrp_bdt,tp_bdt,return_credit_pct,unit_weight_kg
AT-CK-261204E,PRAN All Time Butter Bun 200g,dhaka,150,2,35,30.8,0.60,0.200
CTG-DY-261204F,Aarong Dairy UHT Milk 200ml,chattogram,210,3,30,27.5,0.50,0.200`;

function formatTime(totalMin: number): string {
  const h24 = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const INITIAL_BATCHES: BatchItem[] = [
  {
    id: 'AT-MB-261202A', skuName: 'PRAN All Time Milk Bread 350g', city: 'dhaka',
    depotId: 'DHK-JAT-01', depotName: 'Jatrabari Regional Depot', depotLat: 23.7105, depotLng: 90.4355,
    expDate: '2026-12-06', dteDays: 2, qtyOnHand: 180, unitWeightKg: 0.35, mrpBdt: 50, tpBdt: 44.0, dpBdt: 41.5, returnCreditPct: 0.60,
    base: [
      { id: 'OUT-MIR-01', nameEn: 'Bhai Bhai Enterprise', nameBn: 'ভাই ভাই এন্টারপ্রাইজ', beat: 'Mirpur-10 Express', lat: 23.8071, lng: 90.3681, baseTransitMin: 55, cutoffMinutesFromMidnight: 630, naivePacks: 74, p50Packs: 95, q10Packs: 76, q90Packs: 118, q10SellThroughPct: 84, reg: 90, clr: 0, offer: 'Standard TP (৳44)', decision: 'ALLOCATE', recovery: 1314, rationale: 'Recovered demand (95) exceeds naive censored DMS average (74); absorbs 90 packs at full TP.' },
      { id: 'OUT-UTT-02', nameEn: 'Uttara Fresh Mart', nameBn: 'উত্তরা ফ্রেশ মার্ট', beat: 'Uttara Sec 6–7', lat: 23.8770, lng: 90.3770, baseTransitMin: 75, cutoffMinutesFromMidnight: 630, naivePacks: 48, p50Packs: 60, q10Packs: 46, q90Packs: 76, q10SellThroughPct: 76, reg: 36, clr: 24, offer: 'Buy 10 Get 1 Free', decision: 'DUAL-CHANNEL CLEAR', recovery: 770, rationale: 'Splits 36 regular + 24 clearance packs; avoids ৳17.60/pack expiry write-off.' },
      { id: 'OUT-MOT-03', nameEn: 'Al-Amin General Store', nameBn: 'আল-আমিন জেনারেল স্টোর', beat: 'Motijheel CBD', lat: 23.7268, lng: 90.4216, baseTransitMin: 30, cutoffMinutesFromMidnight: 600, naivePacks: 18, p50Packs: 22, q10Packs: 11, q90Packs: 31, q10SellThroughPct: 48, reg: 0, clr: 0, offer: 'Blocked — Hold at Depot', decision: 'BLOCK MOVE', recovery: -145, rationale: 'Friday office dip pushes q10 sell-through (48%) below 60% floor; transfer destroys margin.' }
    ]
  },
  {
    id: 'DC-VL-261110B', skuName: 'Dan Cake Vanilla Layer Cake (12-pk)', city: 'dhaka',
    depotId: 'DHK-JAT-01', depotName: 'Jatrabari Regional Depot', depotLat: 23.7105, depotLng: 90.4355,
    expDate: '2026-12-07', dteDays: 3, qtyOnHand: 96, unitWeightKg: 0.324, mrpBdt: 300, tpBdt: 264.0, dpBdt: 249.0, returnCreditPct: 0.65,
    base: [
      { id: 'OUT-UTT-02B', nameEn: 'Uttara Fresh Mart', nameBn: 'উত্তরা ফ্রেশ মার্ট', beat: 'Uttara Sec 6–7', lat: 23.8770, lng: 90.3770, baseTransitMin: 75, cutoffMinutesFromMidnight: 660, naivePacks: 41, p50Packs: 54, q10Packs: 44, q90Packs: 68, q10SellThroughPct: 81, reg: 48, clr: 0, offer: 'Standard TP (৳264)', decision: 'ALLOCATE', recovery: 4291, rationale: 'Strong residential velocity clears 48 packs at full margin (৳92.40/pack write-off avoided).' },
      { id: 'OUT-JAT-04', nameEn: 'Bismillah Wholesale', nameBn: 'বিসমিল্লাহ হোলসেল', beat: 'Jatrabari Local', lat: 23.7145, lng: 90.4310, baseTransitMin: 20, cutoffMinutesFromMidnight: 660, naivePacks: 39, p50Packs: 48, q10Packs: 38, q90Packs: 60, q10SellThroughPct: 79, reg: 12, clr: 36, offer: '5% TP Clearance', decision: 'DUAL-CHANNEL CLEAR', recovery: 3816, rationale: 'Adjacent wholesale clearance absorbs remaining 36 packs with near-zero detour cost.' }
    ]
  },
  {
    id: 'AD-UHT-260912C', skuName: 'Aarong Dairy UHT Milk 500ml', city: 'sylhet',
    depotId: 'SYL-AMB-01', depotName: 'Amberkhana Hub Depot', depotLat: 24.9051, depotLng: 91.8620,
    expDate: '2026-12-06', dteDays: 2, qtyOnHand: 240, unitWeightKg: 0.50, mrpBdt: 60, tpBdt: 55.0, dpBdt: 52.8, returnCreditPct: 0.50,
    base: [
      { id: 'OUT-ZIN-01', nameEn: 'Surma Super Store', nameBn: 'সুরমা সুপার স্টোর', beat: 'Zindabazar Central', lat: 24.8956, lng: 91.8665, baseTransitMin: 25, cutoffMinutesFromMidnight: 630, naivePacks: 102, p50Packs: 130, q10Packs: 112, q90Packs: 156, q10SellThroughPct: 86, reg: 120, clr: 0, offer: 'Standard TP (৳55)', decision: 'ALLOCATE', recovery: 2940, rationale: 'Evening stockouts hid 28 packs/day of demand; clears 5 full cases vs ৳27.50/pack write-off.' },
      { id: 'OUT-SHI-02', nameEn: 'Shibganj Bazar Traders', nameBn: 'শিবগঞ্জ বাজার ট্রেডার্স', beat: 'Shibganj East', lat: 24.8945, lng: 91.8935, baseTransitMin: 45, cutoffMinutesFromMidnight: 615, naivePacks: 75, p50Packs: 96, q10Packs: 72, q90Packs: 116, q10SellThroughPct: 75, reg: 24, clr: 72, offer: '8% TP Clearance', decision: 'DUAL-CHANNEL CLEAR', recovery: 2035, rationale: 'East-city market absorbs 3 clearance cases vs ৳27.50/pack expiry write-off.' },
      { id: 'OUT-SUB-03', nameEn: 'Subidbazar Corner Mart', nameBn: 'সুবিদবাজার কর্নার মার্ট', beat: 'Subidbazar West', lat: 24.9066, lng: 91.8558, baseTransitMin: 35, cutoffMinutesFromMidnight: 600, naivePacks: 21, p50Packs: 28, q10Packs: 15, q90Packs: 38, q10SellThroughPct: 52, reg: 0, clr: 0, offer: 'Blocked — Low Margin', decision: 'BLOCK MOVE', recovery: -90, rationale: 'Downside sell-through (52%) violates 60% floor; van space reserved for Zindabazar.' }
    ]
  },
  {
    id: 'CTG-MB-261202G', skuName: 'PRAN All Time Milk Bread 350g', city: 'chattogram',
    depotId: 'CTG-KHA-01', depotName: 'Khatunganj Wholesale Depot', depotLat: 22.3392, depotLng: 91.8431,
    expDate: '2026-12-06', dteDays: 2, qtyOnHand: 210, unitWeightKg: 0.35, mrpBdt: 50, tpBdt: 44.0, dpBdt: 41.5, returnCreditPct: 0.60,
    base: [
      { id: 'CTG-GEC-01', nameEn: 'Karnaphuli Mart', nameBn: 'কর্ণফুলী মার্ট', beat: 'GEC Circle (জিইসি মোড়)', lat: 22.3593, lng: 91.8219, baseTransitMin: 40, cutoffMinutesFromMidnight: 630, naivePacks: 88, p50Packs: 112, q10Packs: 92, q90Packs: 136, q10SellThroughPct: 85, reg: 108, clr: 0, offer: 'Standard TP (৳44)', decision: 'ALLOCATE', recovery: 1577, rationale: 'High commuter & commercial footfall at GEC Circle clears 9 crates at full TP.' },
      { id: 'CTG-CHK-02', nameEn: 'Chawkbazar Provision', nameBn: 'চকবাজার প্রোভিশন', beat: 'Chawkbazar (চকবাজার)', lat: 22.3572, lng: 91.8373, baseTransitMin: 30, cutoffMinutesFromMidnight: 630, naivePacks: 62, p50Packs: 78, q10Packs: 60, q90Packs: 94, q10SellThroughPct: 77, reg: 36, clr: 36, offer: '6% TP Clearance', decision: 'DUAL-CHANNEL CLEAR', recovery: 918, rationale: 'Split allocation clears 6 crates before cutoff, saving ৳17.60/pack write-off.' },
      { id: 'CTG-HAL-03', nameEn: 'Halishahar Super Store', nameBn: 'হালিশহর সুপার স্টোর', beat: 'Halishahar (হালিশহর)', lat: 22.3232, lng: 91.7756, baseTransitMin: 65, cutoffMinutesFromMidnight: 600, naivePacks: 24, p50Packs: 30, q10Packs: 16, q90Packs: 40, q10SellThroughPct: 54, reg: 0, clr: 0, offer: 'Blocked — Low q10', decision: 'BLOCK MOVE', recovery: -150, rationale: 'Port-road congestion and 54% q10 fail safety threshold; held at Khatunganj.' }
    ]
  },
  {
    id: 'RAJ-BS-261202H', skuName: 'Olympic Energy Plus Biscuits 185g', city: 'rajshahi',
    depotId: 'RAJ-SHB-01', depotName: 'Shaheb Bazar Depot', depotLat: 24.3648, depotLng: 88.6001,
    expDate: '2026-12-07', dteDays: 3, qtyOnHand: 168, unitWeightKg: 0.185, mrpBdt: 50, tpBdt: 44.5, dpBdt: 42.2, returnCreditPct: 0.55,
    base: [
      { id: 'RAJ-TAL-01', nameEn: 'Padma General Store', nameBn: 'পদ্মা জেনারেল স্টোর', beat: 'Talaimari (তালাইমারি)', lat: 24.3617, lng: 88.6269, baseTransitMin: 25, cutoffMinutesFromMidnight: 645, naivePacks: 72, p50Packs: 90, q10Packs: 76, q90Packs: 108, q10SellThroughPct: 84, reg: 84, clr: 0, offer: 'Standard TP (৳44.50)', decision: 'ALLOCATE', recovery: 1430, rationale: 'University corridor demand absorbs 3.5 cartons at full Trade Price.' },
      { id: 'RAJ-LAX-02', nameEn: 'Laxmipur Trade House', nameBn: 'লক্ষ্মীপুর ট্রেড হাউস', beat: 'Laxmipur (লক্ষ্মীপুর)', lat: 24.3739, lng: 88.5821, baseTransitMin: 20, cutoffMinutesFromMidnight: 645, naivePacks: 54, p50Packs: 68, q10Packs: 52, q90Packs: 84, q10SellThroughPct: 76, reg: 36, clr: 24, offer: 'Buy 12 Get 1 Free', decision: 'DUAL-CHANNEL CLEAR', recovery: 938, rationale: 'Medical-college footfall clears 60 packs with trade offer before expiry.' },
      { id: 'RAJ-BIN-03', nameEn: 'Binodpur Bazar Mart', nameBn: 'বিনোদপুর বাজার মার্ট', beat: 'Binodpur (বিনোদপুর)', lat: 24.3669, lng: 88.6438, baseTransitMin: 40, cutoffMinutesFromMidnight: 615, naivePacks: 19, p50Packs: 24, q10Packs: 12, q90Packs: 32, q10SellThroughPct: 50, reg: 0, clr: 0, offer: 'Blocked — Low q10', decision: 'BLOCK MOVE', recovery: -144, rationale: 'Downside sell-through (50%) fails 60% safety floor; van space prioritized for Talaimari.' }
    ]
  },
  {
    id: 'KHL-DY-261202I', skuName: 'Aarong Dairy UHT Milk 500ml', city: 'khulna',
    depotId: 'KHL-BOR-01', depotName: 'Boro Bazar Regional Depot', depotLat: 22.8190, depotLng: 89.5635,
    expDate: '2026-12-06', dteDays: 2, qtyOnHand: 192, unitWeightKg: 0.50, mrpBdt: 60, tpBdt: 55.0, dpBdt: 52.8, returnCreditPct: 0.50,
    base: [
      { id: 'KHL-SON-01', nameEn: 'Rupsha Super Mart', nameBn: 'রূপসা সুপার মার্ট', beat: 'Sonadanga (সোনাডাঙ্গা)', lat: 22.8189, lng: 89.5455, baseTransitMin: 30, cutoffMinutesFromMidnight: 630, naivePacks: 82, p50Packs: 104, q10Packs: 88, q90Packs: 124, q10SellThroughPct: 85, reg: 96, clr: 0, offer: 'Standard TP (৳55)', decision: 'ALLOCATE', recovery: 2352, rationale: 'Bus-terminal residential hub clears 4 full cases at full TP.' },
      { id: 'KHL-SHB-02', nameEn: 'Shib Bari Traders', nameBn: 'শিববাড়ি ট্রেডার্স', beat: 'Shib Bari More (শিববাড়ি মোড়)', lat: 22.8218, lng: 89.5531, baseTransitMin: 20, cutoffMinutesFromMidnight: 630, naivePacks: 58, p50Packs: 72, q10Packs: 56, q90Packs: 88, q10SellThroughPct: 78, reg: 24, clr: 48, offer: '8% TP Clearance', decision: 'DUAL-CHANNEL CLEAR', recovery: 1553, rationale: 'Central intersection clears 3 cases via dual-channel split before 48h expiry.' },
      { id: 'KHL-KHA-03', nameEn: 'Khalishpur Corner', nameBn: 'খালিশপুর কর্নার', beat: 'Khalishpur (খালিশপুর)', lat: 22.8604, lng: 89.5444, baseTransitMin: 50, cutoffMinutesFromMidnight: 600, naivePacks: 20, p50Packs: 26, q10Packs: 14, q90Packs: 34, q10SellThroughPct: 53, reg: 0, clr: 0, offer: 'Blocked — Low q10', decision: 'BLOCK MOVE', recovery: -150, rationale: 'Longer northern detour + 53% q10 fails profitability gate.' }
    ]
  },
  {
    id: 'RNG-MB-261202J', skuName: 'PRAN All Time Milk Bread 350g', city: 'rangpur',
    depotId: 'RNG-JCM-01', depotName: 'Jahaj Company More Depot', depotLat: 25.7490, depotLng: 89.2549,
    expDate: '2026-12-06', dteDays: 2, qtyOnHand: 156, unitWeightKg: 0.35, mrpBdt: 50, tpBdt: 44.0, dpBdt: 41.5, returnCreditPct: 0.60,
    base: [
      { id: 'RNG-LAL-01', nameEn: 'Teesta Grocery', nameBn: 'তিস্তা গ্রোসারি', beat: 'Lalbagh Bazar (লালবাগ বাজার)', lat: 25.7325, lng: 89.2548, baseTransitMin: 25, cutoffMinutesFromMidnight: 630, naivePacks: 66, p50Packs: 84, q10Packs: 70, q90Packs: 102, q10SellThroughPct: 83, reg: 72, clr: 0, offer: 'Standard TP (৳44)', decision: 'ALLOCATE', recovery: 1051, rationale: 'Begum Rokeya University & Carmichael belt absorbs 6 crates at full TP.' },
      { id: 'RNG-SHP-02', nameEn: 'Shapla Provision', nameBn: 'শাপলা প্রোভিশন', beat: 'Shapla Chattar (শাপলা চত্বর)', lat: 25.7404, lng: 89.2543, baseTransitMin: 15, cutoffMinutesFromMidnight: 630, naivePacks: 46, p50Packs: 58, q10Packs: 44, q90Packs: 70, q10SellThroughPct: 76, reg: 24, clr: 36, offer: '5% TP Clearance', decision: 'DUAL-CHANNEL CLEAR', recovery: 749, rationale: 'Fast downtown beat clears 5 crates with 5% clearance discount.' },
      { id: 'RNG-MOD-03', nameEn: 'Modern Highway Mart', nameBn: 'মডার্ন হাইওয়ে মার্ট', beat: 'Modern More (মডার্ন মোড়)', lat: 25.7101, lng: 89.2604, baseTransitMin: 45, cutoffMinutesFromMidnight: 600, naivePacks: 18, p50Packs: 22, q10Packs: 12, q90Packs: 30, q10SellThroughPct: 54, reg: 0, clr: 0, offer: 'Blocked — Low q10', decision: 'BLOCK MOVE', recovery: -147, rationale: 'Highway bypass outlet falls below 60% q10 floor; held at depot.' }
    ]
  },
  {
    id: 'BAR-CK-261202K', skuName: 'Dan Cake Vanilla Layer Cake (12-pk)', city: 'barishal',
    depotId: 'BAR-CHK-01', depotName: 'Chawk Bazar Depot', depotLat: 22.7044, depotLng: 90.3738,
    expDate: '2026-12-07', dteDays: 3, qtyOnHand: 84, unitWeightKg: 0.324, mrpBdt: 300, tpBdt: 264.0, dpBdt: 249.0, returnCreditPct: 0.65,
    base: [
      { id: 'BAR-NAT-01', nameEn: 'Kirtankhola Mart', nameBn: 'কীর্তনখোলা মার্ট', beat: 'Nathullabad (নথুল্লাবাদ)', lat: 22.7144, lng: 90.3476, baseTransitMin: 30, cutoffMinutesFromMidnight: 645, naivePacks: 38, p50Packs: 48, q10Packs: 40, q90Packs: 58, q10SellThroughPct: 83, reg: 48, clr: 0, offer: 'Standard TP (৳264)', decision: 'ALLOCATE', recovery: 4291, rationale: 'Central bus terminal retail demand absorbs 48 packs at full Trade Price.' },
      { id: 'BAR-RUP-02', nameEn: 'Rupatali Traders', nameBn: 'রূপাতলী ট্রেডার্স', beat: 'Rupatali (রূপাতলী)', lat: 22.6771, lng: 90.3490, baseTransitMin: 35, cutoffMinutesFromMidnight: 630, naivePacks: 28, p50Packs: 36, q10Packs: 28, q90Packs: 44, q10SellThroughPct: 77, reg: 12, clr: 24, offer: '5% TP Clearance', decision: 'DUAL-CHANNEL CLEAR', recovery: 2710, rationale: 'Southern gateway beat clears remaining 36 packs before expiry.' }
    ]
  },
  {
    id: 'MYM-BS-261202L', skuName: 'Olympic Energy Plus Biscuits 185g', city: 'mymensingh',
    depotId: 'MYM-MEC-01', depotName: 'Mechua Bazar Depot', depotLat: 24.7559, depotLng: 90.4100,
    expDate: '2026-12-08', dteDays: 4, qtyOnHand: 168, unitWeightKg: 0.185, mrpBdt: 50, tpBdt: 44.5, dpBdt: 42.2, returnCreditPct: 0.55,
    base: [
      { id: 'MYM-CHR-01', nameEn: 'Brahmaputra Store', nameBn: 'ব্রহ্মপুত্র স্টোর', beat: 'Charpara (চরপাড়া)', lat: 24.7438, lng: 90.4067, baseTransitMin: 20, cutoffMinutesFromMidnight: 645, naivePacks: 74, p50Packs: 92, q10Packs: 78, q90Packs: 110, q10SellThroughPct: 85, reg: 84, clr: 0, offer: 'Standard TP (৳44.50)', decision: 'ALLOCATE', recovery: 1430, rationale: 'Hospital & transit hub at Charpara clears 3.5 cartons at full TP.' },
      { id: 'MYM-TWN-02', nameEn: 'Town Hall Provision', nameBn: 'টাউন হল প্রোভিশন', beat: 'Town Hall More (টাউন হল মোড়)', lat: 24.7632, lng: 90.3986, baseTransitMin: 20, cutoffMinutesFromMidnight: 645, naivePacks: 56, p50Packs: 70, q10Packs: 54, q90Packs: 84, q10SellThroughPct: 77, reg: 36, clr: 24, offer: 'Buy 12 Get 1 Free', decision: 'DUAL-CHANNEL CLEAR', recovery: 938, rationale: 'Central town beat absorbs 60 packs via trade offer before 4d cutoff.' },
      { id: 'MYM-MSK-03', nameEn: 'Maskanda Bazar', nameBn: 'মাসকান্দা বাজার', beat: 'Maskanda (মাসকান্দা)', lat: 24.7312, lng: 90.4083, baseTransitMin: 35, cutoffMinutesFromMidnight: 615, naivePacks: 18, p50Packs: 22, q10Packs: 11, q90Packs: 30, q10SellThroughPct: 51, reg: 0, clr: 0, offer: 'Blocked — Low q10', decision: 'BLOCK MOVE', recovery: -141, rationale: 'Downside sell-through (51%) falls under 60% floor; held at Mechua Bazar.' }
    ]
  }
];

export function computeShockedAllocations(
  batch: BatchItem,
  shock: ShockKey,
  departureOffsetMin = 0
): { allocations: OutletAllocation[]; heldAtDepot: number } {
  const s = SHOCKS[shock];
  const mult = s.mult;
  const departureMin = 420 + departureOffsetMin;
  const writeOffPerPack = batch.tpBdt * (1 - batch.returnCreditPct);
  let remaining = batch.qtyOnHand;

  const allocations: OutletAllocation[] = batch.base.map((a) => {
    const adjNaive = Math.max(6, Math.round(a.naivePacks * mult));
    const adjP50 = Math.max(8, Math.round(a.p50Packs * mult));
    const adjQ10Packs = Math.max(4, Math.min(adjP50, Math.round(a.q10Packs * mult)));
    const adjQ90Packs = Math.max(adjP50, Math.round(a.q90Packs * mult));
    const adjQ10Pct = Math.min(96, Math.max(30, Math.round(a.q10SellThroughPct * (0.55 + 0.45 * mult))));

    const arrivalMin = departureMin + a.baseTransitMin + s.transitPenaltyMin;
    const latestAllowedMin = a.cutoffMinutesFromMidnight - 120;
    const etaLabel = formatTime(arrivalMin);
    const cutoffLabel = formatTime(a.cutoffMinutesFromMidnight);

    let reg = Math.round(a.reg * Math.min(1.15, mult));
    let clr = Math.round(a.clr * Math.min(1.1, mult));
    let decision: DecisionType = a.decision;
    let offer = a.offer;
    let rationale = a.rationale;

    if (arrivalMin > latestAllowedMin) {
      decision = 'BLOCKED: CUTOFF MISSED';
      reg = 0; clr = 0;
      offer = `Missed 2h Buffer (${etaLabel})`;
      rationale = `Van arrives at ${etaLabel}, inside the 2-hour buffer before ${cutoffLabel} store cutoff. Solver automatically blocks dispatch.`;
    } else if (shock === 'hartal' && adjQ10Pct < 60) {
      decision = 'BLOCK MOVE';
      reg = 0; clr = 0;
      offer = 'Blocked — Hartal Risk';
      rationale = `Hartal multiplier (0.55x) drops q10 sell-through to ${adjQ10Pct}% (<60% floor). Solver blocks dispatch to protect margin.`;
    } else if (shock === 'monsoon' && a.decision === 'ALLOCATE' && adjQ10Pct < 76) {
      decision = 'DUAL-CHANNEL CLEAR';
      clr = Math.max(12, Math.round(reg * 0.35));
      reg = Math.max(0, reg - clr);
      offer = '5% Monsoon Clearance';
      rationale = `Monsoon rain (0.72x) shifts ${clr} packs into 5% clearance to guarantee sell-through before expiry.`;
    } else if (shock === 'eid' && a.decision === 'BLOCK MOVE' && adjQ10Pct >= 60) {
      decision = 'ALLOCATE';
      reg = Math.min(36, adjP50);
      clr = 0;
      offer = 'Standard TP (Eid Uplift)';
      rationale = `Eid surge (1.35x) lifts q10 sell-through to ${adjQ10Pct}% (>=60% floor), unlocking profitable dispatch.`;
    }

    if (decision === 'BLOCK MOVE' || decision === 'BLOCKED: CUTOFF MISSED') {
      reg = 0; clr = 0;
    } else {
      reg = Math.min(reg, remaining);
      remaining = Math.max(0, remaining - reg);
      clr = Math.min(clr, remaining);
      remaining = Math.max(0, remaining - clr);
      if (reg + clr === 0) {
        decision = 'BLOCK MOVE';
        offer = 'Depot Stock Exhausted';
        rationale = 'Higher-priority outlets already consumed full batch qtyOnHand under strict stock conservation.';
      }
    }

    const netRecovery =
      decision === 'BLOCK MOVE' || decision === 'BLOCKED: CUTOFF MISSED'
        ? -Math.round(120 + a.baseTransitMin * 0.6)
        : Math.round(reg * (writeOffPerPack - 3.0) + clr * (writeOffPerPack - batch.tpBdt * 0.08 - 3.0));

    return {
      ...a,
      naivePacks: adjNaive,
      p50Packs: adjP50,
      q10Packs: adjQ10Packs,
      q90Packs: adjQ90Packs,
      q10SellThroughPct: adjQ10Pct,
      reg,
      clr,
      decision,
      recovery: netRecovery,
      offer,
      etaLabel,
      cutoffLabel,
      rationale,
    };
  });

  return { allocations, heldAtDepot: remaining };
}
