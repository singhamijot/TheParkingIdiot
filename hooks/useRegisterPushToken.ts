import { useEffect } from "react";

import { registerForPushNotificationsAndSync } from "@/lib/registerPushNotifications";
import { supabase } from "@/lib/supabase";

/**
 * Registers for Expo push when a Supabase session exists so report alerts can reach this device.
 */
export function useRegisterPushToken() {
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled || !session?.user?.id) return;
      await registerForPushNotificationsAndSync(session.user.id);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.id) {
        void registerForPushNotificationsAndSync(session.user.id);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);
}
