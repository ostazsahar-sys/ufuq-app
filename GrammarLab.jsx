import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Loader2, Sparkles, Wand2, Target, RotateCcw, Info } from 'lucide-react'
import { ai } from '../lib/ai'
import { gradeLabel } from '../levels'
import { logActivity } from '../activity'
import FooterCredit from '../components/FooterCredit'

const SAMPLES = [
  'وإذا المنيةُ أنشبتْ أظفارَها ... ألفيتَ كلَّ تميمةٍ لا تنفعُ',
  'العلمُ نورٌ يضيءُ دروبَ الحياةِ',
  'إنما الأممُ الأخلاقُ ما بقيتْ ... فإنْ همُ ذهبتْ أخلاقُهم ذهبوا',
  'فلانٌ كثيرُ الرمادِ، طويلُ النجادِ',
  'ليتَ الشبابَ يعودُ يومًا ... فأخبرَه بما فعلَ المشيبُ',
]

// ألوان الوظائف النحوية
const GROUPS = {
  'فعل': { cls: 'bg-secondary/12 border-secondary/40 text-secondary', dot: 'bg-secondary', label: 'أفعال' },
  'عمدة': { cls: 'bg-primary/12 border-primary/45 text-primary', dot: 'bg-primary', label: 'عُمَد (مسند ومسند إليه)' },
  'فضلة': { cls: 'bg-sky-500/10 border-sky-500/40 text-sky-700', dot: 'bg-sky-500', label: 'فضلات ومكملات' },
  'أداة': { cls: 'bg-stone-900/[0.05] border-stone-900/20 text-stone-700', dot: 'bg-stone-500', label: 'حروف وأدوات' },
}
const groupOf = (g) => GROUPS[g] || GROUPS['فضلة']

const RHET_TINT = {
  'تشبيه': 'from-amber-500/15', 'استعارة مكنية': 'from-emerald-500/15', 'استعارة تصريحية': 'from-teal-500/15',
  'كناية': 'from-rose-500/12', 'مجاز مرسل': 'from-violet-500/12',
}

export default function GrammarLab({ profile }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [input, setInput] = useState(location.state?.text || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)
  const [sel, setSel] = useState(null)
  const [tab, setTab] = useState('grammar')

  async function analyze() {
    const t = input.trim()
    if (!t || busy) return
    setBusy(true); setErr(''); setRes(null); setSel(null)
    try {
      const { json } = await ai.run(
        [
          'أنت خبير في النحو العربي والبلاغة تدرّس طالبات المرحلة الثانوية، ودقيق جدًا في الإعراب.',
          `صف الطالبة: ${gradeLabel(profile?.grade)}.`,
          'حلّل النص التالي تحليلًا نحويًا وبلاغيًا (إن كان طويلًا فحلّل أول بيتين أو جملتين فقط، وبحد أقصى 30 كلمة في tokens):',
          `«${t}»`,
          'المطلوب:',
          '1) tokens: كل كلمة من النص المحلّل بالترتيب مع وظيفتها (role) وإعرابها الكامل (irab) ومجموعتها (group) وهي واحدة من: فعل | عمدة | فضلة | أداة. العمدة = المبتدأ والخبر والفاعل ونائب الفاعل واسم النواسخ وخبرها. لا تفصل الضمائر المتصلة عن كلماتها.',
          '2) styles: الأساليب النحوية في النص (شرط، نداء، استفهام، تعجب، نفي، توكيد، قصر، تمنٍّ، أمر، نهي، مدح وذم…) مع تفكيكها إلى أجزاء.',
          '3) rhetoric: الصور البيانية والمحسنات (تشبيه بأنواعه، استعارة مكنية، استعارة تصريحية، كناية، مجاز مرسل، طباق، جناس، مقابلة) مع أركانها؛ ركن محذوف يكون present=false. اذكر الأثر الفني.',
          '4) drills: 4 تدريبات فورية اختيار من متعدد على هذا النص نفسه (2 إعراب و2 بلاغة) مع شرح الإجابة وقاعدة مختصرة.',
          'أعد JSON فقط بهذا الشكل:',
          '{"analyzed":"النص المحلّل","tokens":[{"w":"","role":"","group":"عمدة","irab":""}],"styles":[{"name":"أسلوب الشرط","parts":[{"label":"أداة الشرط","text":""}],"explain":""}],"rhetoric":[{"type":"استعارة مكنية","excerpt":"","pillars":[{"label":"المشبه","text":"","present":true},{"label":"المشبه به","text":"","present":false}],"explain":"","effect":""}],"drills":[{"type":"mcq","skill":"إعراب","question":"","choices":["","","",""],"answer":0,"explanation":"","rule":""}]}',
        ].join('\n'),
        { json: true },
      )
      if (!json || !Array.isArray(json.tokens)) throw new Error('bad')
      setRes({
        analyzed: json.analyzed || t,
        tokens: json.tokens.filter((x) => x?.w),
        styles: Array.isArray(json.styles) ? json.styles : [],
        rhetoric: Array.isArray(json.rhetoric) ? json.rhetoric : [],
        drills: Array.isArray(json.drills) ? json.drills.filter((d) => d?.question && Array.isArray(d.choices)) : [],
      })
      setTab('grammar')
      logActivity('lab', profile)
    } catch (e) {
      setErr(e?.say || 'تعذّر تفكيك النص الآن — حاولي مرة أخرى بعد قليل.')
    } finally {
      setBusy(false)
    }
  }

  function startDrills() {
    if (!res?.drills?.length) return
    navigate('/quiz', { state: { questions: res.drills, title: 'تدريب مختبر النحو والبلاغة', track: 'lab', levelId: 'lab' } })
  }

  const token = sel != null ? res?.tokens?.[sel] : null

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in flex items-start gap-3">
          <div className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/15 border border-primary/30 flex items-center justify-center text-2xl md:text-3xl">📐</div>
          <div>
            <h1 className="font-display text-2xl md:text-3xl text-stone-900">مختبر النحو والبلاغة</h1>
            <p className="text-stone-900/50 text-sm mt-1 leading-relaxed">ورشة تفكّك الأساليب النحوية وتستخرج التشبيهات والاستعارات والكنايات بنقرة واحدة، ثم تدرّبك فورًا.</p>
          </div>
        </header>

        {/* منضدة الإدخال */}
        <section className="rise-in mt-6 bg-white border border-stone-900/10 rounded-2xl p-4 md:p-5 shadow-sm" style={{ animationDelay: '80ms' }}>
          <label className="text-primary text-xs font-display">اكتبي جملة أو بيتًا (افصلي الشطرين بـ ...)</label>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, 400))}
            rows={3}
            placeholder="مثال: وإذا المنيةُ أنشبتْ أظفارَها ... ألفيتَ كلَّ تميمةٍ لا تنفعُ"
            className="mt-2 w-full bg-[#fbf7ec] border border-stone-900/10 rounded-xl px-4 py-3 font-poetry text-lg text-stone-900 leading-loose placeholder:text-stone-900/25 focus:border-primary/50 focus:outline-none resize-none"
          />
          <div className="flex flex-wrap gap-2 mt-3">
            {SAMPLES.map((s) => (
              <button key={s} onClick={() => setInput(s)} className="text-xs font-poetry bg-stone-900/[0.04] border border-stone-900/10 rounded-full px-3 py-1.5 text-stone-900/65 hover:border-primary/40 hover:text-primary transition max-w-full truncate">
                {s.split('...')[0].trim()}
              </button>
            ))}
          </div>
          {err && <div className="text-xs text-red-700 mt-3">{err}</div>}
          <button
            onClick={analyze}
            disabled={!input.trim() || busy}
            className="mt-4 w-full md:w-auto md:px-10 bg-primary text-white font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40 min-h-[52px]"
          >
            {busy ? <><Loader2 className="animate-spin" size={18} /> فاهم يفكّك النص…</> : <><Wand2 size={18} /> فكّكي بنقرة واحدة</>}
          </button>
        </section>

        {res && (
          <div className="mt-6">
            {/* تبويبات */}
            <div className="flex gap-2 bg-stone-900/[0.04] p-1 rounded-2xl w-full md:w-fit">
              {[
                { k: 'grammar', l: 'التفكيك النحوي' },
                { k: 'rhetoric', l: `الصور البلاغية (${res.rhetoric.length})` },
                { k: 'styles', l: `الأساليب (${res.styles.length})` },
              ].map((t) => (
                <button key={t.k} onClick={() => setTab(t.k)} className={`flex-1 md:flex-none px-3 md:px-5 py-2.5 rounded-xl font-display text-xs md:text-sm transition min-h-[44px] ${tab === t.k ? 'bg-white text-primary shadow-sm' : 'text-stone-900/50 hover:text-stone-900'}`}>
                  {t.l}
                </button>
              ))}
            </div>

            {tab === 'grammar' && (
              <section className="rise-in mt-4 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
                <div className="bg-white border border-stone-900/10 rounded-2xl p-4 md:p-6">
                  <div className="text-stone-900/45 text-xs font-display mb-3 flex items-center gap-1"><Info size={13} /> اضغطي على أي كلمة لرؤية إعرابها</div>
                  <div className="flex flex-wrap gap-2 md:gap-2.5">
                    {res.tokens.map((tk, i) => {
                      const g = groupOf(tk.group)
                      return (
                        <button
                          key={i}
                          onClick={() => setSel(i)}
                          className={`rise-in flex flex-col items-center rounded-xl border px-3 py-2 transition hover:-translate-y-0.5 ${g.cls} ${sel === i ? 'ring-2 ring-offset-2 ring-primary/60' : ''}`}
                          style={{ animationDelay: `${i * 40}ms` }}
                        >
                          <span className="font-poetry text-xl md:text-2xl leading-tight">{tk.w}</span>
                          <span className="text-[10px] font-display opacity-80 mt-0.5">{tk.role}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="flex flex-wrap gap-3 mt-5 pt-4 border-t border-stone-900/8">
                    {Object.entries(GROUPS).map(([k, g]) => (
                      <span key={k} className="flex items-center gap-1.5 text-[11px] text-stone-900/55"><span className={`w-2.5 h-2.5 rounded-full ${g.dot}`} />{g.label}</span>
                    ))}
                  </div>
                </div>
                <div className="bg-gradient-to-br from-primary/10 to-white border border-primary/25 rounded-2xl p-5 lg:sticky lg:top-4 h-fit">
                  {token ? (
                    <>
                      <div className="font-poetry text-3xl text-stone-900">{token.w}</div>
                      <div className={`inline-block mt-2 text-xs font-display rounded-full border px-3 py-1 ${groupOf(token.group).cls}`}>{token.role}</div>
                      <div className="text-primary text-xs font-display mt-4 mb-1">الإعراب</div>
                      <p className="text-stone-900/80 text-sm leading-loose">{token.irab}</p>
                    </>
                  ) : (
                    <p className="text-stone-900/45 text-sm leading-relaxed">اختاري كلمة من النص لتظهر هنا بطاقة إعرابها التفصيلي.</p>
                  )}
                </div>
              </section>
            )}

            {tab === 'rhetoric' && (
              <section className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {res.rhetoric.length === 0 && <p className="text-stone-900/50 text-sm">لم يجد فاهم صورًا بلاغية في هذا النص — جرّبي بيتًا شعريًا.</p>}
                {res.rhetoric.map((r, i) => (
                  <div key={i} className={`rise-in bg-gradient-to-br ${RHET_TINT[r.type] || 'from-primary/10'} to-white border border-stone-900/10 rounded-2xl p-5`} style={{ animationDelay: `${i * 90}ms` }}>
                    <div className="font-display text-primary text-sm">{r.type}</div>
                    <div className="font-poetry text-xl text-stone-900 mt-2 leading-loose">«{r.excerpt}»</div>
                    {Array.isArray(r.pillars) && r.pillars.length > 0 && (
                      <div className="flex flex-wrap items-stretch gap-2 mt-4">
                        {r.pillars.map((p, j) => (
                          <div key={j} className={`flex-1 min-w-[110px] rounded-xl px-3 py-2 text-center border ${p.present === false ? 'border-dashed border-stone-900/25 bg-stone-900/[0.02]' : 'border-primary/30 bg-white'}`}>
                            <div className="text-[10px] font-display text-stone-900/45">{p.label}</div>
                            <div className={`font-poetry text-base mt-0.5 ${p.present === false ? 'text-stone-900/35 line-through decoration-stone-900/20' : 'text-stone-900'}`}>{p.text || '—'}</div>
                            {p.present === false && <div className="text-[10px] text-rose-600 font-display mt-0.5">محذوف</div>}
                          </div>
                        ))}
                      </div>
                    )}
                    {r.explain && <p className="text-stone-900/70 text-sm leading-loose mt-4">{r.explain}</p>}
                    {r.effect && <p className="text-secondary text-sm leading-loose mt-2"><span className="font-display">الأثر الفني: </span>{r.effect}</p>}
                  </div>
                ))}
              </section>
            )}

            {tab === 'styles' && (
              <section className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {res.styles.length === 0 && <p className="text-stone-900/50 text-sm">لا توجد أساليب نحوية خاصة في هذا النص.</p>}
                {res.styles.map((s, i) => (
                  <div key={i} className="rise-in bg-white border border-stone-900/10 rounded-2xl p-5" style={{ animationDelay: `${i * 90}ms` }}>
                    <div className="font-display text-secondary text-base">{s.name}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-3">
                      {(s.parts || []).map((p, j) => (
                        <div key={j} className="flex items-center gap-1.5">
                          {j > 0 && <span className="text-stone-900/25">+</span>}
                          <div className="rounded-xl bg-secondary/8 border border-secondary/30 px-3 py-2 text-center">
                            <div className="text-[10px] font-display text-secondary/80">{p.label}</div>
                            <div className="font-poetry text-base text-stone-900">{p.text}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {s.explain && <p className="text-stone-900/70 text-sm leading-loose mt-3">{s.explain}</p>}
                  </div>
                ))}
              </section>
            )}

            {/* تدريبات فورية */}
            <section className="rise-in mt-6 bg-gradient-to-l from-secondary/15 to-white border border-secondary/30 rounded-2xl p-5 flex flex-col md:flex-row md:items-center gap-4">
              <div className="flex-1">
                <div className="font-display text-stone-900 text-base flex items-center gap-2"><Target size={18} className="text-secondary" /> تدريبات فورية على هذا النص</div>
                <p className="text-stone-900/55 text-sm mt-1">{res.drills.length} أسئلة في الإعراب والبلاغة — تُحتسب في تقرير أدائك وأوسمتك.</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => { setRes(null); setInput('') }} className="border border-stone-900/15 text-stone-900/60 rounded-xl px-4 font-display text-sm flex items-center gap-1.5 hover:border-primary/40 min-h-[48px]"><RotateCcw size={15} /> نص جديد</button>
                <button onClick={startDrills} disabled={!res.drills.length} className="bg-secondary text-white font-display font-bold rounded-xl px-6 flex items-center gap-2 hover:brightness-110 disabled:opacity-40 min-h-[48px]"><Sparkles size={16} /> ابدئي التدريب</button>
              </div>
            </section>
          </div>
        )}

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
