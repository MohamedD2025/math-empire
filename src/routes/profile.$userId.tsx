import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "@/components/ProfileView";

export const Route = createFileRoute("/profile/$userId")({
  head: () => ({
    meta: [
      { title: "ملف الطالب | Math Empire" },
      { name: "description", content: "الملف الشخصي العام لطالب في Math Empire." },
      { property: "og:title", content: "ملف الطالب | Math Empire" },
      {
        property: "og:description",
        content: "نقاط الطالب وترتيبه وإحصائيات إجاباته في Math Empire.",
      },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ProfilePublic,
});

function ProfilePublic() {
  const { userId } = Route.useParams();
  return <ProfileView userId={userId} />;
}
