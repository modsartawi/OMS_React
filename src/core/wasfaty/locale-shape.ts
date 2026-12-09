/**
 * Test-only: the en/ar mirror checks every Wasfaty namespace runs (oms 1066) — the same keys, English plurals in two
 * forms and Arabic in all six, no blank or English-copied Arabic, the same placeholders, and every key a screen builds
 * present. Not imported by app code. (The shape of the insurance namespaces' `i18n-keys.test.ts`.)
 */
import { localeAt } from '@/core/test/locale'

const EN_PLURAL = ['_one', '_other']
const AR_PLURAL = ['_zero', '_one', '_two', '_few', '_many', '_other']

export function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const pluralBase = (key: string, forms: string[]) => forms.map((f) => (key.endsWith(f) ? key.slice(0, -f.length) : null)).find((b) => b !== null) ?? null

function shape(keys: string[], forms: string[]) {
  const plain = new Set<string>()
  const plurals = new Map<string, string[]>()
  for (const key of keys) {
    const base = pluralBase(key, forms)
    if (base === null) plain.add(key)
    else plurals.set(base, [...(plurals.get(base) ?? []), key.slice(base.length)].sort())
  }
  return { plain: [...plain].sort(), plurals: Object.fromEntries([...plurals].sort()) }
}

/** Every mismatch between the two bundles, as readable lines; `[]` when they mirror. */
export function mirrorProblems(en: object, ar: object): string[] {
  const e = shape(leaves(en), EN_PLURAL)
  const a = shape(leaves(ar), AR_PLURAL)
  const problems: string[] = []
  for (const k of e.plain) if (!a.plain.includes(k)) problems.push(`ar lacks ${k}`)
  for (const k of a.plain) if (!e.plain.includes(k)) problems.push(`en lacks ${k}`)
  for (const [base, forms] of Object.entries(e.plurals)) if (forms.join() !== [...EN_PLURAL].sort().join()) problems.push(`en plural ${base}: ${forms}`)
  for (const [base, forms] of Object.entries(a.plurals)) if (forms.join() !== [...AR_PLURAL].sort().join()) problems.push(`ar plural ${base}: ${forms}`)
  if (Object.keys(e.plurals).join() !== Object.keys(a.plurals).join()) problems.push('plural families differ')
  const slots = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join()
  for (const key of a.plain) {
    const av = localeAt(ar, key)
    const ev = localeAt(en, key)
    if (typeof av !== 'string' || av.trim() === '') problems.push(`ar blank ${key}`)
    else if (av === ev) problems.push(`ar copies en ${key}`)
    else if (typeof ev === 'string' && slots(av) !== slots(ev)) problems.push(`placeholders differ ${key}`)
  }
  return problems
}
