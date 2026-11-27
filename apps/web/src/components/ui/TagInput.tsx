import { useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { inputClass } from './Inputs'
import { useT } from '../../i18n'

export function TagInput({ value, onChange, placeholder, normalize = (s) => s.trim().toLowerCase() }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; normalize?: (s: string) => string }) {
  const [draft, setDraft] = useState('')
  const { t } = useT()
  const add = (raw: string) => {
    const tag = normalize(raw)
    setDraft('')
    if (tag && !value.includes(tag)) onChange([...value, tag])
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(draft) }
    else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1))
  }
  return (
    <div className={`${inputClass} flex min-h-11 flex-wrap items-center gap-2 py-1.5`}>
      <input className="order-last min-w-24 flex-1 bg-transparent py-1 text-base outline-none" value={draft} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} onBlur={() => draft && add(draft)} enterKeyHint="done" />
      {value.map((tag) => (
        <span key={tag} className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-1 rounded-lg [overflow-wrap:anywhere] bg-slate-100 pl-2.5 pr-0.5 text-sm dark:bg-slate-800">
          {tag}
          <button type="button" aria-label={t('common.remove', { name: tag })} className="grid h-11 w-9 place-items-center rounded-md hover:bg-slate-200 dark:hover:bg-slate-700" onClick={() => onChange(value.filter((v) => v !== tag))}><X size={14} /></button>
        </span>
      ))}
    </div>
  )
}
