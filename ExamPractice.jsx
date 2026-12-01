import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Feather, BookOpen, FileText, Loader2, ChevronLeft, CheckCircle2, AlertTriangle } from 'lucide-react'
import { ai } from '../lib/ai'
import { useLiveShared } from '../lib/useLive'
import { gradeLabel } from '../levels'
import FooterCredit from '../components/FooterCredit'

const SECTIONS = [
  {
    key: 'poetry', n: 1, name: 'تدريبات النص الشعري', kind: 'الجزء المقالي والتحليلي', icon: Feather,
    tint: 'from-amber-500/20 to-amber-50', ring: 'border-amber-500/50', text: 'text-amber-700',
    skills: ['تحديد الفكرة الرئيسة للأبيات بأسلوب دقيق', 'استنتاج العاطفة المتجلية ومدعماتها بالألفاظ والصور', 'شرح الأبيات بأسلوب أدبي واضح', 'توضيح المعاني الكنائية والتشبيهات والاستعارات', 'التطبيق النحوي: الأسماء المشتقة والإعراب أو النسب'],
  },
  {
    key: 'story', n: 2, name: 'تدريبات النص السردي', kind: 'القصة القصيرة — اختيار من متعدد', icon: BookOpen,
    tint: 'from-emerald-500/20 to-emerald-50', ring: 'border-emerald-500/50', text: 'text-emerald-700',
    skills: ['تحليل فكرة القصة وربطها برؤية الكاتب', 'تحديد الموقف المحوري الذي غيّر مسار الأحداث', 'التقنيات القصصية: المفارقة، التشخيص، الحوار، الاسترجاع', 'صفات الشخصيات والأثر النفسي للمواقف', 'دلالة الصور البيانية والوظيفة النحوية المشتركة لكلمتين'],
  },
  {
    key: 'info', n: 3, name: 'تدريبات النص المعلوماتي', kind: 'اختيار من متعدد وتحليل', icon: FileText,
    tint: 'from-sky-500/20 to-sky-50', ring: 'border-sky-500/50', text: 'text-sky-700',
    skills: ['الفكرة الرئيسة للنص كله أو لفقرة منفردة', 'تفسير المصطلحات العلمية والفنية في السياق', 'الأغراض البلاغية للاستفهام والأساليب الإنشائية', 'دمج المعلومات للوصول إلى استنتاجات صحيحة', 'اسم الآلة، الأضداد والمترادفات'],
  },
]

const STORIES = [
  { key: 'maupassant', author: 'غي دي موباسان', title: 'العقد', origin: 'فرنسا' },
  { key: 'ohenry', author: 'أو. هنري', title: 'هدية المجوس', origin: 'الولايات المتحدة' },
  { key: 'tolstoy', author: 'ليو تولستوي', title: 'كم من الأرض يحتاج الإنسان؟', origin: 'روسيا' },
  { key: 'wilde', author: 'أوسكار وايلد', title: 'الأمير السعيد', origin: 'أيرلندا' },
  { key: 'chekhov', author: 'أنطون تشيخوف', title: 'موت موظف', origin: 'روسيا' },
]

const TOPICS = [
  { key: 'sleep', title: 'النوم والذاكرة', emoji: '🌙' },
  { key: 'solar', title: 'الطاقة الشمسية', emoji: '☀️' },
  { key: 'circular', title: 'إعادة التدوير والاقتصاد الدائري', emoji: '♻️' },
  { key: 'ai-edu', title: 'الذكاء الاصطناعي في التعليم', emoji: '🤖' },
  { key: 'writing', title: 'تاريخ الكتابة من الرق إلى الورق', emoji: '📜' },
]

const ERAS = ['الجاهلي', 'الإسلامي والأموي', 'العباسي', 'الأندلسي والمملوكي', 'الحديث والمعاصر']

const validMcq = (q) => q && q.question && Array.isArray(q.choices) && q.choices.length >= 2 &&
  Number.isInteger(Number(q.answer)) && Number(q.answer) >= 0 && Number(q.answer) < q.choices.length

const MCQ_SHAPE = '{"type":"mcq","skill":"فهم|بلاغة|إعراب|تذوق","label":"اسم المهارة المقيسة","question":"","choices":["","","",""],"answer":0,"explanation":"تعليل الإجابة الصحيحة ولماذا الخيارات الأخرى خاطئة","rule":"القاعدة النحوية أو البلاغية المختصرة"}'

export default function ExamPractice({ profile }) {
  const navigate = useNavigate()
  const [section, setSection] = useState('poetry')
  const [era, setEra] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const { data: poems, loading } = useLiveShared('texts', { filters: { track: 'poetry' } })
  const grade = gradeLabel(profile?.grade)

  const list = useMemo(() => (poems || [])
    .filter((p) => !era || p.era === era)
    .sort((a, b) => (b.body || []).length - (a.body || []).length), [poems, era])

  const sec = SECTIONS.find((s) => s.key === section)

  async function startPoem(p) {
    if (busy) return
    setBusy(p.id); setErr('')
    try {
      const verses = (p.body || []).map((v) => v.replace(/\.\.\./g, ' ... '))
      const { json } = await ai.run([
        'أنت معلمة لغة عربية خبيرة في إعداد الاختبارات الوزارية للمرحلة الثانوية (الجزء المقالي للنص الشعري).',
        `صف الطالبة: ${grade}.`,
        `النص: «${p.title}» للشاعر ${p.author} — العصر ${p.era}:`,
        verses.map((v, i) => `${i + 1}) ${v}`).join('\n'),
        'اعتمدي على الأبيات المكتوبة أعلاه حرفيًا فقط، ولا تضيفي أبياتًا أو تنسبي للشاعر شيئًا غير موجود.',
        'أنشئي 6 أسئلة مقالية بالترتيب:',
        '1) تحديد الفكرة الرئيسة للأبيات (skill: فهم، label: الفكرة الرئيسة).',
        '2) استنتاج العاطفة المسيطرة مع مدعماتها من الألفاظ والصور (skill: تذوق، label: العاطفة ومدعماتها).',
        '3) شرح بيتين محددين بأسلوب أدبي (اذكري رقميهما ونصّهما) (skill: تذوق، label: شرح الأبيات).',
        '4) توضيح صورة بيانية محددة — تشبيه تمثيلي أو استعارة — مع نوعها وسرّ جمالها (skill: بلاغة، label: الصور البيانية).',
        '5) توضيح معنى كنائي أو دلالة تعبير (skill: بلاغة، label: المعاني الكنائية). إن لم توجد كناية فاسألي عن صورة أخرى.',
        '6) تطبيق نحوي مباشر: استخراج اسم مشتق (فاعل/مفعول/صفة مشبهة/صيغة مبالغة/اسم تفضيل/زمان/مكان) مع نوعه، وإعراب كلمة أو صياغة نسب (skill: إعراب، label: المشتقات والإعراب).',
        'لكل سؤال: modelAnswer = نموذج إجابة إرشادي دقيق بالفصحى، و rule = معايير التصحيح (ما يجب أن تتضمنه الإجابة الوافية).',
        'أعيدي JSON فقط: {"questions":[{"type":"open","skill":"فهم","label":"","question":"","modelAnswer":"","rule":""}]}',
      ].join('\n'), { json: true })
      const qs = (json?.questions || []).filter((q) => q?.question && q?.modelAnswer).map((q) => ({ ...q, type: 'open' }))
      if (qs.length < 3) throw new Error('bad')
      navigate('/quiz', {
        state: {
          questions: qs, title: `${p.title} — ${p.author}`, track: 'exam-poetry', levelId: 'exam', examSection: 'poetry',
          subtitle: 'تدريبات النص الشعري — الجزء المقالي والتحليلي', textSlug: p.slug || null, genre: 'exam',
          passage: { kind: 'poem', title: p.title, byline: `${p.author} ✦ العصر ${p.era}`, lines: p.body || [] },
        },
      })
    } catch (e) {
      setErr(e?.say || 'تعذّر إعداد التدريب الآن — حاولي مرة أخرى بعد قليل.')
    } finally { setBusy('') }
  }

  async function startProse(kind, item) {
    if (busy) return
    setBusy(item.key); setErr('')
    try {
      const isStory = kind === 'story'
      const prompt = isStory ? [
        'أنت معلمة لغة عربية تعدّ تدريبات الاختبار الوزاري (النص السردي — القصة القصيرة، اختيار من متعدد) للمرحلة الثانوية.',
        `صف الطالبة: ${grade}.`,
        `اكتبي نصًا تدريبيًا عربيًا فصيحًا مُعدًّا بتصرف عن قصة «${item.title}» لـ${item.author}، في 5 إلى 7 فقرات (نحو 380–480 كلمة) يحافظ على الشخصيات والأحداث والموقف المحوري والنهاية كما في القصة الأصلية، ويتضمن حوارًا قصيرًا وتشبيهًا واحدًا على الأقل.`,
        'ثم أنشئي 8 أسئلة اختيار من متعدد على النص الذي كتبتِه، تغطي بالترتيب:',
        'فكرة القصة ورؤية الكاتب (فهم)، الموقف المحوري الذي غيّر مسار الأحداث (فهم)، تقنية قصصية: مفارقة أو تشخيص أو حوار أو استرجاع (تذوق)، صفات شخصية (فهم)، الأثر النفسي لموقف (تذوق)، دلالة تشبيه أو صورة بيانية (بلاغة)، الوظيفة النحوية أو الصرفية المشتركة لكلمتين من النص (إعراب)، سؤال استنتاجي عام (فهم).',
        'خيارات معقولة ومتقاربة، وإجابة صحيحة واحدة، ووزّعي موضع الإجابة الصحيحة.',
        `أعيدي JSON فقط: {"paragraphs":["",""],"questions":[${MCQ_SHAPE}]}`,
      ] : [
        'أنت معلمة لغة عربية تعدّ تدريبات الاختبار الوزاري (النص المعلوماتي — اختيار من متعدد وتحليل) للمرحلة الثانوية.',
        `صف الطالبة: ${grade}.`,
        `اكتبي نصًا معلوماتيًا عربيًا فصيحًا بعنوان «${item.title}» في 5 فقرات (نحو 380–450 كلمة)، بمعلومات علمية عامة صحيحة ومتفق عليها دون أرقام أو إحصاءات دقيقة غير مؤكدة، يتضمن مصطلحين علميين أو فنيين، واستفهامًا بلاغيًا أو أسلوبًا إنشائيًا، واسم آلة واحدًا على الأقل.`,
        'ثم أنشئي 8 أسئلة اختيار من متعدد على النص، تغطي بالترتيب:',
        'الفكرة الرئيسة للنص كله (فهم)، الفكرة الرئيسة لفقرة محددة برقمها (فهم)، تفسير مصطلح في سياقه (فهم)، الغرض البلاغي للاستفهام أو الأسلوب الإنشائي (بلاغة)، دمج معلومات من فقرتين للوصول إلى استنتاج (فهم)، استنتاج صحيح من النص (فهم)، اسم آلة ووزنه (إعراب)، ضد أو مرادف كلمة في سياقها (إعراب).',
        'خيارات معقولة ومتقاربة، وإجابة صحيحة واحدة، ووزّعي موضع الإجابة الصحيحة.',
        `أعيدي JSON فقط: {"paragraphs":["",""],"questions":[${MCQ_SHAPE}]}`,
      ]
      const { json } = await ai.run(prompt.join('\n'), { json: true })
      const paragraphs = (json?.paragraphs || []).filter((x) => typeof x === 'string' && x.trim())
      const qs = (json?.questions || []).filter(validMcq).map((q) => ({ ...q, type: 'mcq', answer: Number(q.answer) }))
      if (paragraphs.length < 2 || qs.length < 4) throw new Error('bad')
      navigate('/quiz', {
        state: {
          questions: qs,
          title: isStory ? `${item.title} — ${item.author}` : item.title,
          track: isStory ? 'exam-story' : 'exam-info', levelId: 'exam', examSection: kind, genre: 'exam',
          subtitle: isStory ? 'تدريبات النص السردي — اختيار من متعدد' : 'تدريبات النص المعلوماتي — اختيار من متعدد وتحليل',
          passage: {
            kind: 'prose', title: item.title,
            byline: isStory ? `${item.author} (${item.origin})` : 'نص معلوماتي',
            note: isStory ? 'نص تدريبي مُعدّ بتصرف عن القصة الأصلية لأغراض التدريب.' : 'نص تدريبي مُعدّ لأغراض التدريب.',
            lines: paragraphs,
          },
        },
      })
    } catch (e) {
      setErr(e?.say || 'تعذّر إعداد التدريب الآن — حاولي مرة أخرى بعد قليل.')
    } finally { setBusy('') }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in flex items-start gap-3">
          <div className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-stone-900 text-white flex items-center justify-center text-2xl md:text-3xl shadow-lg">📝</div>
          <div>
            <h1 className="font-display text-2xl md:text-3xl text-stone-900">تدريبات الاختبارات الشاملة</h1>
            <p className="text-stone-900/50 text-sm mt-1 leading-relaxed">ثلاثة أقسام مطابقة للهيكل الوزاري — تصحيح فوري ومفاتيح إجابات مع التعليلات.</p>
          </div>
        </header>

        {/* الأقسام الثلاثة */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mt-6">
          {SECTIONS.map((s, i) => {
            const active = s.key === section
            return (
              <button
                key={s.key}
                onClick={() => { setSection(s.key); setErr('') }}
                className={`rise-in relative text-right rounded-2xl p-4 md:p-5 border-2 bg-gradient-to-br ${s.tint} transition hover:-translate-y-0.5 ${active ? `${s.ring} shadow-md` : 'border-transparent opacity-80 hover:opacity-100'}`}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-10 h-10 rounded-xl bg-white flex items-center justify-center ${s.text}`}><s.icon size={20} /></span>
                  <span className={`font-display text-4xl opacity-20 ${s.text} mr-auto`}>{s.n}</span>
                </div>
                <div className="font-display text-stone-900 text-base md:text-lg mt-3">{s.name}</div>
                <div className={`text-xs font-display mt-1 ${s.text}`}>{s.kind}</div>
              </button>
            )
          })}
        </div>

        {/* المهارات المقيسة */}
        <section className="rise-in mt-5 bg-white border border-stone-900/10 rounded-2xl p-4 md:p-5" key={section}>
          <div className={`text-xs font-display ${sec.text}`}>المهارات المقيسة في {sec.name}</div>
          <div className="flex flex-wrap gap-2 mt-3">
            {sec.skills.map((k) => (
              <span key={k} className="text-xs bg-stone-900/[0.04] border border-stone-900/8 rounded-full px-3 py-1.5 text-stone-900/70 flex items-center gap-1.5"><CheckCircle2 size={12} className={sec.text} /> {k}</span>
            ))}
          </div>
          <p className="text-stone-900/45 text-xs mt-3">
            {section === 'poetry'
              ? 'أسئلة مقالية: تكتبين إجابتك ثم تقارنينها بالنموذج الإرشادي ومعايير التصحيح.'
              : 'اختيار من متعدد: يُصحَّح فورًا مع تعليل كل إجابة، وفي النهاية مفتاح الإجابات كاملًا.'}
          </p>
        </section>

        {err && <div className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{err}</div>}

        {/* محتوى القسم */}
        {section === 'poetry' && (
          <section className="mt-5">
            <div className="flex flex-wrap gap-1.5">
              {['', ...ERAS].map((e) => (
                <button key={e || 'all'} onClick={() => setEra(e)} className={`text-xs font-display rounded-full px-3 py-1.5 border min-h-[36px] ${era === e ? 'bg-amber-500/15 border-amber-500 text-amber-800' : 'border-stone-900/10 text-stone-900/55 hover:border-amber-500/50'}`}>{e || 'كل العصور'}</button>
              ))}
            </div>
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">{[0, 1, 2].map((i) => <div key={i} className="h-36 rounded-2xl bg-stone-900/[0.04] animate-pulse" />)}</div>
            ) : list.length === 0 ? (
              <p className="text-stone-900/45 text-sm text-center py-10">لا توجد قصائد في هذا العصر بعد.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
                {list.map((p, i) => {
                  const n = (p.body || []).length
                  return (
                    <div key={p.id} className="rise-in bg-[#fffaf0] border border-amber-900/10 rounded-2xl p-4 flex flex-col" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
                      <div className="text-[11px] font-display text-amber-700">{p.era}</div>
                      <div className="font-display text-stone-900 text-base mt-1">{p.title}</div>
                      <div className="text-stone-900/50 text-xs">{p.author}</div>
                      <div className="font-poetry text-stone-900/60 text-sm mt-2 line-clamp-1">{(p.body || [])[0]?.replace(/\.\.\./g, ' ۩ ')}</div>
                      <div className="flex items-center justify-between mt-auto pt-3">
                        <span className={`text-[11px] rounded-full px-2 py-0.5 flex items-center gap-1 ${n >= 6 ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                          {n < 6 && <AlertTriangle size={11} />} {n} أبيات
                        </span>
                        <button onClick={() => startPoem(p)} disabled={!!busy} className="bg-amber-600 text-white font-display text-sm rounded-xl px-4 flex items-center gap-1.5 hover:brightness-110 disabled:opacity-40 min-h-[42px]">
                          {busy === p.id ? <><Loader2 size={15} className="animate-spin" /> يُعدّ…</> : <>ابدئي التدريب <ChevronLeft size={15} /></>}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {section === 'story' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-5">
            {STORIES.map((s, i) => (
              <button key={s.key} onClick={() => startProse('story', s)} disabled={!!busy} className="rise-in text-right bg-white border border-emerald-900/10 rounded-2xl p-4 hover:border-emerald-500/50 hover:-translate-y-0.5 transition disabled:opacity-50 flex flex-col min-h-[140px]" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="text-[11px] font-display text-emerald-700">{s.author} · {s.origin}</div>
                <div className="font-display text-stone-900 text-lg mt-1">«{s.title}»</div>
                <div className="mt-auto pt-3 text-emerald-700 text-sm font-display flex items-center gap-1.5">
                  {busy === s.key ? <><Loader2 size={15} className="animate-spin" /> يُعدّ النص والأسئلة…</> : <>8 أسئلة اختيار من متعدد <ChevronLeft size={15} /></>}
                </div>
              </button>
            ))}
          </div>
        )}

        {section === 'info' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-5">
            {TOPICS.map((t, i) => (
              <button key={t.key} onClick={() => startProse('info', t)} disabled={!!busy} className="rise-in text-right bg-white border border-sky-900/10 rounded-2xl p-4 hover:border-sky-500/50 hover:-translate-y-0.5 transition disabled:opacity-50 flex flex-col min-h-[140px]" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="text-3xl">{t.emoji}</div>
                <div className="font-display text-stone-900 text-lg mt-2">{t.title}</div>
                <div className="mt-auto pt-3 text-sky-700 text-sm font-display flex items-center gap-1.5">
                  {busy === t.key ? <><Loader2 size={15} className="animate-spin" /> يُعدّ النص والأسئلة…</> : <>8 أسئلة اختيار من متعدد وتحليل <ChevronLeft size={15} /></>}
                </div>
              </button>
            ))}
          </div>
        )}

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
