import React from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { ListSubheader } from "@mui/material";
import { useTranslation } from "react-i18next";

/**
 * "Version 1.1.44" as the last line of the account menu. Android and iPhone
 * only, read from the installed app, so it needs no change for a release. The
 * website has no version: visitors always get the newest one.
 */
const AppVersion: React.FC = () => {
  const { t } = useTranslation();
  const [version, setVersion] = React.useState("");

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let gone = false;
    CapacitorApp.getInfo()
      .then((info) => {
        if (!gone) setVersion(info.version);
      })
      .catch(() => undefined); // no line is better than a wrong one
    return () => {
      gone = true;
    };
  }, []);

  if (!version) return null;
  return (
    <ListSubheader
      disableSticky
      sx={{
        px: 2,
        pt: 1,
        pb: 0.5,
        textAlign: "center",
        lineHeight: 1.4,
        fontWeight: 600,
        fontSize: "calc(12.5px * var(--app-font-scale, 1))",
        color: "#4c6a60",
        background: "transparent",
      }}
    >
      {t("Version {{version}}", { version })}
    </ListSubheader>
  );
};

export default AppVersion;
