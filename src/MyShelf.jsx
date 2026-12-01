import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { Heart, ScanLine, Feather, Plus, Trash2, Pencil, X, BookOpen, Sparkles, PenLine, ChevronLeft, Loader2, Bookmark } from 'lucide-react'
import { db } from '../lib/db'
import { useLive } from '../lib/useLive'
import { useFavoriteVerses } from '../hooks/useFavoriteVerses'
import CritiqueEditor from '../components/CritiqueEditor'
import TapText from '../components/TapText'
import WordSheet from '../components/WordSheet'
import FooterCredit from '../components/FooterCredit'

const SECTIONS = [
  { id: 'verse', label: 'أبياتي المفضلة', icon: Heart },
  { id: 'analysis', label: 'تحليلاتي', icon: ScanLine },
  { id: 'critique', label: 'نقدي الأدبي', icon: Feather },
]

const fmt = (iso) => { try { return format(new Date(iso), 'yyyy/MM/dd') } catch { return '' } }

// زر حذف بخطوتين لتجنّب الحذف بالخطأ
function DeleteButton({ onConfirm }) {
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!ask) {
    return (
      <button onClick={() => setAsk(true)} aria-label="حذف" className="w-10 h-10 rounded-full flex items-center justify-center text-stone-900/35 hover:text-red-700 hover:bg-red-500/10 transition">
        <Trash2 size={16} />
      </button>
    )
  }
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={async () => { setBusy(true); try { await onConfirm() } catch { setBusy(false) } }}
        className="text-xs font-display px-3 py-2 rounded-full bg-red-600 text-white min-h-[36px] flex items-center gap-1"
      >
        {busy ? <Loader2 size={12} className="animate-spin" /> : null} تأكيد الحذف
      </button>
      <button onClick={() => setAsk(false)} className="text-xs font-display px-3 py-2 rounded-full text-stone-900/50 min-h-[36px]">إلغاء</button>
    </div>
  )
}

function Empty({ icon: Icon, title, hint, action }) {
  return (
    <div className="rise-in text-center py-14 px-6 border-2 border-dashed border-primary/20 rounded-3xl bg-primary/[0.03]">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary mb-3">
        <Icon size={24} />
      </div>
      <div className="font-display text-stone-900">{title}</div>
      <div className="text-stone-900/45 text-sm mt-1.5 leading-relaxed max-w-sm mx-auto">{hint}</div>
      {action}
    </div>
  )
}

function AnalysisViewer({ item, onClose }) {
  const navigate = useNavigate()
  const [word, setWord] = useState(null)
  const lines = (item.extracted || '').split('\n').filter(Boolean)
  return (
    <div className="fixed inset-0 z-30 bg-stone-900/40 flex items-end md:items-center justify-center md:p-6" onClick={onClose} dir="rtl">
      <div
        className="w-full md:max-w-3xl bg-white rounded-t-3xl md:rounded-3xl border border-primary/20 shadow-2xl overflow-y-auto max-h-[92%] pb-[env(safe-area-inset-bottom,0px)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white/95 backdrop-blur flex items-center justify-between px-5 py-4 border-b border-stone-900/8 z-10">
          <div className="min-w-0">
            <div className="font-display text-stone-900 truncate">{item.title}</div>
            <div className="text-[11px] text-stone-900/40">تحليل محفوظ · {fmt(item.savedAt)}</div>
          </div>
          <button onClick={onClose} aria-label="إغلاق" className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-stone-900/50 hover:bg-stone-900/5">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <section className="bg-[#fffcf4] border border-primary/15 rounded-3xl p-5 paper-texture">
            <div className="flex items-center gap-2 text-primary text-xs font-display mb-3"><BookOpen size={14} /> النص — اضغطي على أي كلمة للبحث</div>
            <div className="space-y-3">
              {lines.map((line, i) => item.kind === 'poetry' ? (
                <div key={i} className="text-center font-poetry text-lg text-stone-900 leading-loose">
                  {line.split('...').map((half, j) => (
                    <span key={j}>
                      {j > 0 && <span className="mx-3 text-primary/40 text-sm">۩</span>}
                      <TapText text={half.trim()} onWord={(w) => setWord({ word: w, context: line })} />
                    </span>
                  ))}
                </div>
              ) : (
                <p key={i} className="font-poetry text-base text-stone-900 leading-loose text-justify">
                  <TapText text={line} onWord={(w) => setWord({ word: w, context: line.slice(0, 120) })} />
                </p>
              ))}
            </div>
          </section>

          {item.explanation && (
            <section className="bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-secondary text-xs font-display mb-2"><Sparkles size={14} /> الشرح والمضمون</div>
              <p className="text-stone-900/75 text-sm leading-relaxed font-poetry whitespace-pre-line">{item.explanation}</p>
            </section>
          )}

          {item.lexicon?.length > 0 && (
            <section className="bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-primary text-xs font-display mb-3"><BookOpen size={14} /> المعجم والدلالة</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {item.lexicon.map((g, i) => (
                  <div key={i} className="bg-primary/[0.06] border border-primary/15 rounded-xl px-3 py-2.5">
                    <span className="font-poetry text-primary">{g.word}</span>
                    <span className="text-stone-900/60 text-xs mr-2">— {g.meaning}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {item.rhetoric?.length > 0 && (
            <section className="bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-primary text-xs font-display mb-3"><Sparkles size={14} /> البلاغة والنقد</div>
              <ul className="space-y-2.5">
                {item.rhetoric.map((r, i) => (
                  <li key={i} className="bg-primary/[0.05] border border-primary/10 rounded-xl p-3">
                    <div className="text-primary text-xs font-display mb-1">{r.device}</div>
                    <div className="font-poetry text-stone-900/80 text-sm leading-relaxed">{r.example}</div>
                    {r.effect && <div className="text-stone-900/50 text-xs mt-1.5">الأثر الجمالي: {r.effect}</div>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {item.grammar?.length > 0 && (
            <section className="bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-secondary text-xs font-display mb-3"><PenLine size={14} /> التطبيق النحوي</div>
              <ul className="space-y-2.5">
                {item.grammar.map((g, i) => (
                  <li key={i} className="bg-secondary/[0.06] border border-secondary/15 rounded-xl p-3">
                    <div className="font-poetry text-secondary">{g.word}</div>
                    <div className="text-stone-900/75 text-sm mt-1 font-poetry">{g.ierab}</div>
                    {g.phenomenon && <div className="text-stone-900/45 text-xs mt-1">الظاهرة النحوية: {g.phenomenon}</div>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {item.questions?.length > 0 && (
            <button
              onClick={() => navigate('/quiz', { state: { questions: item.questions, title: item.title } })}
              className="w-full bg-primary text-[#1a1408] font-display font-bold rounded-2xl py-4 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition min-h-[56px]"
            >
              أعيدي اختبار الاستيعاب ({item.questions.length} أسئلة) <ChevronLeft size={18} />
            </button>
          )}
        </div>
      </div>
      {word && <WordSheet word={word.word} context={word.context} onClose={() => setWord(null)} />}
    </div>
  )
}

export default function MyShelf({ profile }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState('verse')
  const [editor, setEditor] = useState(null) // { existing? }
  const [viewing, setViewing] = useState(null)
  const { verses, loading: vLoading, toggle } = useFavoriteVerses()
  const { data: all, loading } = useLive('my_shelf', { order: '-createdAt', limit: 300 })

  const analyses = useMemo(() => all.filter((r) => r.type === 'analysis'), [all])
  const critiques = useMemo(() => all.filter((r) => r.type === 'critique'), [all])
  const sortedVerses = useMemo(() => [...verses].sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || '')), [verses])
  const counts = { verse: verses.length, analysis: analyses.length, critique: critiques.length }
  const firstName = (profile?.name || '').split(/\s+/)[0]
  const busy = loading || vLoading

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        {/* رأس الصفحة */}
        <header className="rise-in relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-bl from-primary/15 via-[#fffcf4] to-secondary/10 p-6 md:p-8">
          <div className="absolute -left-4 -top-6 font-poetry text-[9rem] leading-none text-primary/10 select-none pointer-events-none">❦</div>
          <div className="relative">
            <div className="flex items-center gap-2 text-primary text-xs font-display mb-1.5"><Bookmark size={14} /> مكتبتي الأدبية</div>
            <h1 className="font-display text-2xl md:text-3xl text-stone-900">ركنُ {firstName} الأدبي</h1>
            <p className="text-stone-900/50 text-sm mt-2 leading-relaxed max-w-xl">
              هنا تحتفظين بأبياتك المفضلة، والنصوص التي حلّلتِها بالماسح، وقراءاتك النقدية التي كتبتِها بقلمك.
            </p>
            <div className="grid grid-cols-3 gap-2 md:gap-3 mt-5 max-w-md">
              {SECTIONS.map((s) => (
                <div key={s.id} className="bg-white/70 border border-stone-900/8 rounded-2xl px-3 py-2.5 text-center">
                  <div className="font-display text-xl md:text-2xl text-primary">{counts[s.id]}</div>
                  <div className="text-[10px] md:text-[11px] text-stone-900/50">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </header>

        {/* تبويبات */}
        <div className="rise-in mt-5 flex gap-2 overflow-x-auto pb-1" style={{ animationDelay: '80ms' }}>
          {SECTIONS.map((s) => {
            const active = tab === s.id
            return (
              <button
                key={s.id}
                onClick={() => setTab(s.id)}
                className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-full border font-display text-sm transition min-h-[44px] ${
                  active ? 'bg-primary text-[#1a1408] border-primary' : 'border-stone-900/12 text-stone-900/60 hover:border-primary/40'
                }`}
              >
                <s.icon size={15} /> {s.label}
                <span className={`text-[11px] px-1.5 rounded-full ${active ? 'bg-black/10' : 'bg-stone-900/5'}`}>{counts[s.id]}</span>
              </button>
            )
          })}
        </div>

        <div className="mt-5">
          {busy && all.length === 0 && verses.length === 0 ? (
            <div className="flex items-center justify-center gap-2 text-primary/70 py-16">
              <Loader2 className="animate-spin" size={18} /> <span className="text-sm font-display">جارٍ فتح مكتبتك…</span>
            </div>
          ) : tab === 'verse' ? (
            sortedVerses.length === 0 ? (
              <Empty
                icon={Heart}
                title="لم تحفظي أبياتًا بعد"
                hint="افتحي أي قصيدة من المكتبة واضغطي على القلب بجانب البيت الذي أعجبك ليُحفظ هنا."
                action={<button onClick={() => navigate('/library/poetry')} className="mt-4 text-primary text-sm font-display min-h-[44px]">تصفّحي القصائد ←</button>}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sortedVerses.map((v, i) => {
                  const [a, b] = (v.line || '').split('...')
                  return (
                    <article key={v.id} className="rise-in group bg-[#fffcf4] border border-primary/15 rounded-3xl p-5 paper-texture hover:border-primary/40 transition" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                      <div className="font-poetry text-lg md:text-xl text-stone-900 leading-loose text-center">
                        <div>{(a || v.line).trim()}</div>
                        {b && <div className="text-stone-900/85">{b.trim()}</div>}
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-primary/10">
                        <button
                          onClick={() => v.slug && navigate(`/text/${v.slug}`)}
                          disabled={!v.slug}
                          className="text-right min-w-0 disabled:cursor-default"
                        >
                          <div className="text-primary text-xs font-display truncate">{v.author || 'نص ممسوح'}</div>
                          <div className="text-stone-900/40 text-[11px] truncate">{v.textTitle}{v.era ? ` · ${v.era}` : ''}</div>
                        </button>
                        <button
                          onClick={() => toggle(v.line)}
                          aria-label="إزالة من المفضلة"
                          className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-rose-600 hover:bg-rose-500/10 transition"
                        >
                          <Heart size={18} fill="currentColor" />
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )
          ) : tab === 'analysis' ? (
            analyses.length === 0 ? (
              <Empty
                icon={ScanLine}
                title="لا توجد تحليلات محفوظة"
                hint="صوّري صفحة بالماسح الضوئي، ثم اضغطي «احفظي التحليل في مكتبتي» للرجوع إليه متى شئت."
                action={<button onClick={() => navigate('/scan')} className="mt-4 text-primary text-sm font-display min-h-[44px]">افتحي الماسح ←</button>}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {analyses.map((a, i) => (
                  <article key={a.id} className="rise-in bg-white border border-stone-900/10 rounded-3xl p-4 hover:border-primary/40 hover:shadow-md transition flex flex-col" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                    <button onClick={() => setViewing(a)} className="text-right flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-[10px] font-display px-2 py-0.5 rounded-full border border-secondary/30 text-secondary">{a.kind === 'poetry' ? 'شعر' : 'نثر'}</span>
                        <span className="text-[11px] text-stone-900/35">{fmt(a.savedAt)}</span>
                      </div>
                      <div className="font-display text-stone-900 leading-snug line-clamp-2">{a.title}</div>
                      <div className="font-poetry text-stone-900/50 text-sm mt-2 leading-relaxed line-clamp-3">{a.explanation}</div>
                    </button>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-stone-900/8">
                      <button onClick={() => setViewing(a)} className="text-primary text-xs font-display min-h-[40px] flex items-center gap-1">فتح التحليل <ChevronLeft size={14} /></button>
                      <DeleteButton onConfirm={() => db.delete('my_shelf', a.id)} />
                    </div>
                  </article>
                ))}
              </div>
            )
          ) : (
            <>
              <button
                onClick={() => setEditor({})}
                className="rise-in w-full md:w-auto md:px-6 mb-4 bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition min-h-[48px]"
              >
                <Plus size={18} /> اكتبي نقدًا جديدًا
              </button>
              {critiques.length === 0 ? (
                <Empty
                  icon={Feather}
                  title="لم تكتبي نقدًا بعد"
                  hint="اكتبي قراءتك النقدية لأي نص من هنا، أو من زر «اكتبي نقدًا» داخل صفحة النص أو نتيجة الماسح."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {critiques.map((c, i) => (
                    <article key={c.id} className="rise-in bg-white border border-stone-900/10 rounded-3xl p-5 hover:border-primary/40 transition" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display text-stone-900 leading-snug">{c.title}</div>
                          <div className="text-[11px] text-stone-900/40 mt-0.5">
                            {c.textTitle ? `عن: ${c.textTitle}` : ''}{c.textAuthor ? ` — ${c.textAuthor}` : ''} · {fmt(c.updatedAt || c.savedAt)}
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center">
                          <button onClick={() => setEditor({ existing: c })} aria-label="تعديل" className="w-10 h-10 rounded-full flex items-center justify-center text-stone-900/40 hover:text-primary hover:bg-primary/10 transition">
                            <Pencil size={16} />
                          </button>
                          <DeleteButton onConfirm={() => db.delete('my_shelf', c.id)} />
                        </div>
                      </div>
                      <p className="font-poetry text-stone-900/75 text-sm md:text-base leading-loose mt-3 whitespace-pre-line line-clamp-[8]">{c.body}</p>
                      {c.slug && (
                        <button onClick={() => navigate(`/text/${c.slug}`)} className="mt-2 text-primary text-xs font-display min-h-[40px]">افتحي النص ←</button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <FooterCredit className="mt-10" />
      </div>

      {editor && <CritiqueEditor existing={editor.existing} source={editor.source} onClose={() => setEditor(null)} />}
      {viewing && <AnalysisViewer item={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}
