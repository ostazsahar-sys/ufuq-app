import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ChevronLeft, Feather, ScrollText, FileText, Loader2 } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import FooterCredit from '../components/FooterCredit'

const TRACKS = [
  { key: 'all', name: 'كل المسارات', icon: null },
  { key: 'poetry', name: 'الشعر عبر العصور', icon: Feather },
  { key: 'prose', name: 'النثر الأدبي', icon: ScrollText },
  { key: 'info', name: 'النصوص المعلوماتية', icon: FileText },
]

const TRACK_STYLE = {
  poetry: { label: 'شعر', cls: 'bg-amber-500/15 text-amber-700 border-amber-500/30' },
  prose: { label: 'نثر أدبي', cls: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30' },
  info: { label: 'معلوماتي', cls: 'bg-sky-500/15 text-sky-700 border-sky-500/30' },
}

export default function Library() {
  const { track } = useParams()
  const navigate = useNavigate()
  const activeTrack = TRACKS.some((t) => t.key === track) ? track : 'all'
  const { data: texts, loading } = useLiveShared('texts', { limit: 200 })
  const [era, setEra] = useState('all')

  const eras = useMemo(() => {
    const set = new Set((texts || []).map((t) => t.era).filter(Boolean))
    return ['all', ...Array.from(set)]
  }, [texts])

  const list = useMemo(() => {
    let rows = texts || []
    if (activeTrack !== 'all') rows = rows.filter((t) => t.track === activeTrack)
    if (era !== 'all') rows = rows.filter((t) => t.era === era)
    return rows
  }, [texts, activeTrack, era])

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in">
          <h1 className="font-display text-2xl md:text-3xl text-stone-900">المكتبة التعليمية</h1>
          <p className="text-stone-900/50 text-sm mt-1.5">نصوص مختارة وفق المسارات الثلاثة — مع الشرح والبلاغة والإعراب واختبار لكل نص.</p>
        </header>

        {/* تبويبات المسارات */}
        <div className="flex gap-2 overflow-x-auto mt-5 pb-1 rise-in" style={{ animationDelay: '60ms' }}>
          {TRACKS.map((t) => {
            const active = activeTrack === t.key
            return (
              <button
                key={t.key}
                onClick={() => navigate(t.key === 'all' ? '/library' : `/library/${t.key}`)}
                className={`shrink-0 flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-display border transition min-h-[44px] ${
                  active
                    ? 'bg-primary text-[#1a1408] border-primary'
                    : 'bg-stone-900/[0.04] text-stone-900/60 border-stone-900/10 hover:border-primary/40'
                }`}
              >
                {t.icon && <t.icon size={15} />}
                {t.name}
              </button>
            )
          })}
        </div>

        {/* فلتر العصور */}
        <div className="flex gap-2 overflow-x-auto mt-3 pb-1">
          {eras.map((e) => (
            <button
              key={e}
              onClick={() => setEra(e)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs border transition min-h-[36px] ${
                era === e
                  ? 'bg-secondary/20 text-secondary border-secondary/40'
                  : 'bg-transparent text-stone-900/45 border-stone-900/10 hover:border-secondary/40'
              }`}
            >
              {e === 'all' ? 'كل العصور والفنون' : e}
            </button>
          ))}
        </div>

        {/* القائمة */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 text-primary/70 py-16">
            <Loader2 className="animate-spin" size={20} />
            <span className="text-sm font-display">جارٍ تحميل النصوص…</span>
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-16">
            <div className="font-poetry text-5xl text-primary/30 mb-3">۞</div>
            <div className="text-stone-900/50 text-sm">لا توجد نصوص في هذا التصنيف بعد.</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mt-5">
            {list.map((t, i) => {
              const st = TRACK_STYLE[t.track] || TRACK_STYLE.prose
              return (
                <button
                  key={t.id}
                  onClick={() => navigate(`/text/${t.slug}`)}
                  className="rise-in text-right bg-white shadow-sm border border-stone-900/8 rounded-2xl p-4 md:p-5 hover:border-primary/40 hover:-translate-y-0.5 transition group"
                  style={{ animationDelay: `${Math.min(i * 50, 400)}ms` }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-[10px] font-display px-2 py-0.5 rounded-full border ${st.cls}`}>{st.label}</span>
                    <span className="text-[10px] text-stone-900/40">{t.era}</span>
                    {t.grade ? <span className="text-[10px] text-secondary/70 mr-auto">صف {t.grade}</span> : null}
                  </div>
                  <div className="font-display text-stone-900 text-base md:text-lg leading-snug group-hover:text-primary transition">
                    {t.title}
                  </div>
                  <div className="text-stone-900/45 text-xs mt-1">{t.author}</div>
                  <div className="font-poetry text-stone-900/60 text-sm mt-3 leading-relaxed line-clamp-2">
                    {(t.body || [])[0]}
                  </div>
                  <div className="flex items-center gap-1 text-primary/70 text-xs font-display mt-3 group-hover:gap-2 transition-all">
                    اقرئي وحلّلي <ChevronLeft size={14} />
                  </div>
                </button>
              )
            })}
          </div>
        )}

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
