import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isAllowedPushEndpoint } from "./push-endpoint";

const SUBSCRIPTIONS_KEY = "math_empire_push_subscriptions";
const PushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .url()
    .max(2048)
    .refine(isAllowedPushEndpoint, "Invalid push endpoint"),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(40).max(128),
    auth: z.string().min(16).max(64),
  }),
});

type StoredPushSubscription = z.infer<typeof PushSubscriptionSchema> & {
  addedAt: string;
};

function isStoredSubscription(value: unknown): value is StoredPushSubscription {
  const parsed = PushSubscriptionSchema.safeParse(value);
  return parsed.success;
}

async function getAdminUser(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data.user) throw new Error("تعذّر تحديث إعدادات الإشعارات.");
  return { supabaseAdmin, user: data.user };
}

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ subscription: PushSubscriptionSchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin, user } = await getAdminUser(context.userId);
    const metadata = (user.app_metadata ?? {}) as Record<string, unknown>;
    const current = Array.isArray(metadata[SUBSCRIPTIONS_KEY])
      ? metadata[SUBSCRIPTIONS_KEY].filter(isStoredSubscription)
      : [];
    const nextSubscription: StoredPushSubscription = {
      ...data.subscription,
      addedAt: new Date().toISOString(),
    };
    const subscriptions = [
      ...current.filter((item) => item.endpoint !== nextSubscription.endpoint),
      nextSubscription,
    ].slice(-5);

    const { error } = await supabaseAdmin.auth.admin.updateUserById(context.userId, {
      app_metadata: { ...metadata, [SUBSCRIPTIONS_KEY]: subscriptions },
    });
    if (error) throw new Error("تعذّر حفظ اشتراك الإشعارات على هذا الجهاز.");
    return { ok: true as const, deviceCount: subscriptions.length };
  });

export const removePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        endpoint: z
          .string()
          .url()
          .max(2048)
          .refine(isAllowedPushEndpoint, "Invalid push endpoint"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin, user } = await getAdminUser(context.userId);
    const metadata = (user.app_metadata ?? {}) as Record<string, unknown>;
    const current = Array.isArray(metadata[SUBSCRIPTIONS_KEY])
      ? metadata[SUBSCRIPTIONS_KEY].filter(isStoredSubscription)
      : [];
    const subscriptions = current.filter((item) => item.endpoint !== data.endpoint);

    const { error } = await supabaseAdmin.auth.admin.updateUserById(context.userId, {
      app_metadata: { ...metadata, [SUBSCRIPTIONS_KEY]: subscriptions },
    });
    if (error) throw new Error("تعذّر إيقاف إشعارات هذا الجهاز.");
    return { ok: true as const };
  });
