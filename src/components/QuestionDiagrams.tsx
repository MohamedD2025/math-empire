import { QuestionDiagramSchema } from "@/lib/question-diagrams";

export function QuestionDiagrams({ diagrams }: { diagrams?: unknown }) {
  if (!Array.isArray(diagrams)) return null;
  return (
    <div className="space-y-3">
      {diagrams.map((value, i) => {
        const result = QuestionDiagramSchema.safeParse(value);
        if (!result.success) return null;
        return (
          <figure key={i} className="mt-3">
            <img
              src={result.data.image}
              alt={result.data.alt}
              loading="lazy"
              decoding="async"
              className="mx-auto block h-auto max-h-96 max-w-full rounded-md"
            />
          </figure>
        );
      })}
    </div>
  );
}
