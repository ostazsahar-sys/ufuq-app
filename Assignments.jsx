import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trophy, ClipboardList, ChevronLeft, CheckCircle2 } from 'lucide-react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { localDay } from '../activity'

/** التحديات والواجبات التي أرسلتها المعلمة لصف الطالبة */
export default function Assignments({ profile }) {
  const navigate = useNavigate()
  const { data } = useLiveShared('assignments', { order: '-createdAt' })
  const [done, setDone] = useState({})
  const today = localDay()

  const list = useMemo(() => (data || []).filter((a) =>
    (!a.grade || Number(a.grade) === Number(profile?.grade)) && (!a.due || a.due >= today)
  ), [data, profile?.grade, today])

  const slugs = list.map((a) => a.slug).join('|')
  useEffect(() => {
    if (!slugs) return
    let alive = true
    const ids = slugs.split('|')
    Promise.all([
      db.select('poem_analysis', { slug: { in: ids }, passed: true }).catch(() => []),
      db.select('attempts', { textSlug: { in: ids } }).catch(() => []),
    ]).then(([a, b]) => {
      if (!alive) return
      const m = {}
      for (const r of [...a, ...b]) m[r.slug || r.textSlug] = true
      setDone(m)
    })
    return () => { alive = false }
  }, [slugs])

  if (!list.length) return null

  return (
    <section className="rise-in mt-6">
      <h2 className="font-display text-stone-900 text-lg md:text-xl mb-3">تحديات وواجبات من معلمتك</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {list.map((a) => {
          const ch = a.kind === 'challenge'
          return (
            <button
              key={a.id}
              onClick={() => navigate(`/text/${a.slug}`)}
              className={`text-right rounded-2xl border p-4 flex items-start gap-3 hover:-translate-y-0.5 transition ${ch ? 'bg-gradient-to-l from-amber-50 to-white border-amber-300/60' : 'bg-gradient-to-l from-secondary/10 to-white border-secondary/30'}`}
            >
              <span className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${ch ? 'bg-amber-100 text-amber-700' : 'bg-secondary/15 text-secondary'}`}>{ch ? <Trophy size={20} /> : <ClipboardList size={20} />}</span>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-display text-stone-900/50">{ch ? 'تحدٍّ' : 'واجب تفاعلي'}{a.due ? ` · حتى ${a.due}` : ''}</div>
                <div className="font-display text-stone-900 mt-0.5">{a.title}</div>
                <div className="text-xs text-stone-900/50">{a.author}{a.era ? ` · ${a.era}` : ''}</div>
                {a.note && <div className="text-xs text-stone-900/70 mt-2 leading-relaxed">{a.note}</div>}
              </div>
              {done[a.slug] ? <CheckCircle2 className="text-secondary shrink-0" size={20} /> : <ChevronLeft className="text-stone-900/30 shrink-0" size={18} />}
            </button>
          )
        })}
      </div>
    </section>
  )
}
