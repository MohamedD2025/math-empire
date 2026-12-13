import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

type TeacherCollapsibleSectionProps = {
  title: string;
  description?: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  tone?: "primary" | "danger";
  children: ReactNode;
};

export function TeacherCollapsibleSection({
  title,
  description,
  badge,
  defaultOpen = false,
  tone = "primary",
  children,
}: TeacherCollapsibleSectionProps) {
  return (
    <details className="panel mt-8 overflow-hidden group" defaultOpen={defaultOpen}>
      <summary className="flex cursor-pointer list-none select-none items-center justify-between gap-4 p-5 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <h2 className={`font-display text-lg font-semibold ${tone === "danger" ? "text-destructive" : "text-primary"}`}>
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <div className="ms-auto inline-flex shrink-0 items-center gap-2 text-muted-foreground">
          {badge ? (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {badge}
            </span>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            className="h-5 w-5 transition-transform duration-200 group-open:rotate-180"
          />
        </div>
      </summary>
      <div className="border-t border-border p-5 sm:p-6">{children}</div>
    </details>
  );
}
