export default function FooterCredit({ className = '' }) {
  return (
    <div className={`w-full text-center py-4 ${className}`}>
      <div className="inline-flex items-center gap-2 text-[11px] md:text-xs text-primary/60 font-display tracking-wide">
        <span className="h-px w-6 bg-primary/30" />
        إعداد: أ. سحر الأستاذ – مدرسة الزوراء ح3
        <span className="h-px w-6 bg-primary/30" />
      </div>
    </div>
  )
}
