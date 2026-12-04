import { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import { TIPS, tipIndexFor } from "@/lib/tips";

export function TipOfTheDay() {
  const [index, setIndex] = useState(() => tipIndexFor(new Date()));

  useEffect(() => {
    setIndex(tipIndexFor(new Date()));
    const id = window.setInterval(() => setIndex(tipIndexFor(new Date())), 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section aria-label="معلومة رياضية اليوم" className="border-b border-border/70 bg-card/60">
      <div className="ml-auto flex w-fit max-w-5xl items-start gap-3 px-5 py-3 sm:items-center">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" aria-hidden />
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="font-display text-xs font-semibold uppercase tracking-widest text-primary">
            معلومة رياضية اليوم
          </span>
          <p className="text-sm leading-relaxed text-foreground" dir="rtl">
            {TIPS[index]}
          </p>
        </div>
      </div>
    </section>
  );
}
