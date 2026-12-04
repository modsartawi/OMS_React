import { describe, expect, it } from 'vitest'
import {
  exportName,
  listNameBlock,
  listText,
  parseStores,
  pollEvery,
  progress,
  refusedStores,
  startBlock,
  statusSeverity,
  storageLocationsOf,
  timeOf,
  today,
  units,
} from './runs'

describe('runs — a pasted store list', () => {
  it('splits on spaces, commas, semicolons and lines, upper-cases, keeps zeros and order, once each', () => {
    expect(parseStores(' p740, 1238\n0123;\t1238  P740\r\n')).toEqual(['P740', '1238', '0123'])
    expect(parseStores('   ')).toEqual([])
  })
})

describe('runs — progress and polling', () => {
  it('counts done and failed as closed', () => {
    expect(progress({ done: 3, failed: 1, storeCount: 8 })).toEqual({ closed: 4, total: 8, percent: 50 })
    expect(progress({ done: 0, failed: 0, storeCount: 0 }).percent).toBe(100)
  })

  it('polls while any run is open and stops when all are done', () => {
    expect(pollEvery([{ status: 'done' }, { status: 'running' }])).toBe(5000)
    expect(pollEvery([{ status: 'done' }])).toBe(false)
    expect(pollEvery(undefined)).toBe(false)
  })

  it('draws each status with its severity', () => {
    expect(['done', 'failed', 'running', 'waiting', 'odd'].map(statusSeverity)).toEqual(['ok', 'bad', 'go', 'mute', 'mute'])
  })
})

describe('runs — the start form', () => {
  const ok = { orderKind: 'regular', warehouse: 'DR01', storageLocation: 'A003', stores: ['P740'] }
  it('names what is missing, in the form order', () => {
    expect(startBlock({ ...ok, warehouse: '' })).toBe('warehouse')
    expect(startBlock({ ...ok, storageLocation: '' })).toBe('storageLocation')
    expect(startBlock({ ...ok, stores: [] })).toBe('stores')
    expect(startBlock({ ...ok, stores: Array.from({ length: 1001 }, (_, i) => `S${i}`) })).toBe('tooMany')
    expect(startBlock(ok)).toBeNull()
  })

  it('a direct order needs no warehouse', () => {
    expect(startBlock({ orderKind: 'direct', warehouse: '', storageLocation: '', stores: ['P740'] })).toBeNull()
  })

  it('offers the storage locations of the chosen warehouse', () => {
    const w = [{ warehouse: 'DR01', storageLocations: [{ storageLocation: 'A003', description: 'Milk' }] }]
    expect(storageLocationsOf(w, 'DR01')).toEqual(['A003'])
    expect(storageLocationsOf(w, 'C100')).toEqual([])
  })

  it('reads the stores a refusal names', () => {
    expect(refusedStores({ code: 'DP-RUN-CLOSED-STORES', stores: ['P740', 7] })).toEqual(['P740'])
    expect(refusedStores(null)).toEqual([])
  })
})

describe('runs — times are local wall clock', () => {
  it('today is the local date', () => {
    expect(today(new Date(2026, 11, 4, 0, 30))).toBe('2026-12-04')
  })
  it('a stamp reads as its hh:mm; the empty stamp reads as nothing', () => {
    expect(timeOf('2026-12-04T08:05:13.123')).toBe('08:05')
    expect(timeOf('0001-01-01T00:00:00')).toBe('')
  })
})

describe('runs — saved store lists', () => {
  const lists = [{ listId: 'a', name: 'Sunday wave' }, { listId: 'b', name: 'موجة الأحد' }]
  it('a name is needed, at most 100 characters, and the owner’s once', () => {
    expect(listNameBlock('  ', lists)).toBe('empty')
    expect(listNameBlock('x'.repeat(101), lists)).toBe('tooLong')
    expect(listNameBlock('sunday WAVE ', lists)).toBe('taken')
    expect(listNameBlock('Sunday wave', lists, 'a')).toBeNull()
    expect(listNameBlock('موجة الأحد', lists)).toBe('taken')
    expect(listNameBlock('Tuesday', lists)).toBeNull()
  })
  it('a list fills the paste box one store per line', () => {
    expect(listText(['P740', '1238'])).toBe('P740\n1238')
  })
})

describe('runs — the export', () => {
  it('keeps the server’s name, else the desktop’s pattern', () => {
    const now = new Date(2026, 11, 4, 9)
    expect(exportName('DR01_A003_20261204.txt', { orderKind: 'regular', warehouse: 'X', storageLocation: 'Y' }, now)).toBe('DR01_A003_20261204.txt')
    expect(exportName(null, { orderKind: 'regular', warehouse: 'DR01', storageLocation: 'A003' }, now)).toBe('DR01_A003_20261204.txt')
    expect(exportName(null, { orderKind: 'direct', warehouse: '', storageLocation: '' }, now)).toBe('20261204.txt')
  })
  it('units read whole when whole', () => {
    expect([units(25), units(2.5)]).toEqual(['25', '2.50'])
  })
})
