import { describe, expect, it } from 'vitest'
import { parametersLine } from './parameters-line'
import type { ReportJob } from './api'

const words = { all: '(all)', yes: 'Yes', no: 'No', rows: (n: number) => `${n} rows` }
const job = (parameters: unknown) => ({ parametersJson: JSON.stringify(parameters) }) as ReportJob

describe('parametersLine', () => {
  // Review O1 (spec 5005): pasted rows are stored as an array of objects (BackOffice 5010); the line names how many,
  // in the caller's words, never "[object Object], …".
  it('shows pasted rows as a count in the caller words', () => {
    const line = parametersLine(
      job({ pairs: [{ reference: 'R1', patientId: 'P1' }, { reference: 'R2', patientId: 'P2' }], stores: ['S1', 'S2'] }),
      words,
    )
    expect(line).toBe('2 rows · S1, S2')
    expect(line).not.toContain('[object Object]')
  })
})
