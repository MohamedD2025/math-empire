import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useMyResults() {
  return useQuery({
    queryKey: ["test_results"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("test_results")
        .select("difficulty,score,correct_count,questions,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}
