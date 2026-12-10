import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { HARD_LABEL } from "@/lib/achievements";

export function useMyResults() {
  return useQuery({
    queryKey: ["test_results"],
    queryFn: async () => {
      // Keep the common history query lightweight. Only hard certificates need
      // the saved answer sequence, so fetch those question snapshots separately.
      const [results, hardResults] = await Promise.all([
        supabase
          .from("test_results")
          .select("id,difficulty,score,correct_count,created_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("test_results")
          .select("id,questions")
          .eq("difficulty", HARD_LABEL),
      ]);

      if (results.error) throw results.error;
      if (hardResults.error) throw hardResults.error;

      const hardSnapshots = new Map(
        (hardResults.data ?? []).map((row) => [row.id, row.questions]),
      );
      return (results.data ?? []).map((row) => ({
        ...row,
        ...(hardSnapshots.has(row.id) ? { questions: hardSnapshots.get(row.id) } : {}),
      }));
    },
  });
}
