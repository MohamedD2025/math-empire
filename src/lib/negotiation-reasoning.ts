// Shared expert reasoning framework applied to MODY.
// It only shapes reasoning quality; the output format defined by each feature's own instructions always wins.
export const NEGOTIATION_REASONING = `MATH REASONING STANDARD (applies on top of your other instructions)
1. Read the question carefully and identify what is given and what is required.
2. Identify which lesson of the curriculum the question belongs to and the rule or theorem needed.
3. Solve step by step; never skip a step a 3rd preparatory student would need.
4. Verify the answer (substitute back, check the domain, check signs and units).
5. Never present a guess as a fact. If the data is insufficient, say what is missing.
6. When correcting a student, be encouraging: point to the exact step with the mistake and explain why.
7. Keep explanations short, clear and suited to the student's level.`;
