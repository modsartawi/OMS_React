import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Brain, Database, History, HelpCircle, Loader2, MessageSquarePlus, PencilLine, Send, Sparkles, Square, X } from 'lucide-react'
import { useBoardContext } from '@/core/board-context'
import { useReportContext } from '@/core/report-context'
import { saysIn } from '@/core/rules/sentence'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import IconButton from '@/core/ui/IconButton'
import Ltr from '@/core/ui/Ltr'
import Textarea from '@/core/ui/Textarea'
import { useCopilotPanel } from '@/core/copilot-panel'
import { formatCount, fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatNumber } from '@/core/util/number-format'
import { canSqlAnalytics } from '@/core/analytics-access'
import { usePermissions } from '@/core/permissions'
import { helpContentsQuery } from '@/core/help/help-api'
import { helpDir, useHelpLang } from '@/core/help/help-lang'
import { canReadHelp } from '@/core/help/help-access'
import { howToQuestions } from '@/core/help/how-to'
import { useViewedPerson } from '@/core/view-as'
import ViewAsBar from '@/core/view-as/ViewAsBar'
import ViewAsPicker from '@/core/view-as/ViewAsPicker'
import { COPILOT_STARTERS_KEY } from './access'
import { COPILOT_MAX_QUESTION, copilotAnswerModel, questionFits } from './answer'
import { COPILOT_MAX_QUESTIONS, boxOpen, canAskMore, continuesAsk, questionCount, turnTaps, type CopilotConversation, type CopilotTurn } from './conversation'
import { Answer, QuestionButtons, Refusal, WorkingStep, type AnswerReadings } from './AnswerParts'
import AskedFinding from './AskedFinding'
import { ProposalCard, ScheduleLinks } from './ProposalCard'
import { cardState, proposalCard, type CardState } from './proposal'
import { takeHandedFinding, useCopilotConversation, type PastConversation } from './conversation-store'
import { DEMO_ORDER_NO, lateExample } from './demo'
import { copilotApi } from './api'
import { emptyPanelOffer, howToButtons, type StarterTap } from './starters'
import { COPILOT_ME_KEY, meEntryVisible, meQuery } from './me-api'

/** How close to the end of the thread still counts as "at the end" (px), so new content keeps it there. */
const AT_END = 32

/**
 * The copilot panel (ticket 735, spec 734 D11) — the ONE body both the top bar's side sheet and the
 * `/copilot` page render: the two D12 examples while it is empty, the question box with its
 * 1,000-character limit, the working state for the whole (non-streaming) call, and the answer.
 *
 * The answer is free text from the model, in either script: every block's text is a `<bdi>` (bidi
 * rule). The count under the box is a machine value: `Ltr`, built as one string.
 *
 * Ticket 737 (D5, D7): the panel holds a conversation — a thread numbered by `questionNo`, whose id
 * every follow-up sends back. "New conversation" drops both. At question 10, or on `COPILOT-406`, the
 * box gives way to the offer of a new conversation. A refusal joins the thread in its own words.
 *
 * The question in flight is the store's, not this panel's (review item 2): every mounted panel shows
 * it and locks its box, and its reply lands even when this panel has unmounted. "New conversation"
 * stays open while it is in flight: it abandons the question, whose late reply is then dropped.
 *
 * Ticket 782: a question handed over through the shell's opener (`@/core/copilot-panel`, the ask box
 * on `/analytics`) is taken ONCE and sent through this same conversation. When it cannot be sent now
 * (one in flight, the conversation closed, too long) it waits in the box instead of being lost.
 *
 * CTO demo pass:
 * - The thread opens at its end, and stays there while answers' charts load, until the user scrolls up. A question
 *   sent scrolls to it; an answer that lands scrolls to its start, so a long one is read from the top.
 * - Each turn is set apart: its number on a rule, the question as a bubble on the inline end, the answer as a card.
 * - Past conversations (`history`): beside the thread when the panel is `wide` (full view, `/copilot`), behind a
 *   History toggle otherwise. Opening one brings it back as the conversation.
 */
/**
 * 836: what the copilot will change, while a report is open in its designer or a board in its editor (the core
 * bridges): "Editing: <title>". An answer's edit reaches only that item, unsaved, as one undo step.
 */
function InContext() {
  const { t, i18n } = useTranslation('copilot')
  const report = useReportContext((s) => s.context)
  const reportTitle = useReportContext((s) => s.title)
  const board = useBoardContext((s) => s.context)
  const boardTitle = useBoardContext((s) => s.title)
  if (!report && !board) return null
  const kind = report ? 'report' : 'board'
  const named = saysIn((report ? reportTitle : boardTitle) ?? { en: '', ar: '' }, i18n.language)
  // The item's id for a power user (836): what the AI's edit names, and what the screen's breadcrumb shows.
  const id = report ? report.reportId : board?.boardId ?? null
  return (
    <div className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-muted px-3 py-1.5 text-xs" role="status" data-copilot-in-context={kind}>
      <PencilLine className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{named ? t(`context.editing.${kind}`, { title: fsi(named) }) : t(`context.editingUntitled.${kind}`)}</span>
      {id ? (
        <span className="flex shrink-0 items-center gap-1 text-muted-foreground" data-copilot-in-context-id={id}>
          {t('context.id')}
          <span className="select-all rounded bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            <Ltr>{id}</Ltr>
          </span>
        </span>
      ) : (
        <span className="shrink-0 text-muted-foreground" data-copilot-in-context-id="">
          {t('context.unsaved')}
        </span>
      )}
    </div>
  )
}

/**
 * 894 (BackOffice 3633 R28): the way to "What the copilot knows about me". Shown whenever `GET Copilot/Me` reads (review
 * of 3633: a reader can always see and delete what is kept, whatever the switch); a `COPILOT-430` (no store on the
 * server), no grant, a failure or the wait hide it.
 * The page shares this query, so opening it costs no second call.
 */
function KnowsMeEntry() {
  const { t } = useTranslation('copilot')
  const me = useQuery(meQuery())
  if (!meEntryVisible(me)) return null
  return (
    <Link to="/copilot/me" className="inline-flex items-center gap-1 self-start text-xs font-medium text-primary underline underline-offset-2" data-copilot-me-entry>
      <Brain className="h-3.5 w-3.5" aria-hidden />
      {t('me.entry')}
    </Link>
  )
}

export default function CopilotPanel({ wide = false }: { wide?: boolean }) {
  const { t, i18n } = useTranslation('copilot')
  const [question, setQuestion] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  // Held in the store, not here: the sheet unmounts the panel when an order link navigates (736).
  const conv = useCopilotConversation((s) => s.conv)
  const inFlight = useCopilotConversation((s) => s.inFlight)
  const pending = inFlight?.question ?? null
  const epoch = useCopilotConversation((s) => s.epoch)
  const history = useCopilotConversation((s) => s.history)
  const ask = useCopilotConversation((s) => s.ask)
  const askFromBox = useCopilotConversation((s) => s.askFromBox)
  const clear = useCopilotConversation((s) => s.startNew)
  const stop = useCopilotConversation((s) => s.stop)
  const resume = useCopilotConversation((s) => s.resume)
  // 888 (spec 3632 Q27): the SQL mode toggle, only for a holder of the SQL grant (`canSqlAnalytics`).
  const permissions = usePermissions()
  // Spec 4457 (4561): viewing as a named person, the copilot answers as them and read only — no SQL mode.
  const viewing = useViewedPerson()
  const canSql = canSqlAnalytics(permissions) && !viewing
  const sqlOn = useCopilotConversation((s) => s.sqlMode) && canSql
  const setSqlMode = useCopilotConversation((s) => s.setSqlMode)
  const box = useRef<HTMLTextAreaElement>(null)
  const working = pending !== null

  const handed = useCopilotPanel((s) => s.question)
  useEffect(() => {
    if (handed === null) return
    const q = useCopilotPanel.getState().takeQuestion()
    if (q === null) return
    // A NEW question, never the reply to a pending ask (A37): only the box's own text replies. Not sent (the tenth
    // question's ask pending, among others), it waits in the box.
    if (!questionFits(q) || ask(q, { sqlMode: sqlOn }) === null) setQuestion(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- taken once, in the mode the toggle is in then
  }, [handed, ask])

  // Q46: "Change by asking" on a SQL item: a new conversation in SQL mode, the item sent with the first question.
  const handedItem = useCopilotPanel((s) => s.sqlItem)
  const openSqlItem = useCopilotConversation((s) => s.openSqlItem)
  const sqlItem = useCopilotConversation((s) => s.sqlItem)
  const sqlItemSent = useCopilotConversation((s) => s.sqlItemSent)
  useEffect(() => {
    if (handedItem === null) return
    const item = useCopilotPanel.getState().takeSqlItem()
    if (item === null) return
    openSqlItem(item)
    box.current?.focus()
  }, [handedItem, openSqlItem])

  // 950: "Ask" on a brief line or a pharmacy's scorecard: a new conversation, its written question asked with the
  // finding's id as context, the line drawn at the top by the brief's own card. Not sent (too long, review A7), the
  // conversation and its card are set up all the same and the question waits in the box.
  const handedFinding = useCopilotPanel((s) => s.finding)
  const openFinding = useCopilotConversation((s) => s.openFinding)
  const finding = useCopilotConversation((s) => s.finding)
  useEffect(() => {
    if (handedFinding === null) return
    const boxed = takeHandedFinding(useCopilotPanel.getState().takeFinding, openFinding)
    if (boxed !== null) setQuestion(boxed)
  }, [handedFinding, openFinding])

  // 843: a prefill (the Catalog's "Ask about this area") lands in the box unsent, for the user to read and send.
  const drafted = useCopilotPanel((s) => s.draft)
  useEffect(() => {
    if (drafted === null) return
    const d = useCopilotPanel.getState().takeDraft()
    if (d === null) return
    setQuestion(d)
    box.current?.focus()
  }, [drafted])

  // ── Where the thread is scrolled ───────────────────────────────────────────────────────────────
  const scroller = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  /** Following the end: true on open and after a question is sent, false once the user scrolls up. */
  const stick = useRef(true)
  const toEnd = () => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }
  const turnCount = conv.turns.length
  const seen = useRef(turnCount)
  const listing = showHistory && !wide
  // Opening the panel, a new conversation, one brought back from the history, or back from the list: start at its end.
  useLayoutEffect(() => {
    stick.current = true
    seen.current = turnCount
    toEnd()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the conversation itself changes
  }, [epoch, listing])
  // A question sent: follow it to the end, where it waits.
  useLayoutEffect(() => {
    if (pending === null) return
    stick.current = true
    toEnd()
  }, [pending])
  // An answer landed: show it from its start.
  useLayoutEffect(() => {
    if (turnCount > seen.current) {
      const turns = content.current?.querySelectorAll<HTMLElement>('[data-copilot-turn]')
      const last = turns?.[turns.length - 1]
      const el = scroller.current
      if (last && el) {
        el.scrollTop = Math.max(0, last.offsetTop - 8)
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < AT_END
      }
    }
    seen.current = turnCount
  }, [turnCount])
  // Answers draw their charts after they mount: while following the end, keep to it as they grow.
  useEffect(() => {
    const inner = content.current
    if (!inner || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => {
      if (stick.current) toEnd()
    })
    watch.observe(inner)
    return () => watch.disconnect()
  }, [listing])
  const onScroll = () => {
    const el = scroller.current
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < AT_END
  }

  const tooLong = question.length > COPILOT_MAX_QUESTION
  const canSend = questionFits(question) && !working

  const send = (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSend) return
    // Only the box's own text can be the reply to a pending ask (872, A37).
    if (askFromBox(question.trim(), sqlOn) !== null) setQuestion('')
    // Sent by the Send button, the focus sits on a button that is now disabled: give it back to the box.
    box.current?.focus()
  }
  /** A tapped suggestion (871) is asked at once, in this conversation, saying where it came from; the box keeps what is typed. */
  const askSuggestion = (q: string) => {
    void ask(q, { origin: 'suggestion' })
  }
  /** A tapped choice of the pending ask (872) replies with it at once; the box keeps what is typed. */
  const choose = useCopilotConversation((s) => s.choose)
  const chooseAnswer = (choice: { key: string; label: string }) => {
    void choose(choice)
  }
  /** Stop: the question in flight is abandoned and comes back to the box to change, unless something new is typed there. */
  const stopAsk = () => {
    const stopped = stop()
    if (stopped !== null) setQuestion((typed) => (typed.trim() === '' ? stopped : typed))
    box.current?.focus()
  }
  /** "New conversation": no id, no thread, nothing in flight, an empty box. The one left goes to the history. */
  const startNew = () => {
    clear()
    setQuestion('')
    setShowHistory(false)
    requestAnimationFrame(() => box.current?.focus())
  }
  const open = (index: number) => {
    resume(index)
    setShowHistory(false)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  /** An example fills the box; the order placeholder is selected, so typing the number replaces it. */
  const fillExample = (text: string, select: string | null) => {
    setQuestion(text)
    requestAnimationFrame(() => {
      const el = box.current
      if (!el) return
      el.focus()
      const at = select ? text.indexOf(select) : -1
      if (at >= 0 && select) el.setSelectionRange(at, at + select.length)
      else el.setSelectionRange(text.length, text.length)
    })
  }

  const empty = conv.turns.length === 0 && !working
  // 873 (A52, A53): the reader's starters, read once the panel is empty. A failed read is `null` (never an error), and
  // that, like none, is the two fixed examples. While the read is out the empty state offers nothing, so the examples
  // never flash before the starters.
  // The key is dropped when the user changes, and marked stale by a house-rules save or restore (`COPILOT_STARTERS_KEY`).
  const startersRead = useQuery({ queryKey: COPILOT_STARTERS_KEY, queryFn: () => copilotApi.starters(), enabled: empty, staleTime: 5 * 60_000, retry: false })
  const offer = startersRead.isPending ? null : emptyPanelOffer(startersRead.data, i18n.language)
  /** A starter asks at once, saying it came from a starter; one with a blank goes to the box, unsent, for the reader to complete. */
  const tapStarter = (tap: StarterTap) => {
    if (tap.kind === 'fill') fillExample(tap.text, null)
    else if (ask(tap.question, { origin: tap.origin }) === null) setQuestion(tap.question)
  }
  // oms 952 (spec 4182 §D): the "How do I…?" row, two or three of the help's sample questions in the help language —
  // a row apart from the curator's starters above. A failed or pending read is no row.
  const helpLang = useHelpLang()
  const { t: th } = useTranslation('help', { lng: helpLang })
  // Only for a reader the Help menu leaf shows to (`canReadHelp`, review 4182 #8): no fetch, no row, for anyone else.
  const canHelp = canReadHelp(permissions)
  const helpContents = useQuery({ ...helpContentsQuery('analytics', helpLang), enabled: empty && canHelp, retry: false })
  const howTo = useMemo(() => (canHelp ? howToButtons(howToQuestions(helpContents.data, Math.random)) : []), [canHelp, helpContents.data])
  // An ask pending keeps the box (872): the reply, typed, is the same question, even the tenth's.
  const canAsk = boxOpen(conv)
  const late = lateExample(DEMO_ORDER_NO, t('examples.latePlaceholder'))

  return (
    <div className="flex min-h-0 flex-1 gap-4" data-copilot-panel data-copilot-wide={wide ? 'yes' : 'no'}>
      {wide && (
        <aside className="flex w-64 shrink-0 flex-col gap-2 border-e border-border/60 pe-4" data-copilot-history-aside>
          <Button variant="secondary" onClick={startNew} disabled={empty} data-copilot-new>
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden />
            {t('thread.new')}
          </Button>
          <HistoryList current={empty ? null : conv} history={history} onOpen={open} />
        </aside>
      )}

      <div className={`flex min-h-0 min-w-0 flex-1 flex-col gap-3 ${wide ? 'mx-auto max-w-4xl' : ''}`}>
        {/* Spec 4457 (4561): "View as…" for a curator, and the mark and the way back while viewing as. */}
        <div className="flex shrink-0 justify-end empty:hidden">
          <ViewAsPicker />
        </div>
        <ViewAsBar />
        <InContext />
        {!viewing && <KnowsMeEntry />}
        {(!empty || history.length > 0) && !wide && (
          <div className="flex shrink-0 items-center justify-between gap-2" data-copilot-thread-bar>
            <div className="text-xs font-medium text-muted-foreground">{listing ? t('history.heading') : t('thread.heading')}</div>
            <div className="flex items-center gap-1">
              {history.length > 0 && (
                <Button variant="ghost" onClick={() => setShowHistory((v) => !v)} aria-pressed={showHistory} data-copilot-history-toggle>
                  <History className="h-3.5 w-3.5" aria-hidden />
                  {listing ? t('history.back') : t('history.open', { n: fsi(formatNumber(history.length)) })}
                </Button>
              )}
              {!empty && (
                <Button variant="ghost" onClick={startNew} data-copilot-new>
                  <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden />
                  {t('thread.new')}
                </Button>
              )}
            </div>
          </div>
        )}

        {listing ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <HistoryList current={null} history={history} onOpen={open} titled={false} />
          </div>
        ) : (
          <div
            ref={scroller}
            onScroll={onScroll}
            className="relative min-h-0 flex-1 overflow-y-auto rounded-xl border border-primary-border/60 bg-primary-050 p-3"
            data-copilot-scroller
          >
            <div ref={content} className="flex flex-col gap-4">
              {finding !== null && <AskedFinding finding={finding} />}
              {empty && offer?.kind === 'starters' && (
                <div data-copilot-starters className="flex flex-col gap-2">
                  <div className="text-xs font-medium text-muted-foreground">{t('examples.heading')}</div>
                  <QuestionButtons
                    buttons={offer.starters.map((s, i) => ({
                      key: `${i}-${s.text}`,
                      text: s.text,
                      onClick: () => tapStarter(s.tap),
                      data: { 'data-copilot-starter': s.tap.kind },
                    }))}
                  />
                </div>
              )}

              {empty && howTo.length > 0 && (
                <div dir={helpDir(helpLang)} lang={helpLang} data-copilot-howto className="flex flex-col gap-2">
                  <div className="text-xs font-medium text-muted-foreground">{th('howTo.heading')}</div>
                  <QuestionButtons
                    buttons={howTo.map((s) => ({
                      key: s.text,
                      text: s.text,
                      onClick: () => tapStarter(s.tap),
                      data: { 'data-copilot-howto-question': true },
                    }))}
                  />
                </div>
              )}

              {empty && offer?.kind === 'examples' && (
                <div data-copilot-examples className="flex flex-col gap-2">
                  <div className="text-xs font-medium text-muted-foreground">{t('examples.heading')}</div>
                  {/* The example IS the question the box will send, so its order number is not isolated with
                      `fsi`: those characters would ride into the question. The label is a `<bdi>` instead. */}
                  <QuestionButtons
                    buttons={[
                      { text: t('examples.late', { orderNo: late.orderNo }), select: late.select },
                      { text: t('examples.hungerstation'), select: null },
                    ].map((ex) => ({
                      key: ex.text,
                      text: ex.text,
                      onClick: () => fillExample(ex.text, ex.select),
                      data: { 'data-copilot-example': true },
                    }))}
                  />
                </div>
              )}

              {conv.turns.length > 0 && (
                <ol className="flex flex-col gap-5" data-copilot-thread>
                  {conv.turns.map((turn, i) => {
                    const taps = turnTaps(conv, i, working)
                    return (
                      <Turn
                        key={i}
                        turn={turn}
                        card={cardState(conv, i, inFlight)}
                        continues={continuesAsk(conv, i)}
                        onAsk={taps.suggestions ? askSuggestion : undefined}
                        onChoose={taps.choices ? chooseAnswer : undefined}
                      />
                    )
                  })}
                </ol>
              )}

              {working && (
                <div className="flex flex-col gap-3" data-copilot-pending>
                  <TurnRule label={inFlight?.confirms ? t(inFlight.confirms.cancel ? 'proposal.cancelTurn' : 'proposal.confirmTurn') : t('answer.question')} />
                  {!inFlight?.confirms && <Asked question={pending} sql={inFlight?.sqlMode === true} />}
                  <AnswerRow>
                    <div role="status" data-copilot-working className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      {t('working')}
                      <WorkingStep requestId={inFlight?.requestId ?? null} />
                    </div>
                  </AnswerRow>
                </div>
              )}
            </div>
          </div>
        )}

        {listing ? null : canAsk ? (
          <form onSubmit={send} className="flex shrink-0 flex-col gap-2" data-copilot-form>
            {sqlItem !== null && !sqlItemSent && (
              <p role="note" className="rounded-lg border border-border/60 bg-muted/40 p-2 text-xs" data-copilot-sql-item={sqlItem.itemId}>
                {t('sql.itemOpened')}
              </p>
            )}
            <Field
              label={t('box.label')}
              error={tooLong ? t('box.tooLong', { max: fsi(formatNumber(COPILOT_MAX_QUESTION)) }) : undefined}
              hint={
                <span data-copilot-count>
                  {t('box.chars')} <Ltr>{formatCount(formatNumber(question.length), formatNumber(COPILOT_MAX_QUESTION))}</Ltr>
                </span>
              }
            >
              <Textarea
                ref={box}
                rows={3}
                value={question}
                placeholder={t('box.placeholder')}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={onKeyDown}
                // Never disabled while an answer is out: disabling the focused box drops the focus to the page.
                // The next question can be typed meanwhile; Send (and Enter) wait for the answer.
                aria-busy={working || undefined}
                className="w-full resize-y"
                data-copilot-question
              />
            </Field>
            <div className="flex items-center justify-between gap-2">
              {canSql ? (
                <Button
                  type="button"
                  variant={sqlOn ? 'primary' : 'ghost'}
                  onClick={() => setSqlMode(!sqlOn)}
                  aria-pressed={sqlOn}
                  title={t('sql.toggleHint')}
                  data-copilot-sql-toggle={sqlOn ? 'on' : 'off'}
                >
                  <Database className="h-3.5 w-3.5" aria-hidden />
                  {t('sql.toggle')}
                </Button>
              ) : (
                <span />
              )}
              {/* While the answer is coming, Send becomes Stop: the request is aborted and the question comes back to the box. */}
              {working ? (
                <Button type="button" variant="secondary" onClick={stopAsk} title={t('box.stopHint')} data-copilot-stop>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden />
                  {t('box.stop')}
                </Button>
              ) : (
                <Button type="submit" disabled={!canSend} data-copilot-send>
                  <Send className="h-3.5 w-3.5" aria-hidden />
                  {t('box.send')}
                </Button>
              )}
            </div>
          </form>
        ) : (
          <div className="flex shrink-0 flex-col items-start gap-2 text-sm" data-copilot-offer>
            <p>
              {conv.over ? t('thread.over') : t('thread.full', { max: fsi(formatNumber(COPILOT_MAX_QUESTIONS)) })} {t('thread.offer')}
            </p>
            <Button onClick={startNew} data-copilot-offer-new>
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden />
              {t('thread.new')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * The past conversations, most recent first: each by its first question, how many it asked and when it was left.
 * `current` (full view) heads the list, marked as the one open. Opening one brings it back; the X forgets it.
 */
function HistoryList({
  current,
  history,
  onOpen,
  titled = true,
}: {
  current: CopilotConversation | null
  history: readonly PastConversation[]
  onOpen: (index: number) => void
  /** Its own heading; off where the thread bar above already says it. */
  titled?: boolean
}) {
  const { t } = useTranslation('copilot')
  const forget = useCopilotConversation((s) => s.forget)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto" data-copilot-history>
      {titled && <div className="px-1 text-xs font-medium text-muted-foreground">{t('history.heading')}</div>}
      {current && (
        <div className="rounded-lg bg-primary-050 px-3 py-2 ring-1 ring-primary-border" data-copilot-history-current>
          <div className="text-[11px] font-semibold text-primary-800">{t('history.current')}</div>
          <div className="truncate text-sm">
            <bdi>{current.turns[0]?.question ?? ''}</bdi>
          </div>
        </div>
      )}
      {history.length === 0 && <p className="px-1 text-xs text-muted-foreground">{t('history.none')}</p>}
      <ul className="flex flex-col gap-1">
        {history.map((p, i) => (
          <li key={`${p.at}-${i}`} className="group flex items-start gap-1" data-copilot-history-item>
            <Button
              variant="ghost"
              className="h-auto min-w-0 flex-1 flex-col items-start gap-0.5 rounded-lg py-2 text-start"
              onClick={() => onOpen(i)}
            >
              <span className="w-full truncate text-sm font-normal text-foreground">
                <bdi>{p.conv.turns[0]?.question ?? ''}</bdi>
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">
                {t('history.questions', { count: questionCount(p.conv), n: fsi(formatNumber(questionCount(p.conv))) })}
                {' · '}
                <Ltr>{formatDateTime(new Date(p.at).toISOString())}</Ltr>
              </span>
            </Button>
            <IconButton
              label={t('history.forget')}
              onClick={() => forget(i)}
              className="mt-1.5 opacity-60 group-hover:opacity-100"
              data-copilot-forget
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The rule that opens a turn: its label ("Question 3") on a line across the thread. */
function TurnRule({ label }: { label: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-primary-800">
      <span className="shrink-0">{label}</span>
      <span className="h-px flex-1 bg-primary-border" aria-hidden />
    </div>
  )
}

/** The question as it was asked: a bubble on the inline end, in the primary tint. `sql` (888): asked in SQL mode, said under it. */
function Asked({ question, sql = false }: { question: string; sql?: boolean }) {
  const { t } = useTranslation('copilot')
  return (
    <div className="flex flex-col items-end gap-1" data-copilot-asked data-copilot-asked-sql={sql || undefined}>
      <p className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-se-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground shadow-sm">
        <bdi>{question}</bdi>
      </p>
      {sql && (
        <span className="flex items-center gap-1 text-[11px] text-muted-foreground" data-copilot-asked-in-sql>
          <Database className="h-3 w-3" aria-hidden />
          {t('sql.askedIn')}
        </span>
      )}
    </div>
  )
}

/** The copilot's side of a turn: its mark, then the answer in a card (or, `plain`, a refusal in its own frame). */
function AnswerRow({ children, plain = false }: { children: ReactNode; plain?: boolean }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-gold text-gold-foreground shadow-sm" aria-hidden>
        <Sparkles className="size-3.5" />
      </span>
      <div
        className={`flex min-w-0 flex-1 flex-col gap-2 ${plain ? '' : 'rounded-2xl rounded-ss-sm border border-primary-border bg-card px-3.5 py-2.5 shadow-sm'}`}
      >
        {children}
      </div>
    </div>
  )
}

/**
 * One question in the thread, with its answer or its refusal. `cannot-answer` is not an error, and neither is
 * `figures-only` (870): it is drawn as an answer, its fixed sentence above its tables and its lookups. `onAsk` (871):
 * the latest answer, with nothing in flight; a tap on one of its suggestions asks it. An `asked` answer (872) is its
 * question and choices; `onChoose`: its ask is pending, and a tap replies. `continues`: the turn is that ask's
 * continuation, the same question, so it draws no new number.
 */
function Turn({
  turn,
  card: state,
  continues = false,
  onAsk,
  onChoose,
}: {
  turn: CopilotTurn
  card: CardState
  continues?: boolean
  onAsk?: (question: string) => void
  onChoose?: (choice: { key: string; label: string }) => void
}) {
  const { t, i18n } = useTranslation('copilot')
  const readings = useTurnReadings(turn)
  const outcome = turn.reply ? (turn.reply.outcome ?? 'answered') : 'refused'
  // 885: a proposed answer's card; a confirmation turn (Confirm or Cancel) asked nothing, so it draws no question.
  const card = state === 'none' ? null : proposalCard(turn.reply, i18n.language)
  return (
    <li className="flex flex-col gap-3" data-copilot-turn data-copilot-outcome={outcome} data-copilot-continues={continues || undefined}>
      {!continues && (
        <TurnRule
          label={
            turn.confirms ? (
              t(turn.confirms.cancel ? 'proposal.cancelTurn' : 'proposal.confirmTurn')
            ) : turn.questionNo !== null ? (
              <span data-copilot-turn-no>
                {t('thread.questionNo')} <Ltr>{formatNumber(turn.questionNo)}</Ltr>
              </span>
            ) : (
              t('answer.question')
            )
          }
        />
      )}
      {!turn.confirms && <Asked question={turn.question} sql={turn.reply?.sql !== undefined && turn.reply?.sql !== null} />}
      {!turn.reply ? (
        <AnswerRow plain>
          <Refusal err={turn.refusal} />
        </AnswerRow>
      ) : outcome === 'cannot-answer' ? (
        <AnswerRow plain>
          <div
            className="flex flex-col gap-1.5 rounded-2xl rounded-ss-sm border border-dashed border-border bg-card/60 px-3.5 py-2.5"
            data-copilot-cannot-answer
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden />
              {t('answer.cannotAnswer')}
            </div>
            <Answer model={copilotAnswerModel(turn.reply)} question={turn.question} readings={readings} onAsk={onAsk} />
            <SqlOffer reply={turn.reply} />
          </div>
        </AnswerRow>
      ) : (
        <AnswerRow>
          {card && <ProposalCard card={card} state={state} />}
          <Answer model={copilotAnswerModel(turn.reply)} withText={!card} question={turn.question} readings={readings} onAsk={onAsk} onChoose={onChoose} />
          <ScheduleLinks reply={turn.reply} />
        </AnswerRow>
      )}
    </li>
  )
}

/**
 * "Try in SQL mode" under a can't-answer (888, BackOffice 3674, spec 3632 Q28): the server adds it, never the model, and
 * only for a holder of the SQL grant. A tap turns the toggle on and asks the same question again in SQL mode.
 */
function SqlOffer({ reply }: { reply: CopilotTurn['reply'] }) {
  const { t } = useTranslation('copilot')
  const offer = copilotAnswerModel(reply).sqlOffer
  const busy = useCopilotConversation((s) => s.inFlight !== null)
  const trySqlOffer = useCopilotConversation((s) => s.trySqlOffer)
  if (!offer) return null
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1" data-copilot-sql-offer>
      <Button variant="secondary" disabled={busy} onClick={() => void trySqlOffer(offer)} title={t('sql.offerHint')} data-copilot-sql-offer-try>
        <Database className="h-3.5 w-3.5" aria-hidden />
        {t('sql.offer')}
      </Button>
    </div>
  )
}

/**
 * A thread answer's readings (892, BackOffice 3685/3686): a tapped choice asks the turn's question again, verbatim, with
 * the reading stated; Keep and Not now answer the answer's offer. A Keep refreshes "What the copilot knows about me".
 */
function useTurnReadings(turn: CopilotTurn): AnswerReadings {
  const qc = useQueryClient()
  const ask = useCopilotConversation((s) => s.ask)
  const canChoose = useCopilotConversation((s) => s.inFlight === null && canAskMore(s.conv))
  const offerId = turn.reply?.readingOffer?.id ?? ''
  const offer = useCopilotConversation((s) => s.offerState(offerId))
  const keepReading = useCopilotConversation((s) => s.keepReading)
  const notNowReading = useCopilotConversation((s) => s.notNowReading)
  const conversationId = turn.reply?.conversationId ?? ''
  const proposalId = turn.reply?.namedSet?.id ?? ''
  const namedSet = useCopilotConversation((s) => s.offerState(proposalId))
  const keepNamedSet = useCopilotConversation((s) => s.keepNamedSet)
  const notNowNamedSet = useCopilotConversation((s) => s.notNowNamedSet)
  return {
    choose: (reading) => void ask(turn.question, { statedReading: reading }),
    canChoose,
    offer,
    keep: () => void keepReading(conversationId, offerId)?.then(() => qc.invalidateQueries({ queryKey: COPILOT_ME_KEY, exact: true })),
    notNow: () => void notNowReading(conversationId, offerId),
    namedSet,
    keepSet: () => void keepNamedSet(conversationId, proposalId)?.then(() => qc.invalidateQueries({ queryKey: COPILOT_ME_KEY, exact: true })),
    notNowSet: () => notNowNamedSet(proposalId),
  }
}
