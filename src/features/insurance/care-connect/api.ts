/**
 * The Bupa Care Connect support doors (ticket 4569; BackOffice 4568, `CareConnectSupportWebEndpoints`). Cookie-only;
 * the list and a case behind `CareConnectSupport.View`, the setting behind `.Manage`. The grant probe
 * (`CareConnectSupport/Access`) is NOT called: the menu leaf and the page gates read the one permissions answer.
 *
 * Every call goes through `@/core/api` (`api-envelope`): the envelope, 401 and the error taxonomy are its. 🔑 No call
 * sends an actor — the server reads it off the session. Every answer is read field by field (`./wire`).
 */
import { api } from '@/core/api'
import type { CareConnectCase, CareConnectListPage, CareConnectListQuery, CareConnectSettings } from '@/core/models/care-connect-support'
import { agingBody } from './settings'
import { readCase, readListPage, readSettings } from './wire'

const TAG = 'CareConnectSupport'
const seg = (v: string) => encodeURIComponent(v.trim())

/** Every read sits under this prefix. */
export const CARE_CONNECT_KEY = ['care-connect'] as const
export const listKey = (query: CareConnectListQuery) => [...CARE_CONNECT_KEY, 'list', query] as const
export const caseKey = (documentNo: string) => [...CARE_CONNECT_KEY, 'case', documentNo] as const
export const settingsKey = [...CARE_CONNECT_KEY, 'settings'] as const

/** Thrown before any request when the aging days would not be sent: a problem, or the value already saved. */
export class AgingNotSentError extends Error {
  constructor() {
    super('aging days not sent')
    this.name = 'AgingNotSentError'
  }
}

export const careConnectApi = {
  /** `GET CareConnectSupport/List` — a page of orders, with the count per reason. */
  async list(query: CareConnectListQuery): Promise<CareConnectListPage> {
    return readListPage(await api.get<unknown>(`${TAG}/List`, { ...query }))
  },

  /** `GET CareConnectSupport/Case/{documentNo}` — lines, money, documents and guard findings. */
  async case(documentNo: string): Promise<CareConnectCase> {
    return readCase(await api.get<unknown>(`${TAG}/Case/${seg(documentNo)}`))
  },

  /** `GET CareConnectSupport/Settings` — the aging days and their change log. */
  async settings(): Promise<CareConnectSettings> {
    return readSettings(await api.get<unknown>(`${TAG}/Settings`))
  },

  /** `PUT CareConnectSupport/Settings { agingDays }` — answered like the GET. A value the page refuses is never sent. */
  async saveAgingDays(draft: string, saved: number): Promise<CareConnectSettings> {
    const body = agingBody(draft, saved)
    if (!body) throw new AgingNotSentError()
    return readSettings(await api.put<unknown>(`${TAG}/Settings`, body))
  },
}
