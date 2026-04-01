import { ComicStudio } from "@/components/comic-studio";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/env";

export default function Home() {
  return (
    <ComicStudio
      authConfig={{
        supabaseUrl: getSupabaseUrl(),
        supabaseAnonKey: getSupabasePublishableKey(),
      }}
    />
  );
}
