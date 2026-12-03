import { create } from "zustand";
import { storage } from "../../lib/storage";

export type Theme = "light" | "dark" | "system";
export type SttEngine = "browser" | "whisper";

type Settings = {
  theme: Theme;
  voiceName: string;
  rate: number;
  stt: SttEngine;
  defaultLength: number;
};

const KEY = "ipc.settings";
const DEFAULTS: Settings = { theme: "system", voiceName: "", rate: 1, stt: "browser", defaultLength: 4 };

type SettingsStore = Settings & { update: (patch: Partial<Settings>) => void };

export const useSettings = create<SettingsStore>((set, get) => ({
  ...DEFAULTS,
  ...storage.get<Partial<Settings>>(KEY, {}),
  update: (patch) => {
    set(patch);
    const { update: _u, ...rest } = { ...get(), ...patch };
    storage.set(KEY, rest);
    if (patch.theme) applyTheme(patch.theme);
  },
}));

const media = () => window.matchMedia("(prefers-color-scheme: dark)");

export function applyTheme(theme: Theme = useSettings.getState().theme) {
  const dark = theme === "dark" || (theme === "system" && media().matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

/** Call once at startup: applies the saved theme and follows the OS when set to "system". */
export function initTheme() {
  applyTheme();
  media().addEventListener("change", () => {
    if (useSettings.getState().theme === "system") applyTheme("system");
  });
}
