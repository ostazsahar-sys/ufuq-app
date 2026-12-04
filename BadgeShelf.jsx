import { useEffect, useState } from 'react'
import { Medal, Loader2, Lock } from 'lucide-react'
import { BADGES, syncBadges } from './badges.js'

/** رف الأوسمة: المكتسب يلمع، والمقفل يعرض الشرط ونسبة التقدم */
export default function BadgeShelf({ refreshKey }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    let alive = true
    syncBadges().then((d) => { if (alive) setData(d) }).catch(() => { if (alive) setData({ earned: {}, progress: {} }) })
    return () => { alive = false }
  }, [refreshKey])

  return (
    <section className="rise-in mt-6 bg-gradient-to-b from-primary/[0.08] to-transparent border border-primary/20 rounded-3xl p-5 md:p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-stone-900 font-display text-base">
          <Medal size={17} className="text-primary" /> أوسمة الإنجاز
        </div>
        {data && (
          <span className="text-primary text-xs font-display bg-primary/10 border border-primary/25 rounded-full px-3 py-1">
            {Object.keys(data.earned).length} / {BADGES.length}
          </span>
        )}
      </div>
      {!data ? (
        <div className="flex items-center justify-center gap-2 text-stone-900/40 py-8 text-sm">
          <Loader2 className="animate-spin" size={16} /> جارٍ تحميل الأوسمة…
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BADGES.map((b) => {
            const got = data.earned[b.id]
            const p = data.progress?.[b.id] || { count: 0 }
            const pct = Math.min(100, Math.round((p.count / b.need) * 100))
            return (
              <div
                key={b.id}
                className={`flex sm:flex-col items-center gap-4 sm:gap-2 rounded-2xl border p-4 sm:text-center transition ${
                  got ? `${b.ring} bg-stone-900/[0.04]` : 'border-stone-900/8 bg-stone-900/[0.02]'
                }`}
              >
                <div className="relative shrink-0">
                  <img src={b.img} alt={b.name} className={`w-20 h-20 sm:w-24 sm:h-24 object-contain ${got ? 'drop-shadow-[0_6px_18px_rgba(214,172,74,0.3)]' : 'badge-locked'}`} />
                  {!got && (
                    <span className="absolute bottom-0 left-0 w-7 h-7 rounded-full bg-white border border-stone-900/15 flex items-center justify-center text-stone-900/60">
                      <Lock size={13} />
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0 w-full">
                  <div className={`font-display ${got ? b.text : 'text-stone-900/75'}`}>{b.name}</div>
                  <div className="text-stone-900/45 text-[11px]">{b.title}</div>
                  {got ? (
                    <div className="text-[11px] text-stone-900/40 mt-2">
                      نُلتِه في {new Date(got.earnedAt).toLocaleDateString('ar', { day: 'numeric', month: 'long' })}
                    </div>
                  ) : (
                    <>
                      <div className="text-[11px] text-stone-900/45 mt-2 leading-relaxed">{b.rule}</div>
                      <div className="h-1.5 rounded-full bg-stone-900/8 mt-2 overflow-hidden">
                        <div className="h-full bg-primary/70 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-[10px] text-stone-900/40 mt-1">
                        {Math.min(p.count, b.need)} / {b.need}
                        {p.accuracy != null && p.count > 0 ? ` · الدقة ${Math.round(p.accuracy * 100)}%` : ''}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
