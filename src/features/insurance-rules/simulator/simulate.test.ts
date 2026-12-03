/**
 * Ticket 612 — the simulator's request (`POST InsuranceRules/Guards/Simulate`, door 3140): a typed form becomes the
 * brief's body, or says what is missing, field by field and line by line.
 */
import { describe, expect, it } from 'vitest'
import { emptyLine, emptySimForm, lineUnknowns, parseCodes, simulateBody, type SimForm } from './simulate'

const form = (o: Partial<SimForm> = {}): SimForm => ({
  ...emptySimForm(),
  channel: 'oms',
  store: 'P001',
  payer: 'BUPA',
  policy: 'POL-77',
  class: 'A',
  patientKey: '1023456783',
  lines: [{ ...emptyLine(), item: '100101', qty: '2', unit: 'PEN', daysSupply: '28', icd: 'E66.9, z71 ', price: '450.5' }],
  ...o,
})

describe('simulateBody', () => {
  it('turns the typed request into the brief’s body', () => {
    expect(simulateBody(form())).toEqual({
      body: {
        request: {
          channel: 'oms',
          store: 'P001',
          payer: 'BUPA',
          policy: 'POL-77',
          class: 'A',
          lines: [{ line: 1, item: '100101', qty: 2, unit: 'PEN', daysSupply: 28, icd: ['E66.9', 'Z71'], price: 450.5 }],
        },
        patientKey: '1023456783',
      },
      problems: [],
    })
  })

  it('leaves days’ supply out when it is blank (it is optional), and trims every value', () => {
    const r = simulateBody(form({ store: ' P019 ', lines: [{ ...emptyLine(), item: ' 200101 ', qty: '1', unit: 'TAB', daysSupply: '', icd: '', price: '0' }] }))
    expect(r.body?.request.store).toBe('P019')
    expect(r.body?.request.lines).toEqual([{ line: 1, item: '200101', qty: 1, unit: 'TAB', icd: [], price: 0 }])
  })

  it('names each missing or wrong field, the lines by their number', () => {
    const r = simulateBody(
      form({
        store: '',
        patientKey: ' ',
        lines: [
          { ...emptyLine(), item: '', qty: '0', unit: 'PEN', daysSupply: '-1', icd: '', price: 'x' },
          { ...emptyLine(), item: '100101', qty: '1.5', unit: '', daysSupply: '', icd: '', price: '10' },
        ],
      }),
    )
    expect(r.body).toBeNull()
    expect(r.problems).toEqual([
      { field: 'store', problem: 'required' },
      { field: 'patientKey', problem: 'required' },
      { field: 'item', line: 1, problem: 'required' },
      { field: 'qty', line: 1, problem: 'positive' },
      { field: 'daysSupply', line: 1, problem: 'wholeNumber' },
      { field: 'price', line: 1, problem: 'amount' },
      { field: 'qty', line: 2, problem: 'wholeNumber' },
      { field: 'unit', line: 2, problem: 'required' },
    ])
  })

  it('numbers the lines from 1 in the order typed, and sends no document (the saved draft runs)', () => {
    const r = simulateBody(form({ lines: [form().lines[0], { ...emptyLine(), item: '200101', price: '35' }] }))
    expect(r.body?.request.lines.map((l) => [l.line, l.item])).toEqual([
      [1, '100101'],
      [2, '200101'],
    ])
    expect(r.body && 'document' in r.body).toBe(false)
  })

  it('asks for at least one line', () => {
    expect(simulateBody(form({ lines: [] })).problems).toEqual([{ field: 'lines', problem: 'required' }])
  })
})

describe('parseCodes', () => {
  it('splits on commas and spaces, upper-cases and drops repeats', () => {
    expect(parseCodes(' e11.9,E11.9  e66 ;z71')).toEqual(['E11.9', 'E66', 'Z71'])
    expect(parseCodes('')).toEqual([])
  })
})

describe('lineUnknowns', () => {
  it('lists the rules a line could not decide, once each, whether HQ sends ids or { ruleId }', () => {
    expect(lineUnknowns({ unknowns: ['G-004', 'G-007', 'G-004'] })).toEqual(['G-004', 'G-007'])
    expect(lineUnknowns({ unknowns: [{ ruleId: 'G-009' }] as unknown as string[] })).toEqual(['G-009'])
    expect(lineUnknowns({ unknowns: undefined as unknown as string[] })).toEqual([])
  })
})

describe('the request facts the BRE rules read (2026-12-03)', () => {
  const ready = (patch: Partial<SimForm>): SimForm => ({
    ...emptySimForm(),
    store: '1208',
    patientKey: '1000000001',
    lines: [{ ...emptyLine(), item: '245275', price: '250' }],
    ...patch,
  })

  it('sends the claim type, checkpoint, date of birth and policy end only when typed', () => {
    const none = simulateBody(ready({})).body!.request
    expect(none).not.toHaveProperty('claimType')
    expect(none).not.toHaveProperty('checkpoint')
    expect(none).not.toHaveProperty('dob')
    expect(none).not.toHaveProperty('eligibility')

    const all = simulateBody(ready({ claimType: '2', checkpoint: 'dispense', dob: '2025-06-01', policyEnd: '2026-12-31' })).body!.request
    expect(all.claimType).toBe('2')
    expect(all.checkpoint).toBe('dispense')
    expect(all.dob).toBe('2025-06-01')
    expect(all.eligibility).toEqual({ source: 'bupa', answer: { policyEndDate: '2026-12-31' } })
  })

  it('refuses a date that is not yyyy-MM-dd', () => {
    expect(simulateBody(ready({ dob: '01/06/2025', policyEnd: 'soon' })).problems).toEqual([
      { field: 'dob', problem: 'date' },
      { field: 'policyEnd', problem: 'date' },
    ])
  })
})
