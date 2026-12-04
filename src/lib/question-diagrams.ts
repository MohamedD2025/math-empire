import { z } from "zod";

export const QuestionDiagramSchema = z.object({
  image: z
    .string()
    .max(3_000_000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/),
  alt: z.string().trim().min(1).max(500),
});
export type QuestionDiagram = z.infer<typeof QuestionDiagramSchema>;

export const DiagramRegionSchema = z
  .object({
    x: z.number().min(0).max(1000),
    y: z.number().min(0).max(1000),
    width: z.number().positive().max(1000),
    height: z.number().positive().max(1000),
    alt: z.string().trim().min(1).max(500),
  })
  .refine((r) => r.x + r.width <= 1000 && r.y + r.height <= 1000, "Diagram outside page");
export type DiagramRegion = z.infer<typeof DiagramRegionSchema>;
