import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button, Snackbar } from "@mui/material";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import AuthService from "../../services/AuthService";
import { linkOf, refreshPush, savePushToken } from "../../utils/push";

/** Phone notifications in the native apps: keeps this phone registered, and opens what was tapped. */
const PushHandler: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [shown, setShown] = React.useState<{ text: string; link: string } | null>(null);
  // Read through refs so the listeners are added once.
  const nav = React.useRef(navigate);
  nav.current = navigate;
  const path = React.useRef(pathname);
  path.current = pathname;

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("PushNotifications")) return undefined;
    let cancelled = false;
    const handles: PluginListenerHandle[] = [];
    const add = async (promise: Promise<PluginListenerHandle>) => {
      const handle = await promise;
      if (cancelled) handle.remove();
      else handles.push(handle);
    };
    (async () => {
      await add(PushNotifications.addListener("registration", ({ value }) => {
        savePushToken(value).catch((error) => console.error("Couldn't save the push token:", error));
      }));
      await add(PushNotifications.addListener("registrationError", ({ error }) => console.error("Push registration failed:", error)));
      await add(PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
        const link = linkOf(notification.data);
        if (link) nav.current(link);
      }));
      // The app is open: the phone shows nothing, so show it here. Not on the
      // match's own page, where it's already on screen.
      await add(PushNotifications.addListener("pushNotificationReceived", (n) => {
        const link = linkOf(n.data);
        if (link && link === path.current) return;
        setShown({ text: [n.title, n.body].filter(Boolean).join(" · "), link });
      }));
      if (!cancelled) await refreshPush();
    })().catch((error) => console.error("Push setup failed:", error));

    let user = AuthService.getUser()?.id;
    const unsubscribe = AuthService.subscribe(() => {
      const next = AuthService.getUser()?.id;
      if (next && next !== user) void refreshPush();
      user = next;
    });
    return () => {
      cancelled = true;
      unsubscribe();
      handles.forEach((h) => h.remove());
    };
  }, []);

  return (
    <Snackbar
      open={Boolean(shown)}
      autoHideDuration={6000}
      onClose={(_, reason) => reason !== "clickaway" && setShown(null)}
      anchorOrigin={{ vertical: "top", horizontal: "center" }}
      sx={{ top: "calc(env(safe-area-inset-top, 0px) + 12px) !important" }}
      message={shown?.text}
      action={
        shown?.link ? (
          <Button
            size="small"
            onClick={() => {
              setShown(null);
              navigate(shown.link);
            }}
            sx={{ color: "#F1D68A", fontWeight: 900, textTransform: "none" }}
          >
            Open
          </Button>
        ) : undefined
      }
    />
  );
};

export default PushHandler;
