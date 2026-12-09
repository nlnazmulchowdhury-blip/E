// লগইন পেজের স্কেলেটন — AuthShell-এর হিরো প্যানেল ও ফর্ম শিটের আকৃতি
// ধরে রাখা হয়, যাতে ফর্ম লোড হওয়ার আগেই লেআউট স্থির থাকে।
export default function LoginLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl items-center justify-center px-4 py-6 sm:py-12">
      <div
        className="grid w-full max-w-5xl animate-pulse overflow-hidden rounded-[28px] border border-border/70 bg-card shadow-[0_30px_70px_-40px_rgba(26,43,74,0.45)] md:grid-cols-[0.95fr_1fr]"
        role="status"
        aria-busy="true"
        aria-label="লোড হচ্ছে"
      >
        {/* Hero panel */}
        <div className="relative isolate h-48 overflow-hidden bg-[#fbe6d8] sm:h-60 md:h-auto md:min-h-[540px]">
          <div className="absolute inset-0 bg-gradient-to-b from-[#fbe6d8] via-[#fbe6d8]/45 to-transparent" />
          <div className="relative flex h-full flex-col justify-between p-6 sm:p-8 md:p-10">
            <div className="hidden h-9 w-28 rounded bg-[#e9cbb5] md:block" />
          </div>
        </div>

        {/* Form panel */}
        <div className="relative -mt-7 space-y-4 rounded-t-[28px] bg-card px-5 pb-8 pt-7 shadow-[0_-12px_30px_-24px_rgba(26,43,74,0.45)] sm:px-8 md:mt-0 md:flex md:flex-col md:justify-center md:rounded-none md:px-10 md:py-12 md:shadow-none">
          <div className="h-6 w-40 rounded bg-muted" />
          <div className="h-12 w-full rounded-full bg-muted" />
          <div className="h-12 w-full rounded-full bg-muted" />
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-4 w-24 rounded bg-muted" />
          </div>
          <div className="h-12 w-full rounded-full bg-muted" />
          <div className="mx-auto h-4 w-48 rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}
