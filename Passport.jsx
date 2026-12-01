import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookMarked, Loader2 } from 'lucide-react'
import { POETRY_ERAS, MOTTO, BADGES, passportStamps } from '../badges'

const BADGE = BADGES.find((b) => b.id === 'mawsoua')

/** الجواز الرقمي: ختم لكل عصر أدبي تُحلَّل منه قصيدة */
export default function Passport({ refreshKey, compact = false }) {
  const navigate = useNavigate()
  const [stamps, setStamps] = useState(null)

  useEffect(() => {
    let alive = true
    passportStamps().then((s) => { if (alive) setStamps(s) }).catch(() => { if (alive) setStamps({}) })
    return () => { alive = false }
  }, [refreshKey])

  const done = stamps ? POETRY_ERAS.filter((e) => stamps[e.key]).length : 0
  const complete = done === POETRY_ERAS.length

  return (
    <section className="rise-in mt-6 relative overflow-hidden rounded-3xl border-2 border-secondary/40 bg-gradient-to-br from-[#0f3d36] to-[#0b2b26] text-white p-5 md:p-7">
      <div className="absolute inset-0 opacity-[0.07] pointer-events-none" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #fff 0 1px, transparent 1px 14px)' }} />
      <div className="relative flex items-start gap-4">
        <img src={BADGE.img} alt="" className={`w-16 h-16 md:w-20 md:h-20 object-contain shrink-0 ${complete ? 'drop-shadow-[0_0_18px_rgba(251,191,36,0.6)]' : 'opacity-50 grayscale'}`} />
        <div className="flex-1 min-w-0">
          <div className="text-amber-200/80 text-[11px] font-display flex items-center gap-1.5"><BookMarked size={13} /> الجواز الرقمي</div>
          <h2 className="font-display text-lg md:text-xl leading-snug mt-0.5">مسار سفراء الحروف العابرة للعصور</h2>
          <p className="text-white/60 text-xs md:text-sm mt-1 leading-relaxed">
            حلّلي قصيدة من كل عصر في قسم «أسئلة الفهم والتحليل» لتختمها المرشدة الذكية «حصة» في جوازك، والأختام الخمسة تمنحك {BADGE.name}.
          </p>
        </div>
      </div>

      {!stamps ? (
        <div className="relative flex items-center justify-center gap-2 text-white/50 py-8 text-sm"><Loader2 className="animate-spin" size={16} /> جارٍ فتح الجواز…</div>
      ) : (
        <div className={`relative grid grid-cols-2 sm:grid-cols-3 ${compact ? '' : 'lg:grid-cols-5'} gap-3 mt-5`}>
          {POETRY_ERAS.map((e, i) => {
            const s = stamps[e.key]
            return (
              <button
                key={e.key}
                onClick={() => (s?.slug ? navigate(`/text/${s.slug}`) : navigate('/library/poetry'))}
                className={`relative rounded-2xl p-3 min-h-[118px] flex flex-col items-center justify-center text-center transition hover:-translate-y-0.5 ${
                  s ? 'bg-amber-100/10 border-2 border-amber-300/70' : 'border-2 border-dashed border-white/20 hover:border-white/40'
                }`}
              >
                <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl ${s ? 'bg-amber-300/20 border-2 border-amber-300 stamp-in' : 'bg-white/5 border border-white/15 grayscale opacity-50'}`} style={s ? { animationDelay: `${i * 90}ms` } : undefined}>
                  {e.icon}
                </div>
                <div className={`font-display text-xs mt-2 leading-tight ${s ? 'text-amber-100' : 'text-white/55'}`}>{e.short}</div>
                <div className="text-[10px] mt-1 leading-tight text-white/45 line-clamp-2">
                  {s ? `«${s.title}» · ${new Date(s.date).toLocaleDateString('ar', { day: 'numeric', month: 'short' })}` : 'لم يُختم بعد'}
                </div>
              </button>
            )
          })}
        </div>
      )}

      <div className="relative mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-amber-200 font-display text-sm">{complete ? `🎉 نلتِ ${BADGE.name}!` : `${done} / ${POETRY_ERAS.length} أختام`}</div>
        <div className="font-poetry text-amber-100/80 text-sm">﴿ {MOTTO} ﴾</div>
      </div>
    </section>
  )
}
