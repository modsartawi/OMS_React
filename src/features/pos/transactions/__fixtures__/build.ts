/* Ticket 1013 vitest fixtures, moved from the approved prototype (oms-react prototype/pos-transaction-console a2aca640). Builders that make the fixtures consistent BY CONSTRUCTION:
 * a line's net / VAT / grand total and its pricing conditions come from one spec, the header
 * totals are the sum of its lines, and the insurance split is computed per deductible group
 * (rate, then the group's cap). Nothing here is a real engine — it is just honest arithmetic.
 */
import type { PosAuditEvent, PosCondition, PosDeductibleGroup, PosLine } from './model'

export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100
const sum = (xs: number[]) => r2(xs.reduce((a, b) => a + b, 0))

// ── ULIDs ────────────────────────────────────────────────────────────────────
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
/** A real-shaped ULID: 48-bit ms time (local wall clock, as the estate stamps) + 80 deterministic bits. */
export function ulidAt(localIso: string, salt: string): string {
  let ms = new Date(localIso).getTime()
  let time = ''
  for (let i = 0; i < 10; i++) {
    time = CROCKFORD[ms % 32] + time
    ms = Math.floor(ms / 32)
  }
  let h = 2166136261
  let rand = ''
  for (let i = 0; i < 16; i++) {
    for (const c of `${salt}:${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
    rand += CROCKFORD[h % 32]
  }
  return time + rand
}

// ── ZATCA simplified-invoice QR (TLV, base64) ────────────────────────────────
export function zatcaQr(seller: string, vatNo: string, stampedAt: string, total: number, vat: number): string {
  const enc = new TextEncoder()
  const parts = [seller, vatNo, `${stampedAt}`, total.toFixed(2), vat.toFixed(2)]
  const bytes: number[] = []
  parts.forEach((p, i) => {
    const v = Array.from(enc.encode(p))
    bytes.push(i + 1, v.length, ...v)
  })
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

// ── Lines + conditions ───────────────────────────────────────────────────────
export interface LineSpec {
  material: string
  group: string
  matType?: string
  desc: string
  descAr: string
  barcode: string
  uom?: string
  qty: number
  /** Unit price EXCLUDING VAT (PR00). */
  unit: number
  vat: 0 | 15
  category: string
  lineType?: 'ITEM' | 'SERVICE'
  salesDisc?: number
  salesDiscReason?: string
  promo?: { amount: number; number: string; name: string }
  bby?: { amount: number; number: string; name: string }
  coupon?: { amount: number; code: string }
  /** Insured: group code + item category; `uncovered` = the payer does not cover it. */
  ins?: { group: string; category: string; approvedQty?: number } | 'uncovered'
  gs1?: boolean
  pickable?: boolean
  daysSupply?: number
  diagnosis?: string
  pharmacistReason?: string
  atp?: number
  maxQty?: number
  /** Header-condition copy distributed onto this line (origin H), e.g. a delivery fee. */
  feeCopy?: { type: string; name: string }
}

export interface GroupSpec {
  code: string
  description: string
  /** Patient share, percent. */
  rate: number
  /** Cap on the patient share across the group (0 = no cap). */
  maxAmount: number
}

export interface LineRefs {
  isReturn?: boolean
  originalTransactionId?: string
  originalLineNumbers?: number[]
  returnReason?: string
  /** Every line voided (a voided transaction keeps its totals as they were). */
  voided?: boolean
  /** Single lines voided inside a live transaction: drawn, but out of the totals. */
  voidedLineNumbers?: number[]
}

/** Scale a spec's quantity and its absolute discounts (a partial return of the same line). */
export function scaleSpec(spec: LineSpec, qty: number): LineSpec {
  const f = qty / spec.qty
  return {
    ...spec,
    qty,
    salesDisc: spec.salesDisc ? r2(spec.salesDisc * f) : undefined,
    promo: spec.promo ? { ...spec.promo, amount: r2(spec.promo.amount * f) } : undefined,
    bby: spec.bby ? { ...spec.bby, amount: r2(spec.bby.amount * f) } : undefined,
    coupon: spec.coupon ? { ...spec.coupon, amount: r2(spec.coupon.amount * f) } : undefined,
  }
}

export interface Priced {
  lines: PosLine[]
  conditions: PosCondition[]
  groups: PosDeductibleGroup[]
  totals: {
    grossValue: number
    salesDiscount: number
    promotionDiscount: number
    promotionCouponDiscount: number
    netValue: number
    taxValue: number
    grandTotal: number
    deductibleAmount: number
    deductibleVat: number
    receivableAmount: number
    receivableVat: number
    uncoveredAmount: number
    uncoveredVat: number
    maxPayerShareTotal: number
    otherAmount: number
    otherVat: number
    /** What the customer pays at the till: everything, or the patient share + uncovered when insured. */
    patientPays: number
  }
}

const cond = (c: Partial<PosCondition> & Pick<PosCondition, 'lineNumber' | 'stepNumber' | 'conditionType' | 'conditionName' | 'conditionValue'>): PosCondition => ({
  conditionCounter: 1,
  calculationType: 'A',
  conditionRate: 0,
  conditionOrigin: 'A',
  isStatistical: false,
  promotionNumber: null,
  bbyNumber: null,
  isPromotionCoupon: false,
  promotionCouponCode: null,
  ...c,
})

/**
 * Price a set of line specs for one transaction. `headerConditions` are the item-0 rows (their money
 * is their RATE; their value is structurally 0 — see BackOffice rule header-condition-money).
 */
export function price(
  transactionId: string,
  specs: LineSpec[],
  opts: { groups?: GroupSpec[]; refs?: LineRefs; headerConditions?: PosCondition[] } = {},
): Priced {
  const groupLeft = new Map((opts.groups ?? []).map((g) => [g.code, g.maxAmount > 0 ? g.maxAmount : Infinity]))
  const groupCalc = new Map<string, { calc: number; applied: number; vat: number }>()
  const lines: PosLine[] = []
  const conditions: PosCondition[] = [...(opts.headerConditions ?? [])]
  const refs = opts.refs ?? {}

  specs.forEach((s, i) => {
    const n = i + 1
    const gross = r2(s.qty * s.unit)
    const salesDisc = s.salesDisc ?? 0
    const promoDisc = r2((s.promo?.amount ?? 0) + (s.bby?.amount ?? 0))
    const couponDisc = s.coupon?.amount ?? 0
    const net = r2(gross - salesDisc - promoDisc - couponDisc)
    const tax = r2((net * s.vat) / 100)
    const grand = r2(net + tax)

    let ded = 0, dedVat = 0, calcDed = 0, rec = 0, recVat = 0, unc = 0, uncVat = 0
    let group: string | null = null
    let insCat: string | null = null
    let approved: number | null = null
    if (s.ins === 'uncovered') {
      unc = net
      uncVat = tax
      insCat = 'NOT_COVERED'
    } else if (s.ins) {
      const g = opts.groups?.find((x) => x.code === (s.ins as { group: string }).group)
      group = s.ins.group
      insCat = s.ins.category
      approved = s.ins.approvedQty ?? s.qty
      calcDed = r2((net * (g?.rate ?? 0)) / 100)
      const left = groupLeft.get(group) ?? Infinity
      ded = r2(Math.min(calcDed, left))
      groupLeft.set(group, r2(left - ded))
      dedVat = r2((ded * s.vat) / 100)
      rec = r2(net - ded)
      recVat = r2(tax - dedVat)
      const gc = groupCalc.get(group) ?? { calc: 0, applied: 0, vat: 0 }
      groupCalc.set(group, { calc: r2(gc.calc + calcDed), applied: r2(gc.applied + ded), vat: r2(gc.vat + dedVat) })
    }

    const lineVoided = !!refs.voided || !!refs.voidedLineNumbers?.includes(n)
    lines.push({
      transactionId,
      lineNumber: n,
      lineType: s.lineType ?? 'ITEM',
      materialNumber: s.material,
      materialGroup: s.group,
      materialType: s.matType ?? (s.lineType === 'SERVICE' ? 'DIEN' : 'HAWA'),
      description: s.desc,
      descriptionAr: s.descAr,
      barcode: s.barcode,
      baseUnit: s.uom ?? 'EA',
      unitOfMeasure: s.uom ?? 'EA',
      numerator: 1,
      denominator: 1,
      quantity: s.qty,
      unitPrice: s.unit,
      grossValue: gross,
      salesDiscount: salesDisc,
      promotionDiscount: promoDisc,
      promotionCouponDiscount: couponDisc,
      promotionCouponCode: s.coupon?.code ?? null,
      netValue: net,
      taxValue: tax,
      grandTotal: grand,
      deductibleAmount: ded,
      deductibleVat: dedVat,
      calculatedDeductible: calcDed,
      maxPayerShare: s.ins && s.ins !== 'uncovered' ? rec : 0,
      receivableAmount: rec,
      receivableVat: recVat,
      uncoveredAmount: unc,
      uncoveredVat: uncVat,
      otherAmount: 0,
      otherVat: 0,
      approvedQuantity: approved,
      deductibleGroup: group,
      insuranceItemCategory: insCat,
      isGs1: s.gs1 ?? false,
      isPickableArticle: s.pickable ?? false,
      daysSupply: s.daysSupply ?? null,
      diagnosis: s.diagnosis ?? null,
      pharmacistSelectionReason: s.pharmacistReason ?? null,
      isReturn: refs.isReturn ?? false,
      isVoided: lineVoided,
      originalLineNumber: refs.originalLineNumbers?.[i] ?? null,
      originalTransactionId: refs.originalTransactionId ?? null,
      returnReasonCode: refs.returnReason ?? null,
      lineControl: lineVoided ? 'V' : 'A',
      lineControlStatus: lineVoided ? 'VOIDED' : 'PRICED',
      originalMaterialNumber: null,
      maxQuantity: s.maxQty ?? null,
      atpAtScan: s.atp ?? null,
      isHostInsuranceMoney: false,
      category: s.category,
      isFreeGoods: false,
    })

    // A fee line priced by a header fee's distributed copy (origin H) carries its price in that copy, and the engine adds
    // it to the line's net: no PR00 beside it (BackOffice rule `header-condition-money`).
    if (!s.feeCopy)
      conditions.push(cond({ lineNumber: n, stepNumber: 10, conditionType: 'PR00', conditionName: 'Price', calculationType: 'C', conditionRate: s.unit, conditionValue: gross }))
    if (salesDisc)
      conditions.push(cond({ lineNumber: n, stepNumber: 100, conditionType: 'ZDIS', conditionName: s.salesDiscReason ?? 'Sales discount (manual)', conditionRate: -r2((salesDisc / gross) * 100), conditionValue: -salesDisc, conditionOrigin: 'M' }))
    if (s.bby)
      conditions.push(cond({ lineNumber: n, stepNumber: 110, conditionType: 'ZBBY', conditionName: s.bby.name, calculationType: 'B', conditionRate: -s.bby.amount, conditionValue: -s.bby.amount, bbyNumber: s.bby.number }))
    if (s.promo)
      conditions.push(cond({ lineNumber: n, stepNumber: 120, conditionType: 'ZPRM', conditionName: s.promo.name, conditionRate: -r2((s.promo.amount / gross) * 100), conditionValue: -s.promo.amount, promotionNumber: s.promo.number }))
    if (s.coupon)
      conditions.push(cond({ lineNumber: n, stepNumber: 130, conditionType: 'ZCOU', conditionName: 'Coupon discount', calculationType: 'B', conditionRate: -s.coupon.amount, conditionValue: -s.coupon.amount, isPromotionCoupon: true, promotionCouponCode: s.coupon.code }))
    if (s.feeCopy)
      conditions.push(cond({ lineNumber: n, stepNumber: 140, conditionType: s.feeCopy.type, conditionName: s.feeCopy.name + ' (header copy)', calculationType: 'B', conditionRate: gross, conditionValue: gross, conditionOrigin: 'H' }))
    conditions.push(cond({ lineNumber: n, stepNumber: 900, conditionType: 'MWST', conditionName: s.vat ? 'Output VAT 15%' : 'Output VAT 0% (zero-rated medicine)', conditionRate: s.vat, conditionValue: tax }))
    if (s.ins && s.ins !== 'uncovered') {
      conditions.push(cond({ lineNumber: n, stepNumber: 950, conditionType: 'ZPAT', conditionName: 'Patient share (deductible)', conditionRate: (opts.groups?.find((g) => g.code === group)?.rate ?? 0), conditionValue: ded, isStatistical: true }))
      conditions.push(cond({ lineNumber: n, stepNumber: 960, conditionType: 'ZRCV', conditionName: 'Payer share (receivable)', conditionRate: 100 - (opts.groups?.find((g) => g.code === group)?.rate ?? 0), conditionValue: rec, isStatistical: true }))
    }
  })

  const groups: PosDeductibleGroup[] = (opts.groups ?? []).map((g) => {
    const c = groupCalc.get(g.code) ?? { calc: 0, applied: 0, vat: 0 }
    return { groupCode: g.code, description: g.description, rate: g.rate, maxAmount: g.maxAmount, calculated: c.calc, applied: c.applied, vat: c.vat }
  })

  const insured = (opts.groups ?? []).length > 0
  const live = lines.filter((l) => !refs.voidedLineNumbers?.includes(l.lineNumber))
  const t = {
    grossValue: sum(live.map((l) => l.grossValue)),
    salesDiscount: sum(live.map((l) => l.salesDiscount)),
    promotionDiscount: sum(live.map((l) => l.promotionDiscount)),
    promotionCouponDiscount: sum(live.map((l) => l.promotionCouponDiscount)),
    netValue: sum(live.map((l) => l.netValue)),
    taxValue: sum(live.map((l) => l.taxValue)),
    grandTotal: sum(live.map((l) => l.grandTotal)),
    deductibleAmount: sum(live.map((l) => l.deductibleAmount)),
    deductibleVat: sum(live.map((l) => l.deductibleVat)),
    receivableAmount: sum(live.map((l) => l.receivableAmount)),
    receivableVat: sum(live.map((l) => l.receivableVat)),
    uncoveredAmount: sum(live.map((l) => l.uncoveredAmount)),
    uncoveredVat: sum(live.map((l) => l.uncoveredVat)),
    maxPayerShareTotal: sum(live.map((l) => l.maxPayerShare)),
    otherAmount: 0,
    otherVat: 0,
    patientPays: 0,
  }
  t.patientPays = insured ? r2(t.deductibleAmount + t.deductibleVat + t.uncoveredAmount + t.uncoveredVat) : t.grandTotal
  return { lines, conditions, groups, totals: t }
}

export const headerCond = (c: Partial<PosCondition> & Pick<PosCondition, 'stepNumber' | 'conditionType' | 'conditionName' | 'conditionRate'>): PosCondition =>
  cond({ lineNumber: 0, conditionValue: 0, conditionOrigin: 'M', ...c })

// ── Audit ────────────────────────────────────────────────────────────────────
export function auditTrail(
  transactionId: string,
  day: string,
  registerId: string,
  rows: [time: string, action: string, operatorId: string, more?: Partial<PosAuditEvent>][],
): PosAuditEvent[] {
  return rows.map(([time, action, operatorId, more], i) => {
    const ts = time.includes('T') ? time : `${day}T${time}`
    return {
      eventId: ulidAt(ts, `${transactionId}:${i}`),
      sequenceNumber: i + 1,
      timestamp: ts,
      action,
      success: true,
      isTraining: false,
      operatorId,
      registerId,
      lineNumber: null,
      reasonCode: null,
      supervisorId: null,
      beforeValue: null,
      afterValue: null,
      details: null,
      otpMobile: null,
      ...more,
    }
  })
}
