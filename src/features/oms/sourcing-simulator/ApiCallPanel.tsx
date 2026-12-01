import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Copy } from 'lucide-react'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import { copyText } from '@/core/util/copy-text'
import { ApiError } from '@/core/api'
import type { AdvisePin } from '@/core/models/sourcing-run'
import { simulatorApi } from './api'
import {
  CHANNEL_OPTIONAL_FIELDS,
  CHANNEL_ROUTE,
  OPEN_RUN_ROUTE,
  USER_ROUTE,
  USER_ROUTE_ONLY,
  channelCurl,
  channelReplyAsk,
  channelRequestOf,
  jsonText,
  payloadText,
  replyParts,
  sendsField,
} from './api-call-model'
import type { SimulatorTabProps } from './SimulatorTabs'
import type { SimulatorRequest } from './replan-model'

type View = 'developer' | 'page'

/**
 * "Request and reply". First, for a developer: the short payload a channel sends (the order's lines and the customer's
 * place; no settings — the server plans on its candidate weight set), the optional fields and what the server does
 * without each, a `curl` line, and the reply a channel gets for it, asked of the server at the channel's plans-only
 * level. Second, for learning: this page's own call, exactly as sent (it carries the whole draft weight set, which is
 * why it is long), and the full reply the page drew from. The JSON is one left-to-right island, in Arabic too.
 */
export default function ApiCallPanel({ reply, call }: SimulatorTabProps) {
  const { t } = useTranslation('sourcing-simulator')
  const [view, setView] = useState<View>('developer')
  const sent = call?.sent ?? null
  const channel = channelRequestOf(sent?.kind === 'open' ? null : (call?.ask ?? null))
  return (
    <div className="flex flex-col gap-3" data-sim-api-call="">
      <div role="group" aria-label={t('apiCall.viewLabel')} className="flex flex-wrap gap-1">
        {(['developer', 'page'] as const).map((v) => (
          <Chip key={v} on={view === v} onClick={() => setView(v)} data-sim-api-view={v}>
            {t(`apiCall.views.${v}`)}
          </Chip>
        ))}
      </div>

      {view === 'page' ? (
        <>
          <p className="text-xs text-muted-foreground">{t('apiCall.pageLede')}</p>
          {sent?.kind === 'open' ? (
            <Block title={t('apiCall.request')} line={`GET /${OPEN_RUN_ROUTE}?runId=${sent.runId}`} hook="request">
              <p className="text-xs text-muted-foreground">{t('apiCall.storedNoBody')}</p>
            </Block>
          ) : sent ? (
            <Block title={t('apiCall.request')} line={`POST /${USER_ROUTE}`} copy={jsonText(sent.body)} hook="request">
              <Json text={jsonText(sent.body)} />
            </Block>
          ) : null}
          <Block title={t('apiCall.reply')} line={t('apiCall.replyLine')} copy={jsonText(reply)} hook="reply">
            <ReplyParts reply={reply} />
          </Block>
        </>
      ) : typeof channel === 'string' ? (
        <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground" data-sim-api-no-channel={channel}>
          {t(`apiCall.noChannel.${channel}`)}
        </p>
      ) : (
        <DeveloperView body={channel} runId={reply.runId} pins={call?.ask?.pins ?? []} pageDraft={!!reply.weightSet?.draft} />
      )}
    </div>
  )
}

/** The developer's view: the channel's payload, its optional fields, the settings the server applies, and its reply. */
function DeveloperView({ body, runId, pins, pageDraft }: { body: Record<string, unknown>; runId: string; pins: AdvisePin[]; pageDraft: boolean }) {
  const { t } = useTranslation('sourcing-simulator')
  const answer = useQuery({
    queryKey: ['sourcing-simulator', 'channel-reply', runId, JSON.stringify(pins)] as const,
    queryFn: () => simulatorApi.advise(channelReplyAsk(runId, pins)),
    staleTime: Infinity,
    retry: false,
  })
  const set = answer.data?.weightSet
  return (
    <>
      <p className="text-xs text-muted-foreground">{t('apiCall.channelLede', { fields: USER_ROUTE_ONLY.join(', ') })}</p>
      <Block title={t('apiCall.request')} line={`POST {address}/${CHANNEL_ROUTE}`} copy={payloadText(body)} hook="channel-request">
        <p className="text-xs text-muted-foreground" dir="ltr">
          x-api-key: {'{your key}'} · Content-Type: application/json
        </p>
        <Json text={payloadText(body)} />
      </Block>

      <section className="flex flex-col gap-1 rounded-md border border-border p-3" data-sim-api-settings="">
        <h4 className="text-sm font-semibold">{t('apiCall.settingsTitle')}</h4>
        <p className="text-xs text-muted-foreground">
          {set ? t('apiCall.settingsSet', { name: set.name, version: set.version }) : t('apiCall.settingsCandidate')}
        </p>
        {pageDraft && <p className="text-xs text-attention-800">{t('apiCall.settingsDraft')}</p>}
        <table className="mt-2 w-full text-xs">
          <thead>
            <tr className="text-start text-muted-foreground">
              <th className="py-1 pe-3 text-start font-medium">{t('apiCall.fieldHead')}</th>
              <th className="py-1 pe-3 text-start font-medium">{t('apiCall.sentHead')}</th>
              <th className="py-1 text-start font-medium">{t('apiCall.withoutHead')}</th>
            </tr>
          </thead>
          <tbody>
            {CHANNEL_OPTIONAL_FIELDS.map((f) => (
              <tr key={f} className="border-t border-border align-top" data-sim-api-field={f}>
                <td className="py-1 pe-3 font-mono" dir="ltr">
                  {f}
                </td>
                <td className="py-1 pe-3">{t(sendsField(body, f) ? 'apiCall.sentYes' : 'apiCall.sentNo')}</td>
                <td className="py-1">{t(`apiCall.fields.${f.replace(/\W+/g, '_')}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Block title="curl" line={t('apiCall.curlLine')} copy={channelCurl(body)} hook="curl">
        <Json text={channelCurl(body)} />
      </Block>

      {answer.data ? (
        <Block title={t('apiCall.reply')} line={t('apiCall.channelReplyLine')} copy={jsonText(answer.data)} hook="channel-reply">
          <p className="text-xs text-muted-foreground">{t('apiCall.channelReply')}</p>
          <ReplyParts reply={answer.data} />
        </Block>
      ) : (
        <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground" data-sim-api-channel-reply={answer.isError ? 'failed' : 'loading'}>
          {answer.isError ? t('apiCall.channelReplyFailed') : t('apiCall.channelReplyLoading')}
        </p>
      )}
    </>
  )
}

/**
 * A refused run's call, under the refusal: the body as sent and the error as the envelope carried it, with the server's
 * own message (it names the setting or the field: `{setting}: {what}`), so the refusal reads exactly as a channel's
 * developer would meet it. Folded until asked for.
 */
export function RefusedCall({ sent, error }: { sent: SimulatorRequest | undefined; error: unknown }) {
  const { t } = useTranslation('sourcing-simulator')
  const reply =
    error instanceof ApiError
      ? { statusCode: error.statusCode, success: false, message: error.message, errors: error.details }
      : { message: error instanceof Error ? error.message : String(error) }
  const status = error instanceof ApiError ? error.statusCode : null
  return (
    <details className="rounded-md border border-border bg-card" data-sim-refused-call="">
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{t('apiCall.refusedSummary')}</summary>
      <div className="flex flex-col gap-3 p-3 pt-0">
        {sent && (
          <Block title={t('apiCall.request')} line={`POST /${USER_ROUTE}`} copy={jsonText(sent)} hook="refused-request">
            <Json text={jsonText(sent)} />
          </Block>
        )}
        <Block title={t('apiCall.reply')} line={status ? String(status) : '—'} copy={jsonText(reply)} hook="refused-reply">
          <Json text={jsonText(reply)} />
        </Block>
      </div>
    </details>
  )
}

/** A titled part: its one-line address, a Copy button when there is text to copy, and its body. */
function Block({ title, line, copy, hook, children }: { title: string; line: string; copy?: string; hook: string; children: React.ReactNode }) {
  const { t } = useTranslation('sourcing-simulator')
  const onCopy = async () => {
    if ((await copyText(copy ?? '')) === 'copied') notify.success(t('apiCall.copied'))
    else notify.error(t('apiCall.notCopied'))
  }
  return (
    <section className="flex flex-col gap-2 rounded-md border border-border p-3" data-sim-api-block={hook}>
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-sm font-semibold">{title}</h4>
        <code dir="ltr" className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
          {line}
        </code>
        {copy !== undefined && (
          <Button variant="ghost" className="ms-auto" onClick={() => void onCopy()} data-sim-api-copy={hook}>
            <Copy className="size-3.5" aria-hidden />
            {t('apiCall.copy')}
          </Button>
        )}
      </div>
      {children}
    </section>
  )
}

function Json({ text }: { text: string }) {
  return (
    <pre dir="ltr" className="max-h-96 overflow-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre">
      {text}
    </pre>
  )
}

/** The reply by its top-level fields, each folded with its size, so the big parts (the solver's) read as big closed. */
function ReplyParts({ reply }: { reply: SimulatorTabProps['reply'] }) {
  const { t } = useTranslation('sourcing-simulator')
  return (
    <div className="flex flex-col gap-1" dir="ltr">
      {replyParts(reply).map((p) => (
        <details key={p.name} className="rounded-md border border-border" data-sim-api-part={p.name}>
          <summary className="flex cursor-pointer items-center gap-2 px-2 py-1 font-mono text-xs">
            <span className="font-semibold">{p.name}</span>
            {p.count !== null && <span className="text-muted-foreground">{t('apiCall.count', { count: p.count })}</span>}
            <span className="ms-auto text-muted-foreground">{t('apiCall.size', { count: p.size, size: p.size.toLocaleString('en') })}</span>
          </summary>
          <Json text={p.text} />
        </details>
      ))}
    </div>
  )
}
