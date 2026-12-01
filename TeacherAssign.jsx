import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, Send, Loader2, X, Trash2, Trophy, ClipboardList } from 'lucide-react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { GRADES, gradeLabel } from '../levels'

const ERAS = ['الجاهلي', 'الإسلامي والأموي', 'العباسي', 'الأندلسي والمملوكي', 'الحديث والمعاصر', 'النثر الأدبي', 'النصوص المعلوماتية']

/** ركن المعلمة: فهرس البحث الذكي + إرسال تحدٍّ أو واجب تفاعلي */
export default function TeacherAssign() {
  const [q, setQ] = useState('')
  const [era, setEra] = useState('')
  const [results, setResults] = useState(null)
  const [pick, setPick] = useState(null)
  const { data: sent } = useLiveShared('assignments', { order: '-createdAt' })

  useEffect(() => {
    let alive = true
    const t = setTimeout(async () => {
      try {
        let rows
        if (q.trim()) rows = await db.searchShared('texts', q.trim(), { fields: ['title', 'author', 'era', 'occasion'], limit: 40 })
        else rows = await db.selectShared('texts', era ? { era } : {}, { limit: 200 })
        if (era) rows = rows.filter((r) => r.era === era)
        if (alive) setResults(rows)
      } catch { if (alive) setResults([]) }
    }, q ? 300 : 0)
    return () => { alive = false; clearTimeout(t) }
  }, [q, era])

  async function remove(a) {
    if (!window.confirm(`حذف «${a.title}» من قائمة الطالبات؟`)) return
    try { await db.deleteShared('assignments', a.id) } catch { /* يبقى ظاهرًا */ }
  }

  return (
    <section className="rise-in mt-4 bg-white border border-stone-900/10 rounded-2xl p-5">
      <h2 className="font-display text-stone-900 text-base flex items-center gap-2"><ClipboardList size={17} className="text-primary" /> ركن المعلمة — فهرس البحث الذكي</h2>
      <p className="text-stone-900/50 text-xs mt-1">ابحثي عن أي قصيدة أو شاعر أو عصر، وأرسليه للطالبات تحديًا أو واجبًا تفاعليًا.</p>

      <div className="relative mt-4">
        <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-900/35" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحثي: المتنبي، الرثاء، العباسي…" className="w-full bg-stone-900/[0.04] border border-stone-900/10 rounded-xl pr-9 pl-3 py-2.5 text-sm focus:outline-none focus:border-primary/50" />
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3">
        {['', ...ERAS].map((e) => (
          <button key={e || 'all'} onClick={() => setEra(e)} className={`text-xs font-display rounded-full px-3 py-1.5 border min-h-[34px] ${era === e ? 'bg-primary/12 border-primary text-primary' : 'border-stone-900/10 text-stone-900/55 hover:border-primary/40'}`}>{e || 'كل العصور'}</button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <div className="max-h-80 overflow-y-auto space-y-2 pl-1">
          {!results ? (
            <div className="flex items-center gap-2 text-stone-900/40 text-sm py-6 justify-center"><Loader2 className="animate-spin" size={15} /> جارٍ البحث…</div>
          ) : results.length === 0 ? (
            <p className="text-stone-900/45 text-sm text-center py-6">لا نتائج — جرّبي كلمة أخرى.</p>
          ) : results.map((t) => (
            <div key={t.id} className="flex items-center gap-3 border border-stone-900/8 rounded-xl px-3 py-2.5 hover:border-primary/30">
              <div className="flex-1 min-w-0">
                <div className="font-display text-sm text-stone-900 truncate">{t.title}</div>
                <div className="text-[11px] text-stone-900/45 truncate">{t.author} · {t.era}</div>
              </div>
              <button onClick={() => setPick(t)} className="shrink-0 inline-flex items-center gap-1 bg-primary text-white text-xs font-display rounded-lg px-3 min-h-[38px] hover:brightness-110"><Send size={13} /> إرسال</button>
            </div>
          ))}
        </div>

        <div>
          <div className="text-xs font-display text-stone-900/60 mb-2">المُرسَل للطالبات ({sent?.length || 0})</div>
          <div className="max-h-80 overflow-y-auto space-y-2 pl-1">
            {(sent || []).length === 0 ? (
              <p className="text-stone-900/40 text-xs text-center py-6 border border-dashed border-stone-900/10 rounded-xl">لم ترسلي أي تحدٍّ أو واجب بعد.</p>
            ) : sent.map((a) => (
              <div key={a.id} className="flex items-center gap-3 bg-stone-900/[0.03] rounded-xl px-3 py-2.5">
                <span className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${a.kind === 'challenge' ? 'bg-amber-100 text-amber-700' : 'bg-secondary/10 text-secondary'}`}>{a.kind === 'challenge' ? <Trophy size={15} /> : <ClipboardList size={15} />}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-display text-sm text-stone-900 truncate">{a.title}</div>
                  <div className="text-[11px] text-stone-900/45 truncate">{a.kind === 'challenge' ? 'تحدٍّ' : 'واجب'} · {a.grade ? gradeLabel(a.grade) : 'كل الصفوف'}{a.due ? ` · حتى ${a.due}` : ''}</div>
                </div>
                <button onClick={() => remove(a)} aria-label="حذف" className="shrink-0 w-9 h-9 rounded-lg text-stone-900/35 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {pick && <SendSheet text={pick} onClose={() => setPick(null)} />}
    </section>
  )
}

function SendSheet({ text, onClose }) {
  const [kind, setKind] = useState('challenge')
  const [grade, setGrade] = useState(0)
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function send() {
    setBusy(true)
    setErr('')
    try {
      await db.insertShared('assignments', {
        slug: text.slug, title: text.title, author: text.author || '', era: text.era || '', track: text.track || '',
        kind, grade: Number(grade) || 0, due, note: note.trim(), createdAt: new Date().toISOString(),
      })
      onClose()
    } catch (e) {
      setErr(e?.say || 'تعذّر الإرسال — حاولي مرة أخرى.')
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center" style={{ height: 'var(--visual-height, 100dvh)' }} onClick={onClose}>
      <div className="w-full md:max-w-md bg-white rounded-t-3xl md:rounded-3xl p-5 md:p-6 overflow-y-auto" style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 2rem)' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-display text-stone-900">إرسال «{text.title}»</div>
          <button onClick={onClose} aria-label="إغلاق" className="w-10 h-10 rounded-full hover:bg-stone-900/5 flex items-center justify-center text-stone-900/50"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          {[{ k: 'challenge', l: 'تحدٍّ', I: Trophy }, { k: 'homework', l: 'واجب تفاعلي', I: ClipboardList }].map(({ k, l, I }) => (
            <button key={k} onClick={() => setKind(k)} className={`rounded-xl border p-3 flex items-center justify-center gap-2 font-display text-sm min-h-[48px] ${kind === k ? 'border-primary bg-primary/10 text-primary' : 'border-stone-900/10 text-stone-900/60'}`}><I size={16} /> {l}</button>
          ))}
        </div>
        <label className="block mt-4 text-xs font-display text-stone-900/60">الصف</label>
        <select value={grade} onChange={(e) => setGrade(e.target.value)} className="mt-1.5 w-full border border-stone-900/12 rounded-xl px-3 py-2.5 text-sm bg-white">
          <option value={0}>كل الصفوف</option>
          {GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
        </select>
        <label className="block mt-4 text-xs font-display text-stone-900/60">آخر موعد (اختياري)</label>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="mt-1.5 w-full border border-stone-900/12 rounded-xl px-3 py-2.5 text-sm" />
        <label className="block mt-4 text-xs font-display text-stone-900/60">رسالة للطالبات (اختياري)</label>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="مثال: حلّلي القصيدة وأجيبي عن أسئلة الفهم قبل الخميس" className="select-text mt-1.5 w-full border border-stone-900/12 rounded-xl px-3 py-2.5 text-sm" />
        {err && <div className="text-xs text-red-700 mt-2">{err}</div>}
        <button onClick={send} disabled={busy} className="mt-4 w-full bg-primary text-white font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 disabled:opacity-50 min-h-[52px]">
          {busy ? <Loader2 className="animate-spin" size={18} /> : <Send size={17} />} أرسلي للطالبات
        </button>
      </div>
    </div>,
    document.getElementById('app-shell') || document.body,
  )
}
