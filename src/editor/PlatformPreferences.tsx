import { useEffect, useState } from "react";
import { Sun, Moon, Settings2 } from "lucide-react";
import { Dialog } from "./Dialogs";
import { Select } from "./Fields";
import {
  platformPreferences,
  FONT_SCALES,
  READING_LEVELS,
} from "../shared/platform.mjs";
export function usePlatformPreferences(api: any, enabled: boolean) {
  const [preferences, set] = useState(platformPreferences()),
    [systemDark, setSystemDark] = useState(
      matchMedia("(prefers-color-scheme: dark)").matches,
    );
  useEffect(() => {
    if (!enabled) return;
    api("/preferences")
      .then((p: any) => set(platformPreferences(p)))
      .catch(() => {});
    const m = matchMedia("(prefers-color-scheme: dark)"),
      update = () => setSystemDark(m.matches);
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, [api, enabled]);
  const theme =
    preferences.theme === "system"
      ? systemDark
        ? "dark"
        : "light"
      : preferences.theme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  const change = async (p: any) => {
    const next = platformPreferences({ ...preferences, ...p });
    set(next);
    await api("/preferences", { method: "PUT", body: JSON.stringify(next) });
  };
  return {
    preferences,
    theme,
    change,
    fontScale: (FONT_SCALES as any)[preferences.fontSize],
  };
}
export function PlatformSettings({
  value,
}: {
  value: ReturnType<typeof usePlatformPreferences>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="icon-button"
        aria-label={value.theme === "dark" ? "切換淺色介面" : "切換深色介面"}
        title="切換明暗主題"
        onClick={() =>
          value.change({ theme: value.theme === "dark" ? "light" : "dark" })
        }
      >
        {value.theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <button
        className="icon-button"
        aria-label="共用介面設定"
        title="共用介面設定"
        onClick={() => setOpen(true)}
      >
        <Settings2 size={17} />
      </button>
      {open && (
        <Dialog
          title="共用介面設定"
          subtitle="採用母系統相同的主題、字級及閱讀縮放選項。"
          close={() => setOpen(false)}
        >
          <div className="dialog-content">
            <Select
              label="操作介面主題"
              value={value.preferences.theme}
              options={[
                ["light", "淺色"],
                ["dark", "深色"],
                ["system", "跟隨系統"],
              ]}
              onChange={(theme) => value.change({ theme })}
            />
            <Select
              label="字體大小"
              value={value.preferences.fontSize}
              options={[
                ["small", "較小"],
                ["normal", "一般（預設）"],
                ["large", "較大"],
                ["extra-large", "特大"],
              ]}
              onChange={(fontSize) => value.change({ fontSize })}
            />
            <Select
              label="閱讀縮放"
              value={value.preferences.readingZoom}
              options={READING_LEVELS.map((v) => [
                String(v),
                Math.round(v * 100) + "%",
              ])}
              onChange={(v) => value.change({ readingZoom: +v })}
            />
            <p className="info-note">
              目前為獨立本機預覽。正式受控 bridge
              接入後，這些偏好由母系統帳號提供；設計中的官網內容另有自己的品牌樣式。
            </p>
          </div>
        </Dialog>
      )}
    </>
  );
}
