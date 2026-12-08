import type { ReactNode } from 'react'
import Chip from '@/core/ui/Chip'
import { useStLang } from './lang'

/**
 * A store targets page's root in its language (`?lang=`): `dir` and `lang` on it, the language switch on top, never wider
 * than the screen. Lifted from web 1064's parts so web 1063's pages draw the same frame; `ns` carries `lang.label|en|ar`.
 */
export default function StLangFrame({ ns, children, className = 'max-w-5xl' }: { ns: string; children: ReactNode; className?: string }) {
  const { lang, dir, t, setLang } = useStLang(ns)
  return (
    <div dir={dir} lang={lang} className={`flex w-full min-w-0 flex-col gap-3 ${className}`} data-st-page="">
      <div className="flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label={t('lang.label')}>
        {(['en', 'ar'] as const).map((option) => (
          <Chip key={option} on={lang === option} onClick={() => setLang(option)} lang={option} data-st-lang={option}>
            {t(`lang.${option}`)}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  )
}
