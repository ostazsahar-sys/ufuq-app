import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, Mic, Square, Send, Loader2, Volume2, VolumeX, BookOpen, X } from 'lucide-react'
import { ai } from '../lib/ai'
import { db } from '../lib/db'
import { audio } from '../lib/audio'
import { FAHIM } from '../badges'
import { gradeLabel } from '../levels'

const GREETING = 'أهلًا بكِ! أنا فاهم 🦉 اضغطي على المايكروفون وتحدثي معي بصوتك: اسأليني عن استعارة حيّرتك، أو إعراب كلمة، أو معنى بيت — وسأجيبك صوتيًا بشرح وأمثلة.'
const SUGGESTIONS = [
  'لماذا تكون الاستعارة مكنية وليست تصريحية؟',
  'ما الفرق بين التشبيه البليغ والاستعارة؟',
  'كيف أعرب اسم الشرط «مَن»؟',
  'كيف أكتب نقدًا أدبيًا جيدًا لقصيدة؟',
]

export default function TalkFahim({ profile }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [context, setContext] = useState(location.state?.context || null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const [speakingId, setSpeakingId] = useState(null)
  const [err, setErr] = useState('')
  const recRef = useRef(null)
  const playerRef = useRef(null)
  const endRef = useRef(null)
  const firstName = (profile?.name || '').trim().split(/\s+/)[0] || 'الطالبة'

  useEffect(() => {
    db.select('fahim_chat', {}, { order: 'createdAt', limit: 200 }).then(setMessages).catch(() => {})
    return () => {
      try { recRef.current?.cancel() } catch {}
      try { playerRef.current?.pause() } catch {}
    }
  }, [])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, sending])

  const system = [
    `أنت «فاهم»، مساعد ذكي على هيئة بومة حكيمة مرحة في تطبيق أُفُق لتحليل النصوص العربية، تحاور الطالبة ${firstName} (${gradeLabel(profile?.grade)}) في مدرسة الزوراء ح3.`,
    'تخصصك: النحو والإعراب، البلاغة (التشبيه، الاستعارة المكنية والتصريحية، الكناية، المحسنات)، النقد الأدبي، العصور الأدبية، وفهم النصوص.',
    'ردودك ستُقرأ بصوت عالٍ: اكتبي بالفصحى المبسطة، 3-6 جمل قصيرة، بلا رموز أو نقاط تعداد أو تنسيق، مع مثال توضيحي واحد على الأقل من الشعر أو الحياة.',
    'اشرحي خطوة خطوة، وتحققي من الفهم بسؤال قصير في النهاية أحيانًا. شجّعي الطالبة بلطف. إن كان السؤال خارج اللغة العربية فأعيديها بلطف إلى المذاكرة.',
    context ? `الطالبة تذاكر الآن هذا النص: «${context.title}»${context.author ? ` — ${context.author}` : ''}:\n${context.excerpt}` : '',
  ].filter(Boolean).join('\n')

  function speak(msg, el) {
    const player = el || new Audio()
    try { playerRef.current?.pause() } catch {}
    playerRef.current = player
    setSpeakingId(msg.id || msg.createdAt)
    ;(async () => {
      try {
        let url = msg.audioUrl
        if (!url) {
          url = (await audio.speak(msg.content, { voice: 'hamida' })).url
          if (msg.id) db.update('fahim_chat', msg.id, { audioUrl: url }).catch(() => {})
          setMessages((p) => p.map((m) => (m === msg || (m.id && m.id === msg.id) ? { ...m, audioUrl: url } : m)))
        }
        if (playerRef.current !== player) return
        player.src = url
        player.onended = () => setSpeakingId(null)
        await player.play()
      } catch {
        setSpeakingId(null)
      }
    })()
  }

  function stopSpeaking() {
    try { playerRef.current?.pause() } catch {}
    playerRef.current = null
    setSpeakingId(null)
  }

  async function send(textArg, playerEl) {
    const text = (textArg ?? input).trim()
    if (!text || sending) return
    setInput('')
    setErr('')
    setSending(true)
    const player = playerEl || (voiceOn ? new Audio() : null) // يُنشأ قبل الانتظار لأجل iOS
    const userMsg = { role: 'user', content: text, createdAt: Date.now() }
    const withUser = [...messages, userMsg]
    setMessages(withUser)
    try {
      const saved = await db.insert('fahim_chat', userMsg).catch(() => userMsg)
      const reply = await ai.chat({
        system,
        messages: withUser.slice(-30).map((m) => ({ role: m.role, content: m.content })),
      })
      const asst = { role: 'assistant', content: (reply.text || '').trim(), createdAt: Date.now() }
      const savedAsst = await db.insert('fahim_chat', asst).catch(() => asst)
      const asstRow = { ...asst, id: savedAsst?.id }
      setMessages([...messages, { ...userMsg, id: saved?.id }, asstRow])
      if (voiceOn && player) speak(asstRow, player)
    } catch {
      setErr('تعذّر على فاهم الرد الآن — حاولي مرة أخرى.')
    } finally {
      setSending(false)
    }
  }

  async function toggleMic() {
    if (transcribing || sending) return
    if (!recording) {
      stopSpeaking()
      setErr('')
      try {
        recRef.current = await audio.record()
        setRecording(true)
      } catch {
        setErr('لم أتمكن من فتح المايكروفون — اسمحي للتطبيق باستخدامه من إعدادات المتصفح، أو اكتبي سؤالك.')
      }
      return
    }
    // إيقاف التسجيل: نُنشئ مشغل الصوت داخل الضغطة ليعمل الرد الصوتي على iOS
    const player = voiceOn ? new Audio() : null
    setRecording(false)
    setTranscribing(true)
    try {
      const { text } = await recRef.current.stop()
      recRef.current = null
      setTranscribing(false)
      if (!text?.trim()) { setErr('لم أسمع كلامًا واضحًا — حاولي مجددًا وتحدثي قريبًا من الهاتف.'); return }
      await send(text, player)
    } catch {
      setTranscribing(false)
      setErr('تعذّر تحويل صوتك إلى نص — حاولي مرة أخرى.')
    }
  }

  const displayed = messages.length === 0 ? [{ role: 'assistant', content: GREETING, createdAt: 0, greeting: true }] : messages
  const mood = sending || transcribing ? 'think' : speakingId ? 'happy' : 'idle'

  return (
    <div className="h-full flex flex-col bg-gradient-to-b from-[#f3faf6] to-white" dir="rtl">
      {/* الرأس */}
      <header className="shrink-0 bg-white/90 backdrop-blur border-b border-stone-900/8 pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-3xl mx-auto px-3 md:px-6 py-2.5 flex items-center gap-2">
          <button onClick={() => navigate(-1)} aria-label="رجوع" className="w-11 h-11 rounded-full flex items-center justify-center text-stone-900/60 hover:bg-stone-900/5 transition"><ChevronRight size={20} /></button>
          <div className="w-11 h-11 rounded-full bg-secondary/10 border border-secondary/30 overflow-hidden">
            <img src={FAHIM[mood]} alt="فاهم" className={`w-full h-full object-contain ${mood === 'happy' ? 'fahim-hop' : 'fahim-float'}`} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display text-stone-900 text-base">تحدثي مع فاهم</div>
            <div className="text-[11px] text-secondary">{recording ? 'أستمع إليكِ…' : transcribing ? 'أفهم كلامك…' : sending ? 'يفكّر…' : speakingId ? 'يتحدث الآن' : 'مُحاور صوتي ذكي'}</div>
          </div>
          <button
            onClick={() => { if (voiceOn) stopSpeaking(); setVoiceOn(!voiceOn) }}
            className={`h-11 px-3 rounded-full border flex items-center gap-1.5 text-xs font-display transition ${voiceOn ? 'border-secondary/40 text-secondary bg-secondary/10' : 'border-stone-900/15 text-stone-900/50'}`}
          >
            {voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />} {voiceOn ? 'رد صوتي' : 'نصي فقط'}
          </button>
        </div>
        {context && (
          <div className="max-w-3xl mx-auto px-4 md:px-6 pb-2.5">
            <div className="flex items-center gap-2 bg-primary/10 border border-primary/25 rounded-full pr-3 pl-1 py-1 text-xs text-primary w-fit max-w-full">
              <BookOpen size={13} className="shrink-0" />
              <span className="truncate font-display">نذاكر: {context.title}</span>
              <button onClick={() => setContext(null)} aria-label="إزالة النص" className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-primary/15"><X size={13} /></button>
            </div>
          </div>
        )}
      </header>

      {/* المحادثة */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 md:px-6 py-5 space-y-3">
          {displayed.map((m, i) => {
            const mine = m.role === 'user'
            const id = m.id || m.createdAt
            return (
              <div key={id || i} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[85%] md:max-w-[75%] rounded-3xl px-4 py-3 text-[15px] leading-relaxed shadow-sm ${mine ? 'bg-primary text-white rounded-br-md' : 'bg-white border border-secondary/20 text-stone-900 rounded-bl-md'}`}>
                  {!mine && <div className="text-[10px] font-display text-secondary mb-1">فاهم 🦉</div>}
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  {!mine && !m.greeting && (
                    <button
                      onClick={() => (speakingId === id ? stopSpeaking() : speak(m))}
                      className="mt-2 flex items-center gap-1.5 text-[11px] font-display text-secondary/80 hover:text-secondary min-h-[32px]"
                    >
                      {speakingId === id ? <><Square size={12} /> إيقاف</> : <><Volume2 size={13} /> استمعي للرد</>}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          {sending && (
            <div className="flex justify-end">
              <div className="bg-white border border-secondary/20 rounded-3xl px-4 py-3 text-secondary text-sm flex items-center gap-2"><Loader2 size={15} className="animate-spin" /> فاهم يفكّر…</div>
            </div>
          )}
          {messages.length === 0 && (
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="text-right text-sm bg-white border border-stone-900/10 rounded-2xl px-3.5 py-3 hover:border-secondary/50 transition min-h-[44px]">{s}</button>
              ))}
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* الإدخال */}
      <div className="shrink-0 border-t border-stone-900/8 bg-white pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)]">
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-3">
          {err && <div className="text-red-700 text-xs mb-2">{err}</div>}
          {recording && (
            <div className="flex items-center justify-center gap-1 h-8 mb-2">
              {Array.from({ length: 18 }).map((_, i) => (
                <span key={i} className="w-1 h-full rounded-full bg-rose-500 voice-bar" style={{ animationDelay: `${(i % 6) * 0.1}s` }} />
              ))}
              <span className="text-rose-600 text-xs font-display mr-2">أستمع… اضغطي مرة أخرى للإرسال</span>
            </div>
          )}
          <div className="flex items-end gap-2">
            {audio.isSupported && (
              <button
                onClick={toggleMic}
                disabled={transcribing || sending}
                aria-label={recording ? 'إيقاف التسجيل وإرسال' : 'تحدثي بصوتك'}
                className={`shrink-0 w-14 h-14 rounded-full flex items-center justify-center transition disabled:opacity-50 ${recording ? 'bg-rose-500 text-white shadow-[0_0_0_6px_rgba(244,63,94,0.2)]' : 'bg-secondary text-white hover:brightness-110'}`}
              >
                {transcribing ? <Loader2 className="animate-spin" size={22} /> : recording ? <Square size={20} /> : <Mic size={24} />}
              </button>
            )}
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              rows={1}
              placeholder="أو اكتبي سؤالك لفاهم…"
              className="flex-1 resize-none bg-stone-900/[0.04] border border-stone-900/10 rounded-3xl px-4 py-3.5 text-[15px] outline-none focus:border-secondary/50 max-h-32"
            />
            <button onClick={() => send()} disabled={!input.trim() || sending} aria-label="إرسال" className="shrink-0 w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center disabled:opacity-30 hover:brightness-110 transition">
              <Send size={19} className="-scale-x-100" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
