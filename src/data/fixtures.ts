export type CityKey = 'dhaka' | 'sylhet';
export type ShockKey = 'normal' | 'monsoon' | 'hartal' | 'eid';
export type DecisionType = 'ALLOCATE' | 'DUAL-CHANNEL CLEAR' | 'BLOCK MOVE';

export interface OutletAllocation {
  outletId: string;
  nameEn: string;
  nameBn: string;
  beat: string;
  lat: number;
  lng: number;
  p50Demand: number;
  q10SellThroughPct: number;
  assignedRegular: number;
  assignedClearance: number;
  clearanceOffer: string;
  decision: DecisionType;
  netRecoveryBdt: number;
  rationale: string;
}

export interface BatchItem {
  batchLotId: string;
  skuCode: string;
  skuName: string;
  packSize: string;
  city: CityKey;
  depotId: string;
  depotName: string;
  depotLat: number;
  depotLng: number;
  mfgDate: string;
  expDate: string;
  dteDays: number;
  qtyOnHand: number;
  dpBdt: number;
  tpBdt: number;
  mrpBdt: number;
  returnCreditPct: number;
  baseAllocations: OutletAllocation[];
}

export const SHOCK_PROFILES: Record<ShockKey, { label: string; multiplier: number; badge: string; note: string }> = {
  normal: {
    label: 'Normal Beat',
    multiplier: 1.0,
    badge: '1.00x baseline',
    note: 'Standard weekday/weekend Bangladesh general-trade sell-through velocity.'
  },
  monsoon: {
    label: 'Monsoon Waterlogging',
    multiplier: 0.72,
    badge: '0.72x demand · +25m transit',
    note: 'Heavy precipitation dampens walk-in footfall and tightens van arrival cutoffs.'
  },
  hartal: {
    label: 'Hartal Disruption',
    multiplier: 0.55,
    badge: '0.55x demand · high return risk',
    note: 'Severe traffic and shutter-down risk forces MILP to block marginal routes.'
  },
  eid: {
    label: 'Eid Demand Surge',
    multiplier: 1.35,
    badge: '1.35x demand · rapid clearance',
    note: 'Pre-festival velocity absorbs near-expiry bakery & dairy stock at full Trade Price.'
  }
};

export const INITIAL_BATCHES: BatchItem[] = [
  {
    batchLotId: 'AT-MB-261202A',
    skuCode: 'AT-MB-350',
    skuName: 'PRAN All Time Milk Bread 350g',
    packSize: '350g (12/crate)',
    city: 'dhaka',
    depotId: 'DHK-JAT-01',
    depotName: 'Jatrabari Regional Depot',
    depotLat: 23.7105,
    depotLng: 90.4355,
    mfgDate: '2026-12-01',
    expDate: '2026-12-06',
    dteDays: 2,
    qtyOnHand: 180,
    dpBdt: 41.5,
    tpBdt: 44.0,
    mrpBdt: 50.0,
    returnCreditPct: 0.60,
    baseAllocations: [
      {
        outletId: 'OUT-MIR-01',
        nameEn: 'Bhai Bhai Enterprise',
        nameBn: 'ভাই ভাই এন্টারপ্রাইজ',
        beat: 'Mirpur-10 Express',
        lat: 23.8071,
        lng: 90.3681,
        p50Demand: 95,
        q10SellThroughPct: 84,
        assignedRegular: 90,
        assignedClearance: 0,
        clearanceOffer: 'Standard TP (৳44)',
        decision: 'ALLOCATE',
        netRecoveryBdt: 1584,
        rationale: 'High commuter turnover absorbs 90 packs at full TP before 48h cutoff.'
      },
      {
        outletId: 'OUT-UTT-02',
        nameEn: 'Uttara Fresh Mart',
        nameBn: 'উত্তরা ফ্রেশ মার্ট',
        beat: 'Uttara Sec 6–7',
        lat: 23.8770,
        lng: 90.3770,
        p50Demand: 60,
        q10SellThroughPct: 76,
        assignedRegular: 36,
        assignedClearance: 24,
        clearanceOffer: 'Buy 10 Get 1 Free',
        decision: 'DUAL-CHANNEL CLEAR',
        netRecoveryBdt: 928,
        rationale: 'Splits 36 regular + 24 trade-offer packs; avoids ৳16.60/pack expiry write-off.'
      },
      {
        outletId: 'OUT-MOT-03',
        nameEn: 'Al-Amin General Store',
        nameBn: 'আল-আমিন জেনারেল স্টোর',
        beat: 'Motijheel CBD',
        lat: 23.7268,
        lng: 90.4216,
        p50Demand: 22,
        q10SellThroughPct: 48,
        assignedRegular: 0,
        assignedClearance: 0,
        clearanceOffer: 'Blocked — Hold at Depot',
        decision: 'BLOCK MOVE',
        netRecoveryBdt: -145,
        rationale: 'Friday office dip pushes q10 sell-through below 60% floor; transfer destroys margin.'
      }
    ]
  },
  {
    batchLotId: 'DC-VL-261110B',
    skuCode: 'DC-VL-324',
    skuName: 'Dan Cake Vanilla Layer Cake (12-pk)',
    packSize: '324g (12-pk)',
    city: 'dhaka',
    depotId: 'DHK-JAT-01',
    depotName: 'Jatrabari Regional Depot',
    depotLat: 23.7105,
    depotLng: 90.4355,
    mfgDate: '2026-10-25',
    expDate: '2026-12-07',
    dteDays: 3,
    qtyOnHand: 96,
    dpBdt: 249.0,
    tpBdt: 264.0,
    mrpBdt: 300.0,
    returnCreditPct: 0.65,
    baseAllocations: [
      {
        outletId: 'OUT-UTT-02',
        nameEn: 'Uttara Fresh Mart',
        nameBn: 'উত্তরা ফ্রেশ মার্ট',
        beat: 'Uttara Sec 6–7',
        lat: 23.8770,
        lng: 90.3770,
        p50Demand: 54,
        q10SellThroughPct: 81,
        assignedRegular: 48,
        assignedClearance: 0,
        clearanceOffer: 'Standard TP (৳264)',
        decision: 'ALLOCATE',
        netRecoveryBdt: 4720,
        rationale: 'Strong family & school-tiffin velocity clears 48 packs at full margin.'
      },
      {
        outletId: 'OUT-JAT-04',
        nameEn: 'Bismillah Wholesale',
        nameBn: 'বিসমিল্লাহ হোলসেল',
        beat: 'Jatrabari Local',
        lat: 23.7145,
        lng: 90.4310,
        p50Demand: 48,
        q10SellThroughPct: 79,
        assignedRegular: 12,
        assignedClearance: 36,
        clearanceOffer: '5% TP Clearance',
        decision: 'DUAL-CHANNEL CLEAR',
        netRecoveryBdt: 3410,
        rationale: 'Adjacent wholesale clearance absorbs remaining 36 packs with near-zero detour cost.'
      }
    ]
  },
  {
    batchLotId: 'AD-UHT-260912C',
    skuCode: 'AD-UHT-500',
    skuName: 'Aarong Dairy UHT Milk 500ml',
    packSize: '500ml (24/case)',
    city: 'sylhet',
    depotId: 'SYL-AMB-01',
    depotName: 'Amberkhana Hub Depot',
    depotLat: 24.9051,
    depotLng: 91.8620,
    mfgDate: '2026-09-12',
    expDate: '2026-12-06',
    dteDays: 2,
    qtyOnHand: 240,
    dpBdt: 52.8,
    tpBdt: 55.0,
    mrpBdt: 60.0,
    returnCreditPct: 0.50,
    baseAllocations: [
      {
        outletId: 'OUT-ZIN-01',
        nameEn: 'Surma Super Store',
        nameBn: 'সুরমা সুপার স্টোর',
        beat: 'Zindabazar Central',
        lat: 24.8956,
        lng: 91.8665,
        p50Demand: 130,
        q10SellThroughPct: 86,
        assignedRegular: 120,
        assignedClearance: 0,
        clearanceOffer: 'Standard TP (৳55)',
        decision: 'ALLOCATE',
        netRecoveryBdt: 3072,
        rationale: 'Highest evening retail velocity in Sylhet; clears 5 full cases before expiry.'
      },
      {
        outletId: 'OUT-SHI-02',
        nameEn: 'Shibganj Bazar Traders',
        nameBn: 'শিবগঞ্জ বাজার ট্রেডার্স',
        beat: 'Shibganj East',
        lat: 24.8945,
        lng: 91.8935,
        p50Demand: 96,
        q10SellThroughPct: 75,
        assignedRegular: 24,
        assignedClearance: 72,
        clearanceOffer: '8% TP Clearance',
        decision: 'DUAL-CHANNEL CLEAR',
        netRecoveryBdt: 1980,
        rationale: 'Price-sensitive east-city market absorbs 3 clearance cases vs ৳26.40/pack write-off.'
      },
      {
        outletId: 'OUT-SUB-03',
        nameEn: 'Subidbazar Corner Mart',
        nameBn: 'সুবিদবাজার কর্নার মার্ট',
        beat: 'Subidbazar West',
        lat: 24.9066,
        lng: 91.8558,
        p50Demand: 28,
        q10SellThroughPct: 52,
        assignedRegular: 0,
        assignedClearance: 0,
        clearanceOffer: 'Blocked — Low Margin',
        decision: 'BLOCK MOVE',
        netRecoveryBdt: -90,
        rationale: 'Downside sell-through (52%) violates safety floor; van space reserved for Zindabazar.'
      }
    ]
  },
  {
    batchLotId: 'OE-BS-260615D',
    skuCode: 'OE-BS-185',
    skuName: 'Olympic Energy Plus Biscuits 185g',
    packSize: '185g (24/carton)',
    city: 'sylhet',
    depotId: 'SYL-AMB-01',
    depotName: 'Amberkhana Hub Depot',
    depotLat: 24.9051,
    depotLng: 91.8620,
    mfgDate: '2026-06-15',
    expDate: '2026-12-08',
    dteDays: 4,
    qtyOnHand: 168,
    dpBdt: 42.2,
    tpBdt: 44.5,
    mrpBdt: 50.0,
    returnCreditPct: 0.55,
    baseAllocations: [
      {
        outletId: 'OUT-ZIN-01',
        nameEn: 'Surma Super Store',
        nameBn: 'সুরমা সুপার স্টোর',
        beat: 'Zindabazar Central',
        lat: 24.8956,
        lng: 91.8665,
        p50Demand: 100,
        q10SellThroughPct: 88,
        assignedRegular: 96,
        assignedClearance: 0,
        clearanceOffer: 'Standard TP (৳44.50)',
        decision: 'ALLOCATE',
        netRecoveryBdt: 1756,
        rationale: 'High tea-stall & family restock rate absorbs 4 cartons with zero discount.'
      },
      {
        outletId: 'OUT-SHI-02',
        nameEn: 'Shibganj Bazar Traders',
        nameBn: 'শিবগঞ্জ বাজার ট্রেডার্স',
        beat: 'Shibganj East',
        lat: 24.8945,
        lng: 91.8935,
        p50Demand: 78,
        q10SellThroughPct: 77,
        assignedRegular: 48,
        assignedClearance: 24,
        clearanceOffer: 'Buy 12 Get 1 Free',
        decision: 'DUAL-CHANNEL CLEAR',
        netRecoveryBdt: 1188,
        rationale: 'Clears remaining 3 cartons before 4-day cutoff with positive net contribution.'
      }
    ]
  }
];

export function computeShockedAllocations(batch: BatchItem, shock: ShockKey): OutletAllocation[] {
  const mult = SHOCK_PROFILES[shock].multiplier;
  return batch.baseAllocations.map((a) => {
    const adjP50 = Math.max(8, Math.round(a.p50Demand * mult));
    const adjQ10 = Math.min(96, Math.max(32, Math.round(a.q10SellThroughPct * (0.75 + 0.25 * mult))));
    let reg = Math.round(a.assignedRegular * Math.min(1.15, mult));
    let clr = Math.round(a.assignedClearance * Math.min(1.1, mult));
    let decision: DecisionType = a.decision;
    let recovery = Math.round(a.netRecoveryBdt * mult);
    let rationale = a.rationale;
    let offer = a.clearanceOffer;

    if (shock === 'hartal' && adjQ10 < 62) {
      decision = 'BLOCK MOVE';
      reg = 0;
      clr = 0;
      recovery = -120;
      offer = 'Blocked — Hartal Risk';
      rationale = `Hartal multiplier (0.55x) drops q10 sell-through to ${adjQ10}% (<60% floor). Solver blocks dispatch to prevent return-claim loss.`;
    } else if (shock === 'monsoon' && a.decision === 'ALLOCATE' && adjQ10 < 72) {
      decision = 'DUAL-CHANNEL CLEAR';
      clr = Math.max(12, Math.round(reg * 0.35));
      reg = Math.max(0, reg - clr);
      offer = '5% Monsoon Clearance';
      rationale = `Monsoon precipitation (0.72x) shifts ${clr} packs into discounted clearance to guarantee sell-through before expiry.`;
    } else if (shock === 'eid' && a.decision === 'BLOCK MOVE') {
      decision = 'ALLOCATE';
      reg = Math.min(36, adjP50);
      clr = 0;
      recovery = Math.round(reg * 16.5);
      offer = 'Standard TP (Eid Uplift)';
      rationale = `Eid demand surge (1.35x) lifts q10 sell-through to ${adjQ10}%, flipping previously blocked outlet to profitable ALLOCATE.`;
    }

    return {
      ...a,
      p50Demand: adjP50,
      q10SellThroughPct: adjQ10,
      assignedRegular: reg,
      assignedClearance: clr,
      decision,
      netRecoveryBdt: recovery,
      clearanceOffer: offer,
      rationale,
    };
  });
}
