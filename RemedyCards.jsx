import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Sprout, Stamp } from 'lucide-react'
import { auth } from '../lib/auth'
import { useLiveShared } from '../lib/useLive'
import { ALERTS, STATUS, hessaLine } from '../support'

function HessaAvatar() {
  return (
    <div className="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-100 to-amber-100 border border-emerald-300/60 flex items-center justify-center text-2xl shadow-sm">🌸</div>
  )
}

/** بطاقة حصة بعد التدريب مباشرة — توجيه لطيف إلى الخطة العلاجية */
export function HessaNotice({ alerts }) {
  const navigate = useNavigate()
  if (!alerts?.length) return null
  return (
    <section className="rise-in mt-8 text-right rounded-3xl border border-emerald-300/60 bg-gradient-to-b from-emerald-50 to-white p-4 md:p-5">
      <div className="flex items-start gap-3">
        <HessaAvatar />
        <div className="flex-1 min-w-0">
          <div className="font-display text-emerald-800 text-sm">المرشدة حصة</div>
          <p className="text-stone-900/75 text-sm leading-relaxed mt-1">{hessaLine(alerts[0].skill)}</p>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {alerts.map((a) => (
          <button key={a.id} onClick={() => navigate(`/remedy/${a.id}`)} className="w-full flex items-center gap-3 bg-white border border-emerald-200 rounded-2xl px-4 py-3 text-right hover:border-emerald-400 hover:-translate-y-0.5 transition min-h-[56px]">
            <Sprout size={18} className="text-emerald-600 shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-stone-900 text-sm truncate">{a.skill}</span>
              <span className="block text-[11px] text-stone-900/45">{a.area} · نتيجتك {a.percent}% (المطلوب 60%)</span>
            </span>
            <span className="text-emerald-700 text-xs font-display shrink-0 flex items-center gap-1">بطاقتي العلاجية <ChevronLeft size={14} /></span>
          </button>
        ))}
      </div>
    </section>
  )
}

/** قائمة البطاقات العلاجية للطالبة — mode: 'pending' (الرئيسية) أو 'all' (جواز المعرفة) */
export default function RemedyCards({ mode = 'pending' }) {
  const navigate = useNavigate()
  const me = auth.getCurrentUser()
  const { data } = useLiveShared(ALERTS, { filters: { studentId: me?.id || '-' }, order: '-lastFailAt' })
  if (!me || auth.isAppOwner()) return null
  const rows = (data || []).filter((r) => (mode === 'all' ? true : r.status !== 'resolved'))
  if (!rows.length) return null
  const mastered = (data || []).filter((r) => r.status === 'resolved').length

  if (mode === 'all') {
    return (
      <section className="rise-in mt-6 bg-white border border-stone-900/10 rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-stone-900 text-base flex items-center gap-2"><Stamp size={17} className="text-emerald-600" /> جواز المعرفة — المهارات العلاجية</h2>
          <span className="text-xs text-stone-900/50">{mastered} / {(data || []).length} أُتقنت</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-4">
          {rows.map((r) => {
            const done = r.status === 'resolved'
            return (
              <button key={r.id} onClick={() => navigate(`/remedy/${r.id}`)} className={`text-right rounded-2xl border p-3.5 transition hover:-translate-y-0.5 min-h-[72px] ${done ? 'border-emerald-300 bg-emerald-50/60' : 'border-dashed border-amber-300 bg-amber-50/40'}`}>
                <div className="flex items-start gap-2">
                  <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-lg ${done ? 'bg-emerald-100 border-2 border-emerald-500 stamp-in' : 'bg-white border border-amber-300'}`}>{done ? '✓' : '🌱'}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-display text-sm text-stone-900 truncate">{r.skill}</span>
                    <span className="block text-[11px] text-stone-900/45">{r.area}</span>
                    <span className={`inline-block mt-1.5 text-[10px] font-display border rounded-full px-2 py-0.5 ${STATUS[r.status]?.cls || STATUS.open.cls}`}>
                      {done ? `أُتقنت بنسبة ${r.remedyBest}%` : STATUS[r.status]?.label}
                    </span>
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    )
  }

  return (
    <section className="rise-in mt-6 rounded-3xl border border-emerald-300/60 bg-gradient-to-l from-emerald-50 to-white p-4 md:p-5">
      <div className="flex items-start gap-3">
        <HessaAvatar />
        <div className="flex-1 min-w-0">
          <div className="font-display text-emerald-800 text-sm">بطاقاتك العلاجية من حصة ({rows.length})</div>
          <p className="text-stone-900/60 text-xs md:text-sm mt-0.5 leading-relaxed">خطوات قصيرة تعيدكِ إلى القمة — أنهيها لتُختم المهارة في جواز معرفتك.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
        {rows.slice(0, 4).map((r) => (
          <button key={r.id} onClick={() => navigate(`/remedy/${r.id}`)} className="flex items-center gap-3 bg-white border border-emerald-200 rounded-2xl px-4 py-3 text-right hover:border-emerald-400 transition min-h-[56px]">
            <Sprout size={17} className="text-emerald-600 shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block font-display text-stone-900 text-sm truncate">{r.skill}</span>
              <span className="block text-[11px] text-stone-900/45">{r.area}</span>
            </span>
            <span className={`text-[10px] font-display border rounded-full px-2 py-0.5 shrink-0 ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
