import { useEffect, useRef, useState } from 'react'
import { X, Loader2, Network, RefreshCw, Link2, Printer } from 'lucide-react'
import { ai } from '../lib/ai'
import { db } from '../lib/db'
import { print } from '../lib/print'

const BRANCH_STYLE = {
  ideas: { label: 'الأفكار الرئيسة', icon: '💡', cls: 'border-amber-500/50 bg-amber-50', chip: 'bg-amber-100 border-amber-300 text-amber-900', line: 'bg-amber-400' },
  keywords: { label: 'الكلمات المفتاحية', icon: '🔑', cls: 'border-sky-500/50 bg-sky-50', chip: 'bg-sky-100 border-sky-300 text-sky-900', line: 'bg-sky-400' },
  rhetoric: { label: 'الصور البلاغية', icon: '🎨', cls: 'border-rose-500/50 bg-rose-50', chip: 'bg-rose-100 border-rose-300 text-rose-900', line: 'bg-rose-400' },
  grammar: { label: 'القواعد النحوية', icon: '✍️', cls: 'border-emerald-600/50 bg-emerald-50', chip: 'bg-emerald-100 border-emerald-300 text-emerald-900', line: 'bg-emerald-500' },
}
const ORDER = ['ideas', 'keywords', 'rhetoric', 'grammar']

/**
 * خريطة المفاهيم الأدبية: شجرة ذهنية تفاعلية تربط الأفكار والكلمات والصور والقواعد.
 * cacheId: لحفظ الخريطة ضمن حساب الطالبة (نصوص المكتبة) حتى لا تُولَّد مجددًا.
 */
export default function MindMap({ title, text, kind, grade, cacheId, initial, onReady, onClose }) {
  const [map, setMap] = useState(initial || null)
  const [loading, setLoading] = useState(!initial)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(null) // "branch:index"
  const sheetRef = useRef(null)

  useEffect(() => {
    if (initial) return
    let alive = true
    ;(async () => {
      if (cacheId) {
        try {
          const row = await db.get('mindmaps', cacheId)
          if (row?.map && alive) { setMap(row.map); setLoading(false); return }
        } catch {}
      }
      if (alive) setLoading(false)
    })()
    return () => { alive = false }
  }, [cacheId, initial])

  async function generate() {
    if (busy) return
    setBusy(true)
    setErr('')
    try {
      const { json } = await ai.run(
        [
          'أنت معلمة لغة عربية تصمم خرائط ذهنية للمراجعة السريعة قبل الاختبارات للمرحلة الثانوية.',
          `صف الطالبة: ${grade || 'الثانوي'}. نوع النص: ${kind === 'poetry' ? 'شعري' : 'نثري'}.`,
          `عنوان النص: ${title || 'نص'}`,
          'النص:',
          text,
          'حوّلي النص إلى شجرة ذهنية بأربعة فروع: ideas (الأفكار الرئيسة 3-5)، keywords (الكلمات المفتاحية 4-6 مع معناها)، rhetoric (الصور البلاغية 3-5: نوعها وموضعها)، grammar (القواعد النحوية المكتشفة 3-5 مع المثال).',
          'كل عنصر: label قصير جدًا (2-5 كلمات) و note شرح موجز (جملة أو جملتان).',
          'ثم أضيفي links: 2-4 روابط تبيّن كيف يخدم عنصر من فرع عنصرًا من فرع آخر (مثل: صورة بلاغية تخدم فكرة).',
          'أعيدي JSON فقط بالشكل:',
          '{"center":"الفكرة المحورية للنص في 3-6 كلمات","branches":{"ideas":[{"label":"","note":""}],"keywords":[{"label":"","note":""}],"rhetoric":[{"label":"","note":""}],"grammar":[{"label":"","note":""}]},"links":[{"from":"عنصر","to":"عنصر","why":"سبب الربط"}]}',
        ].join('\n'),
        { json: true },
      )
      if (!json?.branches) throw new Error('bad')
      setMap(json)
      onReady?.(json)
      if (cacheId) { try { await db.upsert('mindmaps', { map: json, title, savedAt: new Date().toISOString() }, cacheId) } catch {} }
    } catch {
      setErr('تعذّر رسم الخريطة الآن — حاولي مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-30 bg-[#fffdf7] overflow-y-auto" dir="rtl">
      <div className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-stone-900/8 pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-3 flex items-center gap-3">
          <Network className="text-primary shrink-0" size={20} />
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base truncate">خريطة المفاهيم</div>
            <div className="text-stone-900/45 text-[11px] truncate">{title}</div>
          </div>
          {map && (
            <>
              <button onClick={() => print.printElement(sheetRef, { title: `خريطة مفاهيم — ${title}` })} aria-label="طباعة" className="w-11 h-11 rounded-full border border-stone-900/10 flex items-center justify-center text-stone-900/60 hover:text-primary hover:border-primary/40 transition">
                <Printer size={17} />
              </button>
              <button onClick={generate} disabled={busy} aria-label="إعادة الرسم" className="w-11 h-11 rounded-full border border-stone-900/10 flex items-center justify-center text-stone-900/60 hover:text-primary hover:border-primary/40 transition disabled:opacity-40">
                <RefreshCw size={17} className={busy ? 'animate-spin' : ''} />
              </button>
            </>
          )}
          <button onClick={onClose} aria-label="إغلاق" className="w-11 h-11 rounded-full bg-stone-900/5 flex items-center justify-center hover:bg-stone-900/10 transition">
            <X size={19} />
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-24 text-primary/70"><Loader2 className="animate-spin" size={20} /> جارٍ التحميل…</div>
        ) : !map ? (
          <div className="text-center py-16 max-w-md mx-auto">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-primary/10 border border-primary/30 flex items-center justify-center text-4xl mb-4">🌳</div>
            <h2 className="font-display text-xl text-stone-900">حوّلي النص إلى شجرة ذهنية</h2>
            <p className="text-stone-900/55 text-sm mt-2 leading-relaxed">تربط الشجرة الأفكار الرئيسة بالكلمات المفتاحية والصور البلاغية والقواعد النحوية — لمراجعة النص بلمحة واحدة قبل الاختبار.</p>
            {err && <div className="text-red-700 text-xs mt-3">{err}</div>}
            <button onClick={generate} disabled={busy} className="mt-5 w-full bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-50 min-h-[52px]">
              {busy ? <><Loader2 className="animate-spin" size={18} /> جارٍ رسم الخريطة…</> : <><Network size={18} /> ارسمي الخريطة الذهنية</>}
            </button>
          </div>
        ) : (
          <div ref={sheetRef} dir="rtl">
            {err && <div className="text-red-700 text-xs mb-3 text-center">{err}</div>}
            {/* الجذع */}
            <div className="flex flex-col items-center">
              <div className="branch-grow rounded-[2rem] bg-gradient-to-br from-primary to-[#8a6414] text-white px-6 py-4 text-center shadow-lg max-w-md">
                <div className="text-[10px] font-display text-white/70">الفكرة المحورية</div>
                <div className="font-display text-lg md:text-2xl leading-snug">{map.center || title}</div>
              </div>
              <div className="w-0.5 h-6 bg-stone-900/15" />
              <div className="hidden lg:block h-0.5 bg-stone-900/15 w-3/4" />
            </div>

            {/* الفروع */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
              {ORDER.map((key, bi) => {
                const st = BRANCH_STYLE[key]
                const items = map.branches?.[key] || []
                return (
                  <div key={key} className="flex flex-col items-center">
                    <div className={`hidden lg:block w-0.5 h-5 ${st.line}`} />
                    <div className={`branch-grow w-full rounded-3xl border-2 ${st.cls} p-4`} style={{ animationDelay: `${150 + bi * 120}ms` }}>
                      <div className="font-display text-stone-900 text-sm mb-3 flex items-center gap-2">
                        <span className="text-lg">{st.icon}</span> {st.label}
                        <span className="mr-auto text-[10px] text-stone-900/40">{items.length}</span>
                      </div>
                      <div className="relative pr-4">
                        <div className={`absolute right-1 top-1 bottom-1 w-0.5 rounded ${st.line} opacity-50`} />
                        <div className="space-y-2">
                          {items.map((it, i) => {
                            const id = `${key}:${i}`
                            const isOpen = open === id
                            return (
                              <div key={i} className="relative">
                                <div className={`absolute -right-3 top-4 w-3 h-0.5 ${st.line} opacity-50`} />
                                <button
                                  onClick={() => setOpen(isOpen ? null : id)}
                                  className={`w-full text-right rounded-2xl border px-3 py-2 text-sm transition min-h-[44px] ${st.chip} ${isOpen ? 'shadow-md' : 'hover:shadow-sm'}`}
                                >
                                  <div className="font-poetry text-[15px] leading-snug">{it.label}</div>
                                  {isOpen && it.note && <div className="text-xs leading-relaxed mt-1.5 opacity-80">{it.note}</div>}
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* الروابط */}
            {map.links?.length > 0 && (
              <div className="mt-6 branch-grow bg-white border border-stone-900/10 rounded-3xl p-5" style={{ animationDelay: '700ms' }}>
                <div className="font-display text-stone-900 text-sm mb-3 flex items-center gap-2"><Link2 size={16} className="text-primary" /> كيف تترابط عناصر النص؟</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {map.links.map((l, i) => (
                    <div key={i} className="rounded-2xl bg-stone-900/[0.03] border border-stone-900/8 p-3">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-poetry">
                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary">{l.from}</span>
                        <span className="text-stone-900/40">⟵ يخدم ⟶</span>
                        <span className="px-2 py-0.5 rounded-full bg-secondary/10 text-secondary">{l.to}</span>
                      </div>
                      {l.why && <div className="text-stone-900/60 text-xs mt-2 leading-relaxed">{l.why}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <p className="text-center text-stone-900/40 text-[11px] mt-5">اضغطي أي غصن لتظهر ملاحظته.</p>
          </div>
        )}
      </div>
    </div>
  )
}
