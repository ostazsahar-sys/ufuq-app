import { useState, useEffect, useMemo, useRef } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Volume2, Square, Loader2, BookOpen, Sparkles, PenLine, Play, Heart, Feather, Network, Headphones, Mic, Landmark } from 'lucide-react'
import LiteraryScene from '../components/LiteraryScene'
import MindMap from '../components/MindMap'
import Podcast from '../components/Podcast'
import { sceneForEra, genreOf } from '../scenes'
import { db } from '../lib/db'
import { ai } from '../lib/ai'
import { audio } from '../lib/audio'
import { LEVELS, gradeLabel } from '../levels'
import TapText from '../components/TapText'
import WordSheet from '../components/WordSheet'
import FooterCredit from '../components/FooterCredit'
import CritiqueEditor from '../components/CritiqueEditor'
import { useFavoriteVerses } from '../hooks/useFavoriteVerses'
import { logActivity } from '../activity'
import { useIlluminations, IlluminationSheet } from '../components/Illuminations'
import PoemAnalysis from '../components/PoemAnalysis'
import PoemEditor from '../components/PoemEditor'
import { auth } from '../lib/auth'

export default function TextDetail({ profile }) {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [text, setText] = useState(null)
  const [loading, setLoading] = useState(true)
  const [word, setWord] = useState(null)
  const [searchParams] = useSearchParams()
  const [level, setLevel] = useState(() => (['explorer', 'critic', 'adeeb'].includes(searchParams.get('level')) ? searchParams.get('level') : 'explorer'))
  const [overlay, setOverlay] = useState(null) // scene | mindmap | podcast
  const [quizBusy, setQuizBusy] = useState(false)
  const [quizErr, setQuizErr] = useState('')
  const [critiqueOpen, setCritiqueOpen] = useState(false)
  const [critiqueSaved, setCritiqueSaved] = useState(false)
  const fav = useFavoriteVerses()
  const illum = useIlluminations(text?.track === 'poetry' ? text : null)
  const [insightGroup, setInsightGroup] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const isOwner = auth.isAppOwner()

  // القارئ الصوتي
  const [playerState, setPlayerState] = useState('idle') // idle | loading | playing — للنص كاملًا
  const [clip, setClip] = useState({ key: null, state: 'idle' }) // المقطع الجاري: 'all' أو رقم البيت
  const playerRef = useRef(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    db.selectShared('texts', { slug })
      .then((rows) => {
        if (!alive) return
        setText(rows[0] || null)
        if (rows[0]) logActivity('lesson', profile, { title: rows[0].title, track: rows[0].track })
      })
      .catch(() => { if (alive) setText(null) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [slug])

  useEffect(() => () => { try { playerRef.current?.pause() } catch {} }, [])

  const fullText = useMemo(() => (text?.body || []).join('\n'), [text])

  function stopAudio() {
    try { playerRef.current?.pause() } catch {}
    playerRef.current = null
    setPlayerState('idle')
    setClip({ key: null, state: 'idle' })
  }

  // تشغيل مقطع صوتي (النص كاملًا أو بيت واحد) مع إعادة استخدام التسجيل السابق
  async function playClip(key, cacheId, speech) {
    if (clip.key === key && clip.state !== 'idle') { stopAudio(); return }
    if (clip.state === 'loading') return
    try { playerRef.current?.pause() } catch {}
    setClip({ key, state: 'loading' })
    if (key === 'all') setPlayerState('loading')
    const el = new Audio() // يُنشأ قبل الانتظار حتى يسمح iOS بالتشغيل
    playerRef.current = el
    try {
      let url = null
      try { url = (await db.get('reader_audio', cacheId))?.url || null } catch {}
      if (!url) {
        const res = await audio.speak(speech, { voice: 'hamida' })
        url = res.url
        try { await db.upsert('reader_audio', { url, slug }, cacheId) } catch {}
      }
      if (playerRef.current !== el) return // أُوقف أثناء التحضير
      el.src = url
      el.onended = () => { setClip({ key: null, state: 'idle' }); setPlayerState('idle') }
      el.onerror = () => { setClip({ key: null, state: 'idle' }); setPlayerState('idle') }
      await el.play()
      setClip({ key, state: 'playing' })
      setPlayerState(key === 'all' ? 'playing' : 'idle')
    } catch {
      setClip({ key: null, state: 'idle' })
      setPlayerState('idle')
    }
  }

  // الإلقاء: وقفة قصيرة بين الشطرين ووقفة أطول بين الأبيات لإبراز الوزن
  const verseSpeech = (line) => line.split('...').map((s) => s.trim()).filter(Boolean).join('، … ') + '.'

  function toggleReader() {
    if (!text) return
    const isPoem = text.track === 'poetry'
    const body = isPoem ? (text.body || []).map(verseSpeech).join('\n') : fullText.replace(/\.\.\./g, '،')
    playClip('all', String(slug), `${text.title}. ${text.author ? `${isPoem ? 'للشاعر' : 'بقلم'} ${text.author}.` : ''}\n${body}`)
  }

  function playVerse(i, line) {
    playClip(i, `${slug}-v${i}`, verseSpeech(line))
  }

  async function startQuiz() {
    if (!text || quizBusy) return
    setQuizBusy(true)
    setQuizErr('')
    const lv = LEVELS.find((l) => l.id === level)
    try {
      const focusByLevel = {
        explorer: 'أسئلة مباشرة سهلة (مبتدئ) في الفهم المباشر والمفردات والصور البلاغية الواضحة والإعراب الظاهر، مع تلميح مساعد (hint) لكل سؤال.',
        critic: 'أسئلة تحليلية مباشرة (متوسط) في العلاقات بين الأبيات والفقرات والإعراب المتقدم والصور المركبة، بدون تلميحات، مع تعليل الإجابات في الشرح.',
        adeeb: 'أسئلة متقدمة (الأديب) في النقد الأدبي والتذوق البلاغي المعقد والمقارنة والتركيب: سؤالان اختيار من متعدد وسؤالان مقاليان يقيسان التذوق والمقارنة والنقد.',
      }[level]
      const { json } = await ai.run(
        [
          'أنت مُعدّ اختبارات لغة عربية للمرحلة الثانوية وفق المعايير الوزارية.',
          `النص: «${text.title}» — ${text.author || ''} (${text.era || ''})`,
          fullText,
          `شرح مختصر للنص: ${text.about || ''}`,
          `صف الطالبة: ${gradeLabel(profile?.grade)} — راعي مستواها.`,
          `مستوى الاختبار: ${lv.name} (${lv.tag}). ${focusByLevel}`,
          'المهارات المقاسة: فهم، إعراب، بلاغة، تذوق.',
          'أعيدي النتيجة JSON فقط بهذا الشكل بالضبط:',
          '{"questions":[{"type":"mcq","skill":"فهم|إعراب|بلاغة|تذوق","question":"...","choices":["أ","ب","ج","د"],"answer":0,"hint":"تلميح (فارغ إن لم يلزم)","explanation":"شرح سبب صحة الخيار","rule":"بطاقة القاعدة النحوية أو البلاغية المتعلقة بالسؤال"},{"type":"open","skill":"تذوق","question":"...","modelAnswer":"إجابة نموذجية","rule":""}]}',
        ].join('\n'),
        { json: true },
      )
      if (!json?.questions?.length) throw new Error('bad')
      navigate('/quiz', {
        state: {
          questions: json.questions,
          title: text.title,
          levelId: level,
          textSlug: slug,
          track: text.track,
          era: text.era || null,
          genre: genreOf(text),
        },
      })
    } catch {
      setQuizErr('تعذّر توليد الاختبار الآن — حاولي مرة أخرى.')
    } finally {
      setQuizBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center gap-2 text-primary/70">
        <Loader2 className="animate-spin" size={20} />
        <span className="text-sm font-display">جارٍ تحميل النص…</span>
      </div>
    )
  }

  if (!text) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 px-6">
        <div className="font-poetry text-5xl text-primary/30">۞</div>
        <div className="text-stone-900/50 text-sm text-center">لم يُعثر على هذا النص.</div>
        <button onClick={() => navigate('/library')} className="text-primary text-sm font-display">العودة إلى المكتبة</button>
      </div>
    )
  }

  const isPoetry = text.track === 'poetry'
  const scene = isPoetry ? sceneForEra(text.era) : null
  const excerpt = (text.body || []).slice(0, 6).join('\n').replace(/\.\.\./g, ' ۩ ')

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-stone-900/50 hover:text-primary text-sm font-display mb-4 min-h-[44px] transition"
        >
          <ChevronRight size={16} /> رجوع
        </button>

        <header className="rise-in">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-[11px] font-display px-2.5 py-1 rounded-full border border-primary/30 text-primary bg-primary/10">{text.era}</span>
            {text.grade ? <span className="text-[11px] px-2.5 py-1 rounded-full border border-secondary/30 text-secondary/80">مناسب لـ {gradeLabel(text.grade)}</span> : null}
          </div>
          <h1 className="font-display text-2xl md:text-4xl text-stone-900 leading-snug">{text.title}</h1>
          {isPoetry ? (
            <div className="mt-3 inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-2xl border border-primary/25 bg-gradient-to-l from-primary/10 to-transparent px-4 py-2 font-display text-sm md:text-base">
              <span className="text-stone-900">{text.author}</span>
              <span className="text-primary">✦</span>
              <span className="text-stone-900/70">العصر {text.era}</span>
              <span className="text-primary">✦</span>
              <span className="text-secondary">{text.occasion || illum.data?.purpose || genreOf(text)}</span>
            </div>
          ) : (
            <div className="text-primary/70 text-sm md:text-base mt-1.5 font-display">{text.author}</div>
          )}
          {isPoetry && isOwner && (
            <div className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs ${(text.body || []).length < 6 ? 'bg-amber-50 border border-amber-300 text-amber-800' : 'bg-stone-900/[0.03] border border-stone-900/10 text-stone-900/55'}`}>
              <span className="flex-1">{(text.body || []).length < 6 ? `للمعلمة: هذه القصيدة ${(text.body || []).length} أبيات فقط — القالب يتطلب 6 أبيات على الأقل.` : 'للمعلمة: يمكنك تعديل الأبيات والمناسبة.'}</span>
              <button onClick={() => setEditorOpen(true)} className="font-display text-primary underline min-h-[36px]">تحرير القصيدة</button>
            </div>
          )}
        </header>

        {/* القارئ الصوتي */}
        <button
          onClick={toggleReader}
          className="rise-in mt-5 w-full flex items-center gap-3 bg-gradient-to-l from-secondary/15 to-transparent border border-secondary/30 rounded-2xl p-4 hover:border-secondary/60 transition min-h-[56px]"
          style={{ animationDelay: '80ms' }}
        >
          <div className="shrink-0 w-10 h-10 rounded-full bg-secondary/20 border border-secondary/40 flex items-center justify-center text-secondary">
            {playerState === 'loading' ? <Loader2 className="animate-spin" size={18} /> : playerState === 'playing' ? <Square size={16} /> : <Volume2 size={18} />}
          </div>
          <div className="text-right flex-1">
            <div className="font-display text-stone-900 text-sm">
              {playerState === 'playing' ? 'جارٍ الإلقاء — اضغطي للإيقاف' : playerState === 'loading' ? 'جارٍ تحضير الإلقاء الصوتي…' : 'القارئ الصوتي التفاعلي'}
            </div>
            <div className="text-stone-900/45 text-xs mt-0.5">
              {isPoetry ? 'إلقاء فصيح للقصيدة كاملة — أو استمعي لكل بيت على حدة من زر التشغيل بجانبه لفهم الوزن' : 'استماع فصيح للنص كاملًا لفهم المعنى'}
            </div>
          </div>
        </button>

        {/* المشهد الغامر */}
        {scene && (
          <button
            onClick={() => { stopAudio(); setOverlay('scene') }}
            className="rise-in mt-3 w-full relative overflow-hidden rounded-2xl min-h-[96px] text-right group"
            style={{ animationDelay: '100ms' }}
          >
            <img src={scene.image} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-700" onError={(e) => { e.currentTarget.style.display = 'none' }} />
            <div className="absolute inset-0 bg-gradient-to-l from-black/80 via-black/50 to-black/10" />
            <div className="relative p-4 flex items-center gap-3 text-white">
              <div className="shrink-0 w-11 h-11 rounded-full bg-amber-300/25 border border-amber-200/50 flex items-center justify-center"><Landmark size={20} /></div>
              <div className="flex-1">
                <div className="font-display text-base">عيشي بيئة القصيدة: {scene.title}</div>
                <div className="text-white/70 text-xs mt-0.5">مشهد تفاعلي لبيئة الشاعر مع إلقاء درامي بيتًا بيتًا</div>
              </div>
              <Play size={18} className="text-amber-200" />
            </div>
          </button>
        )}

        {/* أدوات المذاكرة الذكية */}
        <div className="rise-in mt-3 grid grid-cols-3 gap-2 md:gap-3" style={{ animationDelay: '120ms' }}>
          <button onClick={() => setOverlay('mindmap')} className="flex flex-col items-center justify-center gap-1.5 bg-white border border-stone-900/10 rounded-2xl p-3 min-h-[84px] hover:border-primary/50 transition">
            <Network size={20} className="text-primary" />
            <span className="font-display text-xs md:text-sm text-stone-900 text-center leading-tight">خريطة ذهنية</span>
          </button>
          <button onClick={() => { stopAudio(); setOverlay('podcast') }} className="flex flex-col items-center justify-center gap-1.5 bg-white border border-stone-900/10 rounded-2xl p-3 min-h-[84px] hover:border-secondary/50 transition">
            <Headphones size={20} className="text-secondary" />
            <span className="font-display text-xs md:text-sm text-stone-900 text-center leading-tight">بودكاست النص</span>
          </button>
          <button onClick={() => { stopAudio(); navigate('/fahim', { state: { context: { title: text.title, author: text.author, excerpt } } }) }} className="flex flex-col items-center justify-center gap-1.5 bg-white border border-stone-900/10 rounded-2xl p-3 min-h-[84px] hover:border-secondary/50 transition">
            <Mic size={20} className="text-secondary" />
            <span className="font-display text-xs md:text-sm text-stone-900 text-center leading-tight">اسألي فاهم صوتيًا</span>
          </button>
        </div>

        {/* النص */}
        <section className="rise-in mt-6 bg-[#fffcf4] border border-primary/15 rounded-3xl p-5 md:p-8 paper-texture" style={{ animationDelay: '140ms' }}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-primary text-xs font-display">
              <BookOpen size={14} /> النص — اضغطي على أي كلمة للبحث التفاعلي
            </div>
            {isPoetry && <div className="text-[11px] text-stone-900/35 flex items-center gap-1"><Heart size={11} /> لحفظ البيت</div>}
          </div>
          {isPoetry ? (
            <div className="space-y-5">
              {(text.body || []).map((line, i) => {
                const [a, b] = line.split('...')
                const active = clip.key === i
                const body = text.body || []
                const endsGroup = i % 2 === 1 || i === body.length - 1
                const group = Math.floor(i / 2)
                return (
                  <div key={i}>
                  <div className={`relative text-center rounded-2xl px-10 md:px-12 py-1 transition ${active && clip.state === 'playing' ? 'bg-secondary/10 ring-1 ring-secondary/40' : ''}`}>
                    <button
                      onClick={() => playVerse(i, line)}
                      aria-label={`استمعي للبيت ${i + 1}`}
                      className={`absolute top-1/2 -translate-y-1/2 right-0 w-10 h-10 rounded-full flex items-center justify-center border transition ${
                        active ? 'bg-secondary/25 border-secondary/60 text-secondary' : 'border-stone-900/10 text-stone-900/35 hover:text-secondary hover:border-secondary/40'
                      }`}
                    >
                      {active && clip.state === 'loading' ? <Loader2 size={15} className="animate-spin" /> : active ? <Square size={13} /> : <Play size={15} />}
                    </button>
                    <button
                      onClick={() => fav.toggle(line, { title: text.title, author: text.author, era: text.era, slug })}
                      aria-label={fav.isSaved(line) ? 'إزالة البيت من المفضلة' : 'حفظ البيت في مكتبتي'}
                      className={`absolute top-1/2 -translate-y-1/2 left-0 w-10 h-10 rounded-full flex items-center justify-center transition ${
                        fav.isSaved(line) ? 'text-rose-600' : 'text-stone-900/25 hover:text-rose-500'
                      }`}
                    >
                      <Heart size={16} fill={fav.isSaved(line) ? 'currentColor' : 'none'} />
                    </button>
                    <div className="font-poetry text-lg md:text-2xl text-stone-900 leading-loose grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center sm:gap-x-4">
                      <div className={b ? 'text-right sm:text-left' : 'sm:col-span-3 text-center'}><TapText text={(a || line).trim()} onWord={(w) => setWord({ word: w, context: line })} /></div>
                      {b ? <span className="hidden sm:inline text-primary/40 text-sm">۩</span> : null}
                      {b ? <div className="text-left sm:text-right"><TapText text={b.trim()} onWord={(w) => setWord({ word: w, context: line })} /></div> : null}
                    </div>
                  </div>
                  {endsGroup && (
                    <div className="flex justify-center mt-3">
                      <button
                        onClick={() => setInsightGroup(group)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-white px-4 py-2 text-xs font-display text-primary shadow-sm hover:bg-primary/10 hover:border-primary transition min-h-[40px]"
                      >
                        <Sparkles size={13} /> إضاءة بلاغية ونحوية
                        {illum.data?.insights?.find((x) => Number(x.group) === group)?.type ? <span className="text-stone-900/45">· {illum.data.insights.find((x) => Number(x.group) === group).type}</span> : null}
                      </button>
                    </div>
                  )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {(text.body || []).map((para, i) => (
                <p key={i} className="font-poetry text-base md:text-xl text-stone-900 leading-loose text-justify">
                  <TapText text={para} onWord={(w) => setWord({ word: w, context: para.slice(0, 120) })} />
                </p>
              ))}
            </div>
          )}
        </section>

        {/* الشرح والمضمون */}
        {text.about && (
          <section className="rise-in mt-4 bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5" style={{ animationDelay: '200ms' }}>
            <div className="flex items-center gap-2 text-secondary text-xs font-display mb-2">
              <Sparkles size={14} /> الشرح والمضمون
            </div>
            <p className="text-stone-900/75 text-sm md:text-base leading-relaxed font-poetry">{text.about}</p>
          </section>
        )}

        {/* المعجم والدلالة */}
        {text.glossary?.length > 0 && (
          <section className="rise-in mt-4 bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5" style={{ animationDelay: '260ms' }}>
            <div className="flex items-center gap-2 text-primary text-xs font-display mb-3">
              <BookOpen size={14} /> المعجم والدلالة — المفردات الصعبة
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {text.glossary.map((g, i) => (
                <button
                  key={i}
                  onClick={() => setWord({ word: g.word, context: text.title })}
                  className="text-right bg-primary/[0.06] border border-primary/15 rounded-xl px-3 py-2.5 hover:border-primary/40 transition"
                >
                  <span className="font-poetry text-primary text-base">{g.word}</span>
                  <span className="text-stone-900/60 text-xs md:text-sm mr-2">— {g.meaning}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* البلاغة والنقد */}
        {text.imagery?.length > 0 && (
          <section className="rise-in mt-4 bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5" style={{ animationDelay: '320ms' }}>
            <div className="flex items-center gap-2 text-primary text-xs font-display mb-3">
              <Sparkles size={14} /> البلاغة والنقد — الصور الفنية وأثرها
            </div>
            <ul className="space-y-2.5">
              {text.imagery.map((im, i) => (
                <li key={i} className="flex gap-3 text-sm md:text-base text-stone-900/75 leading-relaxed font-poetry">
                  <span className="text-primary shrink-0 mt-1">❖</span>
                  <span>{im}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* التطبيق النحوي */}
        {text.grammarNote && (
          <section className="rise-in mt-4 bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5" style={{ animationDelay: '380ms' }}>
            <div className="flex items-center gap-2 text-secondary text-xs font-display mb-2">
              <PenLine size={14} /> التطبيق النحوي
            </div>
            <p className="text-stone-900/75 text-sm md:text-base leading-relaxed font-poetry">{text.grammarNote}</p>
          </section>
        )}

        {isPoetry && <PoemAnalysis text={text} profile={profile} />}

        {/* كتابة نقد */}
        <button
          onClick={() => setCritiqueOpen(true)}
          className="rise-in mt-4 w-full flex items-center gap-3 bg-white border border-primary/25 rounded-2xl p-4 hover:border-primary/60 transition min-h-[56px] text-right"
        >
          <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
            <Feather size={18} />
          </div>
          <div className="flex-1">
            <div className="font-display text-stone-900 text-sm">{critiqueSaved ? 'حُفظ نقدك في مكتبتي ✓ — اكتبي نقدًا آخر' : 'اكتبي نقدًا أدبيًا عن هذا النص'}</div>
            <div className="text-stone-900/45 text-xs mt-0.5">قراءتك النقدية تُحفظ في «مكتبتي» ويمكنك تعديلها لاحقًا</div>
          </div>
        </button>

        {/* الاختبار */}
        <section className="rise-in mt-6 bg-gradient-to-br from-primary/12 to-transparent border border-primary/25 rounded-3xl p-5 md:p-6" style={{ animationDelay: '440ms' }}>
          <h2 className="font-display text-stone-900 text-lg mb-1">اختبار النص — اختاري مستواك</h2>
          <p className="text-stone-900/50 text-xs md:text-sm mb-4 leading-relaxed">
            ثلاثة مستويات تراعي الفروق الفردية، وتتدرج معك من الاكتشاف إلى النقد فالتذوق الأدبي.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {LEVELS.map((l) => {
              const active = level === l.id
              return (
                <button
                  key={l.id}
                  onClick={() => setLevel(l.id)}
                  className={`text-right rounded-2xl border p-4 transition min-h-[44px] ${
                    active
                      ? 'bg-primary/15 border-primary shadow-[0_0_24px_rgba(214,172,74,0.15)]'
                      : 'bg-stone-900/[0.03] border-stone-900/10 hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{l.icon}</span>
                    <span className={`font-display text-base ${active ? 'text-primary' : 'text-stone-900'}`}>{l.name}</span>
                    <span className="text-[10px] text-stone-900/40 mr-auto">{l.tag}</span>
                  </div>
                  <div className="text-stone-900/50 text-xs mt-2 leading-relaxed">{l.focus}</div>
                  <div className={`text-[11px] mt-2 leading-relaxed ${active ? 'text-primary/70' : 'text-stone-900/35'}`}>الدعم: {l.support}</div>
                </button>
              )
            })}
          </div>
          {quizErr && <div className="text-xs text-red-700 mt-3">{quizErr}</div>}
          <button
            onClick={startQuiz}
            disabled={quizBusy}
            className="mt-4 w-full bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-50 min-h-[52px]"
          >
            {quizBusy ? <><Loader2 className="animate-spin" size={18} /> جارٍ توليد أسئلة مستواك…</> : <><Play size={18} /> ابدئي الاختبار</>}
          </button>
        </section>

        <FooterCredit className="mt-8" />
      </div>

      {insightGroup !== null && (
        <IlluminationSheet group={insightGroup} verses={(text.body || []).slice(insightGroup * 2, insightGroup * 2 + 2)} state={illum} onClose={() => setInsightGroup(null)} />
      )}
      {editorOpen && <PoemEditor text={text} onClose={() => setEditorOpen(false)} onSaved={(patch) => setText((t) => ({ ...t, ...patch }))} />}
      {word && <WordSheet word={word.word} context={word.context} onClose={() => setWord(null)} />}
      {overlay === 'scene' && scene && (
        <LiteraryScene scene={scene} title={text.title} author={text.author} verses={text.body || []} cacheSlug={String(slug)} onClose={() => setOverlay(null)} />
      )}
      {overlay === 'mindmap' && (
        <MindMap title={text.title} text={fullText} kind={text.track === 'poetry' ? 'poetry' : 'prose'} grade={gradeLabel(profile?.grade)} cacheId={`text-${slug}`} onClose={() => setOverlay(null)} />
      )}
      {overlay === 'podcast' && (
        <Podcast title={text.title} author={text.author} text={fullText} kind={text.track} grade={gradeLabel(profile?.grade)} cacheId={`text-${slug}`} onClose={() => setOverlay(null)} />
      )}
      {critiqueOpen && (
        <CritiqueEditor
          source={{ title: text.title, author: text.author, slug, excerpt: (text.body || []).slice(0, 2).join(' — ').replace(/\.\.\./g, ' ۩ ') }}
          onClose={() => setCritiqueOpen(false)}
          onSaved={() => setCritiqueSaved(true)}
        />
      )}
    </div>
  )
}
