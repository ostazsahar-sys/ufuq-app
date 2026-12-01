import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Loader2, X, RotateCcw, ChevronLeft, BookOpen, Sparkles, PenLine, CheckCircle2, AlertCircle, Bookmark, Feather, Heart, Network, Headphones, Mic, Landmark, Play } from 'lucide-react'
import LiteraryScene from '../components/LiteraryScene'
import MindMap from '../components/MindMap'
import Podcast from '../components/Podcast'
import { sceneForEra } from '../scenes'
import { db } from '../lib/db'
import CritiqueEditor from '../components/CritiqueEditor'
import { useFavoriteVerses } from '../hooks/useFavoriteVerses'
import { storage } from '../lib/storage'
import { ai } from '../lib/ai'
import { gradeLabel } from '../levels'
import TapText from '../components/TapText'
import WordSheet from '../components/WordSheet'
import FooterCredit from '../components/FooterCredit'
import ExplainLevels from '../components/ExplainLevels'

export default function Scanner({ profile }) {
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [result, setResult] = useState(null)
  const [word, setWord] = useState(null)
  const [saveState, setSaveState] = useState('idle') // idle | saving | saved | error
  const [critiqueOpen, setCritiqueOpen] = useState(false)
  const [critiqueSaved, setCritiqueSaved] = useState(false)
  const [overlay, setOverlay] = useState(null) // scene | mindmap | podcast
  const fav = useFavoriteVerses()

  const scanTitle = (r) => {
    const first = (r?.extracted || '').split('\n').find((l) => l.trim()) || 'نص ممسوح'
    const t = first.split('...')[0].trim()
    return t.length > 60 ? `${t.slice(0, 60)}…` : t
  }

  async function saveAnalysis() {
    if (!result || saveState === 'saving' || saveState === 'saved') return
    setSaveState('saving')
    try {
      await db.insert('my_shelf', {
        type: 'analysis',
        title: scanTitle(result),
        extracted: result.extracted || '',
        kind: result.kind || 'prose',
        explanation: result.explanation || '',
        lexicon: result.lexicon || [],
        rhetoric: result.rhetoric || [],
        grammar: result.grammar || [],
        questions: result.questions || [],
        sourceUrl: result.sourceUrl || '',
        savedAt: new Date().toISOString(),
      })
      setSaveState('saved')
    } catch {
      setSaveState('error')
    }
  }

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function pick(f) {
    if (!f) return
    if (!f.type.startsWith('image/')) { setErr('اختاري صورة (تصوير الصفحة أو ورقة العمل).'); return }
    setErr('')
    setResult(null)
    setFile(f)
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(f))
  }

  async function analyze() {
    if (!file || busy) return
    setBusy(true)
    setErr('')
    try {
      const { url } = await storage.upload(file, file.name || 'scan.jpg')
      const { json, text } = await ai.run(
        [
          `أنت "الماسح الضوئي الذكي" في تطبيق أُفُق لتحليل النصوص العربية — منهج المرحلة الثانوية (مدرسة الزوراء ح3)، وصف الطالبة: ${gradeLabel(profile?.grade)}.`,
          'اقرأ الصورة المرفقة (صفحة كتاب مدرسي أو ورقة عمل قد تحتوي نصًا شعريًا أو نثريًا مطبوعًا بالعربية).',
          'نفّذي الخطوات: (1) التعرف الضوئي واستخراج النص كاملًا بدقة كما هو. (2) التحليل التفصيلي الفوري.',
          'أعيدي النتيجة JSON فقط بهذا الشكل بالضبط:',
          '{',
          '  "extracted": "النص المستخرج كاملًا كما هو في الصورة (الأبيات يفصل شطريها ثلاث نقاط ...)",',
          '  "kind": "poetry أو prose",',
          '  "era": "العصر الأدبي للنص إن أمكن تحديده: الجاهلي | الإسلامي والأموي | العباسي | الأندلسي والمملوكي | الحديث والمعاصر | غير محدد",',
          '  "poet": "اسم الشاعر أو الكاتب إن عُرف، وإلا فارغ",',
          '  "lexicon": [{"word":"مفردة صعبة","meaning":"معناها بحسب السياق"}],',
          '  "explanation": "شرح مبسط للأبيات أو الفقرات يناسب صف الطالبة",',
          '  "rhetoric": [{"device":"تشبيه/استعارة/كناية/محسن بديعي","example":"موضعها من النص","effect":"أثرها الجمالي"}],',
          '  "grammar": [{"word":"كلمة مفتاحية","ierab":"إعرابها","phenomenon":"الظاهرة النحوية الممتدة في النص"}],',
          '  "questions": [3 إلى 5 أسئلة تحقق الاستيعاب — كل سؤال: {"type":"mcq","skill":"فهم|إعراب|بلاغة","question":"...","choices":["أ","ب","ج","د"],"answer":0,"hint":"تلميح","explanation":"سبب صحة الخيار","rule":"بطاقة القاعدة المرتبطة"}]',
          '}',
          'إن كانت الصورة لا تحتوي نصًا عربيًا واضحًا أعيدي: {"error":"لم أتمكن من قراءة نص عربي واضح في هذه الصورة — جرّبي إضاءة أفضل أو تقريبًا أكبر."}',
        ].join('\n'),
        { images: [url], json: true },
      )
      if (!json) throw new Error('no json')
      if (json.error) { setErr(json.error); setBusy(false); return }
      setResult({ ...json, sourceUrl: url, at: new Date().toISOString() })
      setSaveState('idle')
      setCritiqueSaved(false)
    } catch {
      setErr('تعذّرت معالجة الصورة الآن — تحققي من الاتصال وحاولي مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    if (preview) URL.revokeObjectURL(preview)
    setFile(null)
    setPreview('')
    setResult(null)
    setErr('')
    setSaveState('idle')
    setCritiqueSaved(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in">
          <div className="flex items-center gap-2 text-primary text-xs font-display mb-1.5">
            <Camera size={14} /> الماسح الضوئي الذكي للنصوص
          </div>
          <h1 className="font-display text-2xl md:text-3xl text-stone-900">صوّري الصفحة… واتركي التحليل علينا</h1>
          <p className="text-stone-900/50 text-sm mt-2 leading-relaxed max-w-2xl">
            التقاط أي صفحة من الكتاب المدرسي أو أوراق العمل: التعرف الضوئي على النصوص الرسمية والشعرية، ثم تحليل فوري —
            المعجم والدلالة، الشرح والمضمون، البلاغة والنقد، التطبيق النحوي، واختبار تلقائي من 3 إلى 5 أسئلة.
          </p>
        </header>

        {!result && (
          <>
            {/* منطقة الالتقاط */}
            <div
              className="rise-in mt-6 rounded-3xl border-2 border-dashed border-primary/30 bg-primary/[0.04] p-6 md:p-10 text-center hover:border-primary/60 transition cursor-pointer"
              style={{ animationDelay: '80ms' }}
              onClick={() => inputRef.current?.click()}
            >
              {preview ? (
                <img
                  src={preview}
                  alt="معاينة الصفحة"
                  className="max-h-72 mx-auto rounded-2xl border border-stone-900/10 object-contain bg-black/30"
                />
              ) : (
                <>
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary mb-4">
                    <Camera size={30} />
                  </div>
                  <div className="font-display text-stone-900 text-base md:text-lg">اضغطي لالتقاط صورة الصفحة</div>
                  <div className="text-stone-900/45 text-xs mt-1.5">ستُفتح الكاميرا مباشرة على الهاتف — أو اختاري صورة من الجهاز</div>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => pick(e.target.files?.[0])}
              />
            </div>

            {err && (
              <div className="mt-4 flex items-start gap-2 text-red-700 text-sm bg-red-500/10 border border-red-500/25 rounded-xl p-3">
                <AlertCircle size={16} className="shrink-0 mt-0.5" /> {err}
              </div>
            )}

            <div className="flex gap-3 mt-5">
              {preview && (
                <button
                  onClick={reset}
                  className="flex-1 md:flex-none md:px-6 border border-stone-900/15 text-stone-900/70 font-display rounded-xl py-3.5 flex items-center justify-center gap-2 hover:border-stone-900/30 transition min-h-[52px]"
                >
                  <RotateCcw size={17} /> صورة أخرى
                </button>
              )}
              <button
                onClick={analyze}
                disabled={!file || busy}
                className="flex-1 bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40 min-h-[52px]"
              >
                {busy ? <><Loader2 className="animate-spin" size={18} /> جارٍ القراءة والتحليل…</> : 'حلّلي النص الآن'}
              </button>
            </div>

            {busy && (
              <div className="mt-6 space-y-2">
                {['التعرف الضوئي على النص…', 'إبراز المفردات الصعبة ومعانيها…', 'استخراج الصور الفنية والمحسنات…', 'إعراب الكلمات المفتاحية…', 'توليد اختبار الاستيعاب…'].map((s, i) => (
                  <div key={i} className="flex items-center gap-2 text-stone-900/50 text-sm rise-in" style={{ animationDelay: `${i * 400}ms` }}>
                    <Loader2 className="animate-spin text-primary/60" size={14} /> {s}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* نتيجة التحليل */}
        {result && (
          <div className="mt-6 space-y-4">
            <div className="rise-in flex items-start justify-between gap-3 bg-[#fffcf4] border border-primary/20 rounded-2xl p-4">
              <div className="flex items-center gap-2 text-secondary text-sm font-display">
                <CheckCircle2 size={17} /> تم استخراج النص وتحليله بنجاح
              </div>
              <button onClick={reset} className="flex items-center gap-1 text-stone-900/50 hover:text-primary text-xs font-display min-h-[44px] transition">
                <X size={15} /> مسح جديد
              </button>
            </div>

            {preview && (
              <img src={preview} alt="الصفحة الممسوحة" className="rise-in max-h-48 mx-auto rounded-2xl border border-stone-900/10 object-contain bg-black/30" />
            )}

            {/* المشهد الغامر + أدوات المذاكرة */}
            {(() => {
              const scene = result.kind === 'poetry' ? sceneForEra(result.era) : null
              return (
                <>
                  {scene && (
                    <button onClick={() => setOverlay('scene')} className="rise-in w-full relative overflow-hidden rounded-2xl min-h-[104px] text-right group">
                      <img src={scene.image} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-700" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                      <div className="absolute inset-0 bg-gradient-to-l from-black/80 via-black/50 to-black/10" />
                      <div className="relative p-4 flex items-center gap-3 text-white">
                        <div className="shrink-0 w-11 h-11 rounded-full bg-amber-300/25 border border-amber-200/50 flex items-center justify-center"><Landmark size={20} /></div>
                        <div className="flex-1">
                          <div className="text-[11px] text-amber-200/90 font-display">قصيدة من العصر {result.era?.replace(/^ال/, '') ? result.era : ''} ✨</div>
                          <div className="font-display text-base">عيشي بيئة القصيدة: {scene.title}</div>
                          <div className="text-white/70 text-xs mt-0.5">مشهد تفاعلي لبيئة الشاعر مع إلقاء صوتي درامي</div>
                        </div>
                        <Play size={18} className="text-amber-200" />
                      </div>
                    </button>
                  )}
                  <div className="rise-in grid grid-cols-3 gap-2 md:gap-3">
                    <button onClick={() => setOverlay('mindmap')} className="flex flex-col items-center justify-center gap-1.5 bg-white border border-stone-900/10 rounded-2xl p-3 min-h-[84px] hover:border-primary/50 transition">
                      <Network size={20} className="text-primary" />
                      <span className="font-display text-xs md:text-sm text-stone-900 text-center leading-tight">حوّليه إلى خريطة ذهنية</span>
                    </button>
                    <button onClick={() => setOverlay('podcast')} className="flex flex-col items-center justify-center gap-1.5 bg-white border border-stone-900/10 rounded-2xl p-3 min-h-[84px] hover:border-secondary/50 transition">
                      <Headphones size={20} className="text-secondary" />
                      <span className="font-display text-xs md:text-sm text-stone-900 text-center leading-tight">بودكاست النص</span>
                    </button>
                    <button onClick={() => navigate('/fahim', { state: { context: { title: scanTitle(result), author: result.poet || '', excerpt: (result.extracted || '').slice(0, 900) } } })} className="flex flex-col items-center justify-center gap-1.5 bg-white border border-stone-900/10 rounded-2xl p-3 min-h-[84px] hover:border-secondary/50 transition">
                      <Mic size={20} className="text-secondary" />
                      <span className="font-display text-xs md:text-sm text-stone-900 text-center leading-tight">ناقشي فاهم صوتيًا</span>
                    </button>
                  </div>
                </>
              )
            })()}

            {/* النص المستخرج */}
            <section className="rise-in bg-[#fffcf4] border border-primary/15 rounded-3xl p-5 md:p-7 paper-texture">
              <div className="flex items-center gap-2 text-primary text-xs font-display mb-4">
                <BookOpen size={14} /> النص المستخرج — اضغطي على أي كلمة للبحث التفاعلي
              </div>
              <div className={result.kind === 'poetry' ? 'space-y-4' : 'space-y-3'}>
                {(result.extracted || '').split('\n').filter(Boolean).map((line, i) =>
                  result.kind === 'poetry' ? (
                    <div key={i} className="relative text-center font-poetry text-lg md:text-xl text-stone-900 leading-loose px-10">
                      <button
                        onClick={() => fav.toggle(line, { title: scanTitle(result), author: '', era: 'نص ممسوح' })}
                        aria-label="حفظ البيت في مكتبتي"
                        className={`absolute top-1/2 -translate-y-1/2 left-0 w-10 h-10 rounded-full flex items-center justify-center transition ${fav.isSaved(line) ? 'text-rose-600' : 'text-stone-900/25 hover:text-rose-500'}`}
                      >
                        <Heart size={16} fill={fav.isSaved(line) ? 'currentColor' : 'none'} />
                      </button>
                      {line.split('...').map((half, j) => (
                        <span key={j}>
                          {j > 0 && <span className="mx-3 text-primary/40 text-sm">۩</span>}
                          <TapText text={half.trim()} onWord={(w) => setWord({ word: w, context: line })} />
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p key={i} className="font-poetry text-base md:text-lg text-stone-900 leading-loose text-justify">
                      <TapText text={line} onWord={(w) => setWord({ word: w, context: line.slice(0, 120) })} />
                    </p>
                  ),
                )}
              </div>
            </section>

            {/* المعجم */}
            {result.lexicon?.length > 0 && (
              <section className="rise-in bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-primary text-xs font-display mb-3">
                  <BookOpen size={14} /> المعجم والدلالة
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {result.lexicon.map((g, i) => (
                    <button key={i} onClick={() => setWord({ word: g.word, context: result.extracted?.slice(0, 100) })} className="text-right bg-primary/[0.06] border border-primary/15 rounded-xl px-3 py-2.5 hover:border-primary/40 transition">
                      <span className="font-poetry text-primary text-base">{g.word}</span>
                      <span className="text-stone-900/60 text-xs md:text-sm mr-2">— {g.meaning}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* الشرح */}
            {result.explanation && (
              <ExplainLevels
                key={result.at}
                extracted={result.extracted}
                kind={result.kind}
                grade={gradeLabel(profile?.grade)}
                original={result.explanation}
              />
            )}

            {/* البلاغة */}
            {result.rhetoric?.length > 0 && (
              <section className="rise-in bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-primary text-xs font-display mb-3">
                  <Sparkles size={14} /> البلاغة والنقد — الصور الفنية وأثرها الجمالي
                </div>
                <ul className="space-y-3">
                  {result.rhetoric.map((r, i) => (
                    <li key={i} className="bg-primary/[0.05] border border-primary/10 rounded-xl p-3">
                      <div className="text-primary text-xs font-display mb-1">{r.device}</div>
                      <div className="font-poetry text-stone-900/80 text-sm leading-relaxed">{r.example}</div>
                      {r.effect && <div className="text-stone-900/50 text-xs mt-1.5 leading-relaxed">الأثر الجمالي: {r.effect}</div>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* النحو */}
            {result.grammar?.length > 0 && (
              <section className="rise-in bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-secondary text-xs font-display mb-3">
                  <PenLine size={14} /> التطبيق النحوي — إعراب الكلمات المفتاحية
                </div>
                <ul className="space-y-3">
                  {result.grammar.map((g, i) => (
                    <li key={i} className="bg-secondary/[0.06] border border-secondary/15 rounded-xl p-3">
                      <div className="font-poetry text-secondary text-base">{g.word}</div>
                      <div className="text-stone-900/75 text-sm mt-1 leading-relaxed font-poetry">{g.ierab}</div>
                      {g.phenomenon && <div className="text-stone-900/45 text-xs mt-1.5">الظاهرة النحوية: {g.phenomenon}</div>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* الحفظ في مكتبتي */}
            <div className="rise-in grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={saveAnalysis}
                disabled={saveState === 'saving' || saveState === 'saved'}
                className={`rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 font-display text-sm border transition min-h-[52px] ${
                  saveState === 'saved' ? 'bg-secondary/10 border-secondary/40 text-secondary' : 'bg-white border-primary/30 text-primary hover:border-primary/70'
                }`}
              >
                {saveState === 'saving' ? <Loader2 size={17} className="animate-spin" /> : saveState === 'saved' ? <CheckCircle2 size={17} /> : <Bookmark size={17} />}
                {saveState === 'saved' ? 'حُفظ التحليل في مكتبتي' : saveState === 'error' ? 'تعذّر الحفظ — حاولي مجددًا' : 'احفظي التحليل في مكتبتي'}
              </button>
              <button
                onClick={() => setCritiqueOpen(true)}
                className="rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 font-display text-sm border bg-white border-primary/30 text-primary hover:border-primary/70 transition min-h-[52px]"
              >
                <Feather size={17} /> {critiqueSaved ? 'حُفظ نقدك ✓ — نقد آخر' : 'اكتبي نقدًا عن هذا النص'}
              </button>
            </div>

            {/* الاختبار التلقائي */}
            {result.questions?.length > 0 && (
              <button
                onClick={() => navigate('/quiz', { state: { questions: result.questions, title: 'اختبار النص الممسوح ضوئيًا' } })}
                className="rise-in w-full bg-primary text-[#1a1408] font-display font-bold rounded-2xl py-4 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition min-h-[56px]"
              >
                اختبار الاستيعاب التلقائي ({result.questions.length} أسئلة) <ChevronLeft size={18} />
              </button>
            )}
          </div>
        )}

        <FooterCredit className="mt-10" />
      </div>

      {word && <WordSheet word={word.word} context={word.context} onClose={() => setWord(null)} />}
      {overlay === 'scene' && result && sceneForEra(result.era) && (
        <LiteraryScene
          scene={sceneForEra(result.era)}
          title={scanTitle(result)}
          author={result.poet || ''}
          verses={(result.extracted || '').split('\n')}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'mindmap' && result && (
        <MindMap
          title={scanTitle(result)}
          text={result.extracted || ''}
          kind={result.kind}
          grade={gradeLabel(profile?.grade)}
          initial={result.mindmap || null}
          onReady={(m) => setResult((r) => (r ? { ...r, mindmap: m } : r))}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'podcast' && result && (
        <Podcast
          key={result.at}
          title={scanTitle(result)}
          author={result.poet || ''}
          text={result.extracted || ''}
          kind={result.kind}
          grade={gradeLabel(profile?.grade)}
          initial={result.podcast || null}
          onReady={(p) => setResult((r) => (r ? { ...r, podcast: p } : r))}
          onClose={() => setOverlay(null)}
        />
      )}
      {critiqueOpen && result && (
        <CritiqueEditor
          source={{ title: scanTitle(result), author: '', excerpt: (result.extracted || '').slice(0, 220).replace(/\.\.\./g, ' ۩ ') }}
          onClose={() => setCritiqueOpen(false)}
          onSaved={() => setCritiqueSaved(true)}
        />
      )}
    </div>
  )
}
