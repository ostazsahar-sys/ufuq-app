// سجل التقدم الذاتي + البطاقة التحفيزية الرقمية + نافذة شريك الأسرة
import { useState } from 'react'
import { Heart, Send, Loader2 } from 'lucide-react'
import { db } from '../lib/db'
import { auth } from '../lib/auth'
import { useLiveShared } from '../lib/useLive'
import { DASH_GROUP } from '../activity'

export const FAMILY = 'family_notes'
const OPTS = { groupId: DASH_GROUP, visibleTo: 'creator-and-admin' }

function cardFor(idx) {
  if (idx == null) return { title: 'وسام البداية المضيئة 🌱', fahim: 'أول خطوة هي أجمل خطوة — أنجزي تدريبك الأول وسأكون معكِ.', hessa: 'كل حرف تقرئينه يقرّبكِ من الأفق.' }
  if (idx >= 90) return { title: 'وسام التميز والارتقاء الرفيع 🌟', fahim: 'أداؤكِ رفيع حقاً! حافظي على هذا الوهج.', hessa: 'أنتِ سفيرة للضاد، فخورة بكِ.' }
  if (idx >= 75) return { title: 'وسام الإتقان المتصاعد 🏅', fahim: 'تقدّم ثابت وجميل، خطوة أخرى نحو القمة.', hessa: 'راجعي مهارة واحدة كل يوم وسترين الفرق.' }
  if (idx >= 60) return { title: 'وسام المثابرة والمبادرة 💪', fahim: 'أنتِ على الطريق الصحيح، ثابري.', hessa: 'بطاقاتي العلاجية بانتظاركِ لتقوية ما تحتاجينه.' }
  return { title: 'وسام الشجاعة في التعلّم 🌱', fahim: 'لا بأس بالتعثر، فهو بداية الإتقان.', hessa: 'سنمشي معاً خطوة بخطوة، أنا هنا لأجلكِ.' }
}

export default function SelfRecord({ profile, index, attempts }) {
  const me = auth.getCurrentUser()
  const { data: notes } = useLiveShared(FAMILY, { filters: { studentId: me?.id || '-' }, order: '-at', limit: 20 })
  const [sender, setSender] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const card = cardFor(index)

  async function send() {
    if (!text.trim() || !me) return
    setBusy(true); setErr('')
    try {
      await db.insertShared(FAMILY, {
        studentId: me.id,
        name: (profile?.name || '').trim() || 'طالبة',
        grade: Number(profile?.grade) || null,
        sender: sender.trim() || 'الأسرة',
        text: text.trim(),
        at: new Date().toISOString(),
      }, undefined, OPTS)
      setText('')
    } catch (e) {
      setErr(e?.say || 'تعذّر إرسال الرسالة، حاولي مرة أخرى.')
    } finally { setBusy(false) }
  }

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* البطاقة التحفيزية الرقمية */}
      <section className="rise-in relative overflow-hidden rounded-3xl border-2 border-dashed border-primary/40 bg-gradient-to-br from-primary/10 via-white to-secondary/10 p-5">
        <div className="text-[11px] text-stone-900/45 font-display">مدرسة الزوراء ح 3 · بطاقة تحفيز رقمية</div>
        <div className="font-display text-xl text-stone-900 mt-1">{card.title}</div>
        <div className="flex items-end gap-4 mt-4">
          <div>
            <div className="text-4xl font-extrabold text-primary">{index != null ? `${index}%` : '—'}</div>
            <div className="text-[11px] text-stone-900/45">مؤشر الأداء العام</div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-secondary">{attempts}</div>
            <div className="text-[11px] text-stone-900/45">محاولة منجزة</div>
          </div>
        </div>
        <div className="w-full h-2.5 bg-stone-900/10 rounded-full overflow-hidden mt-3">
          <div className="h-full bg-gradient-to-l from-primary to-secondary transition-all" style={{ width: `${index || 0}%` }} />
        </div>
        <div className="mt-4 space-y-2 text-sm leading-relaxed">
          <div className="bg-white/80 rounded-xl px-3 py-2"><b className="text-secondary">فاهم:</b> {card.fahim}</div>
          <div className="bg-white/80 rounded-xl px-3 py-2"><b className="text-primary">حصة:</b> {card.hessa}</div>
        </div>
        <div className="mt-4 text-center font-display text-primary text-sm">✦ بالميثاق نبلغ الآفاق ✦</div>
      </section>

      {/* شريك الأسرة */}
      <section className="rise-in rounded-3xl border border-amber-300 bg-amber-50/70 p-5">
        <div className="flex items-center gap-2 font-display text-amber-900 text-base">
          <Heart size={16} /> شريك الأسرة
        </div>
        <p className="text-[12px] text-amber-900/60 mt-1 leading-relaxed">
          تطّلع الأسرة هنا على مؤشر أدائكِ، وتكتب لكِ رسالة تشجيع تُحفظ في سجلكِ وتراها معلمتكِ.
        </p>
        <div className="mt-3 space-y-2 max-h-56 overflow-y-auto">
          {(notes || []).length === 0 && <div className="text-[12px] text-amber-900/50">لا توجد رسائل بعد.</div>}
          {(notes || []).map((n) => (
            <div key={n.id} className="bg-white rounded-xl px-3 py-2 text-sm">
              <b className="text-amber-900">{n.sender}:</b> «{n.text}»
              <div className="text-[10px] text-stone-900/35 mt-0.5">{new Date(n.at).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' })}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
          <input value={sender} onChange={(e) => setSender(e.target.value)} placeholder="الصفة (والدتكِ / والدكِ)" className="sm:col-span-1 rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="رسالة تشجيع…" className="sm:col-span-2 rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm" />
        </div>
        {err && <div className="text-red-600 text-xs mt-2">{err}</div>}
        <button onClick={send} disabled={busy || !text.trim()} className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl bg-amber-600 text-white font-display py-2.5 min-h-[44px] disabled:opacity-50 hover:brightness-110">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} إرسال إلى السجل 💌
        </button>
      </section>
    </div>
  )
}

/** للمعلمة: آخر رسائل الأسر */
export function FamilyNotesPanel() {
  const { data } = useLiveShared(FAMILY, { order: '-at', limit: 30 })
  return (
    <section className="mt-6 rounded-3xl border border-amber-300 bg-amber-50/60 p-5">
      <div className="flex items-center gap-2 font-display text-amber-900 text-base mb-3"><Heart size={16} /> رسائل شركاء الأسرة</div>
      {(data || []).length === 0 ? (
        <div className="text-sm text-amber-900/50">لم تصل رسائل من الأسر بعد.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {data.map((n) => (
            <div key={n.id} className="bg-white rounded-xl px-3 py-2 text-sm">
              <div className="text-[11px] text-stone-900/45">{n.name} · صف {n.grade} · {new Date(n.at).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' })}</div>
              <b className="text-amber-900">{n.sender}:</b> «{n.text}»
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
