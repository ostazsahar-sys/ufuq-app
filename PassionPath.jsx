import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Compass, ChevronLeft, Loader2, Target } from 'lucide-react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { genreOf, EXTENDED_READING } from '../scenes'

const levelFor = (avg) => (avg >= 85 ? { id: 'adeeb', name: 'الأديب' } : avg >= 70 ? { id: 'critic', name: 'الناقد' } : { id: 'explorer', name: 'المكتشف' })

/**
 * مسار الشغف: يحلل أداء الطالبة حسب الغرض الأدبي والفن، ويوصي بنصوص إثرائية من النمط نفسه تناسب مستواها.
 */
export default function PassionPath({ profile }) {
  const navigate = useNavigate()
  const { data: texts } = useLiveShared('texts', { limit: 200 })
  const [byGenre, setByGenre] = useState(null)
  const [doneSlugs, setDoneSlugs] = useState([])
  const [favGenres, setFavGenres] = useState({})

  useEffect(() => {
    let alive = true
    Promise.all([
      db.groupBy('attempts', 'genre', { agg: 'avg', field: 'percent', limit: 50 }).catch(() => []),
      db.groupBy('attempts', 'textSlug', { limit: 200 }).catch(() => []),
      db.groupBy('my_shelf', 'slug', { limit: 200, filters: { type: 'verse' } }).catch(() => []),
    ]).then(([g, s, f]) => {
      if (!alive) return
      setByGenre((g || []).filter((r) => r.key && r.key !== '__null__' && r.key !== 'null'))
      setDoneSlugs((s || []).map((r) => r.key).filter(Boolean))
      setFavGenres(Object.fromEntries((f || []).filter((r) => r.key && r.key !== '__null__').map((r) => [r.key, r.count])))
    })
    return () => { alive = false }
  }, [])

  const { passions, recs } = useMemo(() => {
    if (!byGenre || !texts?.length) return { passions: [], recs: [] }
    // درجة الشغف = متوسط الأداء + أثر عدد المحاولات + الأبيات المفضلة في الغرض
    const favByGenre = {}
    for (const t of texts) {
      if (favGenres[t.slug]) favByGenre[genreOf(t)] = (favByGenre[genreOf(t)] || 0) + favGenres[t.slug]
    }
    const scored = byGenre.map((r) => ({
      genre: r.key,
      avg: Math.round(r.value || 0),
      count: r.count,
      score: (r.value || 0) + Math.min(r.count, 5) * 3 + Math.min(favByGenre[r.key] || 0, 5) * 4,
    }))
    for (const [g, n] of Object.entries(favByGenre)) {
      if (!scored.some((s) => s.genre === g)) scored.push({ genre: g, avg: null, count: 0, score: 40 + n * 4 })
    }
    const top = scored.sort((a, b) => b.score - a.score).slice(0, 2)
    const done = new Set(doneSlugs)
    const grade = Number(profile?.grade) || 10
    const out = []
    for (const p of top) {
      const lv = levelFor(p.avg ?? 60)
      const candidates = texts
        .filter((t) => genreOf(t) === p.genre && !done.has(t.slug))
        .sort((a, b) => Math.abs((a.grade || grade) - grade) - Math.abs((b.grade || grade) - grade))
      for (const t of candidates.slice(0, 2)) out.push({ text: t, genre: p.genre, level: lv })
    }
    // إن لم تتبقَّ نصوص من الغرض نفسه، نقترح من المسار ذاته
    if (!out.length && top.length) {
      const trackOfTop = texts.find((t) => genreOf(t) === top[0].genre)?.track
      texts.filter((t) => t.track === trackOfTop && !done.has(t.slug)).slice(0, 2)
        .forEach((t) => out.push({ text: t, genre: genreOf(t), level: levelFor(top[0].avg ?? 60) }))
    }
    return { passions: top, recs: out.slice(0, 4) }
  }, [byGenre, texts, doneSlugs, favGenres, profile?.grade])

  const loading = byGenre === null || !texts

  return (
    <section className="rise-in mt-8" style={{ animationDelay: '280ms' }}>
      <div className="flex items-center gap-2 mb-1">
        <Compass className="text-secondary" size={20} />
        <h2 className="font-display text-stone-900 text-lg md:text-xl">مسار الشغف — توصيات لكِ</h2>
      </div>
      <p className="text-stone-900/50 text-xs md:text-sm mb-4 leading-relaxed">
        نحلّل الأغراض والفنون التي تبدعين فيها (من نتائج اختباراتك وأبياتك المفضلة) ونقترح نصوصًا إثرائية من النمط نفسه بمستوى يناسبك، مع مهمة قراءة موسعة لكل نص.
      </p>

      {loading ? (
        <div className="flex items-center gap-2 text-primary/60 text-sm py-6"><Loader2 size={16} className="animate-spin" /> نحلّل اهتماماتك…</div>
      ) : passions.length === 0 ? (
        <div className="bg-secondary/[0.06] border border-dashed border-secondary/30 rounded-2xl p-5 text-center">
          <div className="text-3xl mb-2">🧭</div>
          <div className="font-display text-stone-900 text-sm">لم نكتشف شغفك بعد</div>
          <p className="text-stone-900/50 text-xs mt-1 leading-relaxed">حلّي اختبارين أو ثلاثة على نصوص المكتبة، أو احفظي أبياتك المفضلة، وستظهر هنا توصيات مصممة لكِ.</p>
          <button onClick={() => navigate('/library')} className="mt-3 text-secondary text-sm font-display inline-flex items-center gap-1 hover:gap-2 transition-all">ابدئي من المكتبة <ChevronLeft size={15} /></button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-4">
            {passions.map((p) => (
              <div key={p.genre} className="flex items-center gap-2 bg-white border border-secondary/30 rounded-full pl-3 pr-1.5 py-1.5 shadow-sm">
                <span className="w-7 h-7 rounded-full bg-secondary/15 flex items-center justify-center text-sm">✨</span>
                <span className="font-display text-sm text-stone-900">تبدعين في {p.genre}</span>
                {p.avg != null && <span className="text-[11px] text-secondary font-bold">{p.avg}%</span>}
              </div>
            ))}
          </div>
          {recs.length === 0 ? (
            <div className="text-stone-900/50 text-sm bg-stone-900/[0.03] rounded-2xl p-4">أنجزتِ كل نصوص هذا النمط في المكتبة — أحسنتِ! جرّبي مستوى أعلى في النصوص نفسها.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recs.map(({ text: t, genre, level }, i) => (
                <button
                  key={t.slug}
                  onClick={() => navigate(`/text/${t.slug}?level=${level.id}`)}
                  className="rise-in text-right bg-white border border-stone-900/8 rounded-2xl p-4 shadow-sm hover:border-secondary/50 hover:-translate-y-0.5 transition group"
                  style={{ animationDelay: `${340 + i * 70}ms` }}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-display px-2 py-0.5 rounded-full bg-secondary/12 text-secondary border border-secondary/25">{genre}</span>
                    <span className="text-[10px] text-stone-900/40">{t.era}</span>
                    <span className="text-[10px] text-primary mr-auto font-display">مستواك المقترح: {level.name}</span>
                  </div>
                  <div className="font-display text-stone-900 text-base group-hover:text-secondary transition">{t.title}</div>
                  <div className="text-stone-900/45 text-xs">{t.author}</div>
                  {EXTENDED_READING[genre] && (
                    <div className="mt-2.5 flex gap-2 text-xs text-stone-900/65 leading-relaxed bg-primary/[0.06] rounded-xl p-2.5">
                      <Target size={14} className="text-primary shrink-0 mt-0.5" />
                      <span><span className="font-display text-primary">مهمة القراءة الموسعة: </span>{EXTENDED_READING[genre]}</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
