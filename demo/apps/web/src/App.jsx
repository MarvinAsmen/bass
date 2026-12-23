import { useEffect, useRef, useState } from 'react'
import content from '../../../shared/content.json'
import Icon from './Icon.jsx'

const params = new URLSearchParams(location.search)
const BUTTON = 'hoverable focus-ring cursor-pointer rounded-full font-semibold transition-transform active:scale-[.97]'

export default function App() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme)
  const [tab, setTab] = useState(params.get('tab') ?? 'today')
  const [done, setDone] = useState(() => new Set(content.habits.filter(h => h.done).map(h => h.id)))

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])

  const toggle = id => setDone(old => {
    const next = new Set(old)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-8">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-4">
        <div className="relative">
          <div className="bg-brand flex size-11 items-center justify-center rounded-full text-sm font-bold">{content.initials}</div>
          <span className="bg-inverse ring-outer absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full">
            <Icon name="check" size={10} />
          </span>
        </div>
        <div className="mr-auto">
          <h1 className="text-xl leading-tight font-bold">{content.app}</h1>
          <p className="fg-muted text-sm">{content.date}</p>
        </div>
        <Segments label="Theme" options={content.themes} value={theme} onChange={setTheme} />
      </header>

      <Tabs value={tab} onChange={setTab} />

      <main>
        {tab === 'today' && <Today done={done} toggle={toggle} setDone={setDone} />}
        {tab === 'progress' && <Progress />}
        {tab === 'new' && <NewHabit />}
      </main>
    </div>
  )
}

function Segments({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="bg-inset flex w-full rounded-full p-1 sm:w-auto">
      {options.map(o => (
        <button key={o.id} aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={`focus-ring flex-1 cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap ${value === o.id ? 'bg-inverse' : 'fg-muted hoverable'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Tabs({ value, onChange }) {
  return (
    <nav className="border-subtle flex gap-1 border-b">
      {content.tabs.map(t => (
        <button key={t.id} aria-current={value === t.id ? 'page' : undefined} onClick={() => onChange(t.id)}
          className={`focus-ring -mb-px flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-sm font-semibold whitespace-nowrap sm:px-3 sm:flex-none ${value === t.id ? 'fg-brand border-current' : 'fg-muted border-transparent'}`}>
          <Icon name={t.icon} size={18} />{t.label}
        </button>
      ))}
    </nav>
  )
}

function Badge({ surface, children }) {
  return <span className={`bg-${surface} rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap`}>{children}</span>
}

function Today({ done, toggle, setDone }) {
  const { hero, habits } = content
  const next = habits.find(h => !done.has(h.id))
  const all = !next
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.1fr_1fr]">
      <section className="bg-inverse flex flex-col gap-5 rounded-3xl p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="fg-brand text-sm font-semibold">{hero.eyebrow}</p>
            <h2 className="text-3xl font-bold tracking-tight">{done.size} of {habits.length} done</h2>
          </div>
          <span className="bg-card flex items-center gap-1 rounded-full py-1 pr-3 pl-2 text-xs font-semibold whitespace-nowrap">
            <Icon name="flame" size={16} className="fg-fixed-flame" />{hero.streak}
          </span>
        </div>
        <div className="bg-inverse-inset h-2.5 overflow-hidden rounded-full" role="progressbar" aria-valuenow={done.size} aria-valuemax={habits.length} aria-label={hero.eyebrow}>
          <div className="bg-glow h-full rounded-full transition-[width]" style={{ width: `${(done.size / habits.length) * 100}%` }} />
        </div>
        <p className="fg-muted text-sm">{hero.text}</p>
        <div className="bg-card flex flex-col gap-3 rounded-2xl p-4">
          {all ? <p className="fg-success flex items-center gap-2 font-semibold"><Icon name="success" />{hero.nextDone}</p> : <>
            <div className="flex items-center gap-3">
              <span className={`bg-${next.surface} flex size-10 items-center justify-center rounded-xl`}><Icon name={next.icon} /></span>
              <div>
                <p className="fg-muted text-xs">{hero.nextLabel}</p>
                <p className="font-semibold">{next.title}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button className={`bg-action-primary ${BUTTON} px-4 py-2 text-sm`} onClick={() => toggle(next.id)}>{hero.done}</button>
              <button className={`border-strong border ${BUTTON} px-4 py-2 text-sm`}>{hero.skip}</button>
            </div>
          </>}
        </div>
        <button className={`bg-action-celebrate glow-move ${BUTTON} py-3.5`} onClick={() => setDone(new Set(all ? habits.filter(h => h.done).map(h => h.id) : habits.map(h => h.id)))}>
          {all ? hero.undo : hero.celebrate}
        </button>
      </section>

      <section className="bg-card border-subtle shadow-raised overflow-hidden rounded-3xl border">
        <h2 className="px-5 pt-5 pb-2 text-lg font-bold">{content.habitsTitle}</h2>
        <ul>
          {habits.map((h, i) => (
            <li key={h.id} className={i ? 'border-subtle border-t' : ''}>
              <button aria-pressed={done.has(h.id)} onClick={() => toggle(h.id)} className="hoverable focus-ring flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left -outline-offset-4">
                <span className={`bg-${h.surface} flex size-10 shrink-0 items-center justify-center rounded-xl`}><Icon name={h.icon} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{h.title}</span>
                  <span className="fg-muted block text-sm">{h.meta}</span>
                </span>
                <Badge surface={h.badge.surface}>{h.badge.text}</Badge>
                {done.has(h.id)
                  ? <span className="bg-brand flex size-7 shrink-0 items-center justify-center rounded-full"><Icon name="check" size={16} /></span>
                  : <span className="border-strong size-7 shrink-0 rounded-full border-2" />}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
        {content.messages.map(m => <Message key={m.kind} {...m} />)}
      </section>
    </div>
  )
}

const TONE = { error: 'fg-error', warning: 'fg-warning', success: 'fg-success', info: 'fg-info' }

function Message({ kind, title, text, action }) {
  return (
    <div className={`bg-${kind}-soft border-subtle flex items-center gap-3 rounded-2xl border p-4`}>
      <Icon name={kind} size={24} className={`${TONE[kind]} shrink-0`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="fg-muted text-sm">{text}</p>
      </div>
      <button className={`bg-action-primary ${BUTTON} shrink-0 px-3.5 py-1.5 text-sm`}>{action}</button>
    </div>
  )
}

function Progress() {
  const { stats, week, lab } = content
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-3 gap-3">
        {stats.map(s => (
          <div key={s.label} className={`bg-${s.surface} rounded-2xl p-4`}>
            <p className="text-3xl font-bold tracking-tight">{s.value}</p>
            <p className="fg-muted text-sm">{s.label}</p>
          </div>
        ))}
      </div>
      <section className="bg-card border-subtle shadow-raised rounded-3xl border p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{content.weekTitle}</h2>
          <div className="fg-muted flex gap-4 text-xs">
            <span className="flex items-center gap-1.5"><i className="bg-brand size-3 rounded" />{content.weekFull}</span>
            <span className="flex items-center gap-1.5"><i className="bg-brand-soft border-strong size-3 rounded border" />{content.weekPartial}</span>
          </div>
        </div>
        <div className="mt-4 flex gap-2 sm:gap-4">
          {week.map(d => (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
              <div className="bg-inset flex h-32 w-full items-end overflow-hidden rounded-xl">
                <div className={`w-full rounded-xl ${d.value === 1 ? 'bg-brand' : 'bg-brand-soft border-strong border'}`} style={{ height: `${d.value * 100}%` }} />
              </div>
              <span className="fg-muted text-xs">{d.day}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-3">
        <div>
          <h2 className="text-lg font-bold">{lab.title}</h2>
          <p className="fg-muted text-sm">{lab.text}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {lab.surfaces.map(s => (
            <div key={s} className={`bg-${s} border-subtle grid gap-3 rounded-2xl border p-3.5`}>
              <div>
                <p className="text-sm font-semibold">{s}</p>
                <p className="fg-muted text-xs">muted <span className="fg-brand">brand</span></p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button className={`bg-action-primary ${BUTTON} px-3 py-1.5 text-xs`}>{lab.primary}</button>
                <button className={`bg-action-secondary ${BUTTON} px-3 py-1.5 text-xs`}>{lab.secondary}</button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function NewHabit() {
  const f = content.form
  const [name, setName] = useState('')
  const [tried, setTried] = useState(params.has('error'))
  const [when, setWhen] = useState(f.whenOptions[0])
  const [days, setDays] = useState(new Set(f.dayOptions.slice(0, 5)))
  const [reminder, setReminder] = useState(true)
  const [toast, setToast] = useState(false)
  const dialog = useRef(null)
  const bad = tried && !name.trim()

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(false), 2500)
    return () => clearTimeout(t)
  }, [toast])

  const save = e => {
    e.preventDefault()
    setTried(true)
    if (name.trim()) { setToast(true); setName(''); setTried(false) }
  }
  const field = 'bg-card focus-ring placeholder:fg-muted w-full rounded-xl border px-3.5 py-2.5'

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <form noValidate onSubmit={save} className="bg-card border-subtle shadow-raised grid gap-5 rounded-3xl border p-5">
        <h2 className="text-lg font-bold">{f.title}</h2>
        <label className="grid gap-1.5 text-sm font-semibold">{f.name}
          <input value={name} onChange={e => setName(e.target.value)} placeholder={f.namePlaceholder} aria-invalid={bad}
            className={`${field} text-base font-normal ${bad ? 'border-error' : 'border-strong'}`} />
          {bad && <span className="fg-error flex items-center gap-1.5 font-normal"><Icon name="error" size={16} />{f.nameError}</span>}
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">{f.note}
          <textarea defaultValue={f.noteValue} rows="2" className={`${field} border-strong text-base font-normal`} />
        </label>
        <div className="grid gap-1.5">
          <p className="text-sm font-semibold">{f.when}</p>
          <Segments label={f.when} options={f.whenOptions.map(o => ({ id: o, label: o }))} value={when} onChange={setWhen} />
        </div>
        <div className="grid gap-1.5">
          <p className="text-sm font-semibold">{f.days}</p>
          <div className="flex justify-between gap-1 sm:justify-start sm:gap-2">
            {f.dayOptions.map(d => {
              const on = days.has(d)
              return (
                <button type="button" key={d} aria-pressed={on} className={`focus-ring hoverable size-10 cursor-pointer rounded-full border text-sm font-semibold ${on ? 'bg-brand border-transparent' : 'border-strong'}`}
                  onClick={() => setDays(old => { const n = new Set(old); on ? n.delete(d) : n.add(d); return n })}>{d}</button>
              )
            })}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">{f.reminder}</p>
            <p className="fg-muted text-sm">{f.reminderText}</p>
          </div>
          <button type="button" role="switch" aria-checked={reminder} aria-label={f.reminder} onClick={() => setReminder(!reminder)}
            className={`focus-ring flex h-8 w-13 shrink-0 cursor-pointer items-center rounded-full border p-1 ${reminder ? 'bg-brand justify-end border-transparent' : 'bg-inset border-strong'}`}>
            <span className={`size-5.5 rounded-full ${reminder ? 'bg-action-primary' : 'bg-inverse'}`} />
          </button>
        </div>
        <div className="flex gap-2">
          <button className={`bg-action-celebrate glow-move ${BUTTON} flex-1 py-3`}>{f.save}</button>
          <button type="button" disabled className="bg-inset fg-disabled rounded-full px-5 py-3 font-semibold">{f.disabled}</button>
        </div>
      </form>

      <section className="bg-error-soft border-subtle grid justify-items-start gap-3 rounded-3xl border p-5">
        <div>
          <h2 className="font-bold">{f.dangerTitle}</h2>
          <p className="fg-muted text-sm">{f.dangerText}</p>
        </div>
        <button className={`bg-action-danger ${BUTTON} px-4 py-2 text-sm`} onClick={() => dialog.current.showModal()}>{f.danger}</button>
      </section>

      <dialog ref={dialog} className="bg-card border-subtle shadow-floating m-auto w-80 rounded-3xl border p-6 backdrop:bg-scrim">
        <h2 className="text-lg font-bold">{f.dialogTitle}</h2>
        <p className="fg-muted mt-1 text-sm">{f.dialogText}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className={`border-strong border ${BUTTON} px-4 py-2 text-sm`} onClick={() => dialog.current.close()}>{f.dialogCancel}</button>
          <button className={`bg-action-danger ${BUTTON} px-4 py-2 text-sm`} onClick={() => dialog.current.close()}>{f.dialogConfirm}</button>
        </div>
      </dialog>

      {toast && (
        <div role="status" className="bg-inverse fixed inset-x-0 bottom-6 mx-auto flex w-fit items-center gap-2 rounded-full px-5 py-3 shadow-floating font-semibold">
          <Icon name="success" className="fg-success" />{f.saved}
        </div>
      )}
    </div>
  )
}
