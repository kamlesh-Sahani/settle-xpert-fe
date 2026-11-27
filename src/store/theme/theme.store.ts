import adjustColor from "@/common/utils/adjsutColor.utils";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const BRAND_THEMES = [
  {
    id: "orange",
    name: "SettleXpert Orange",
    label: "Financial Freedom",
    primary: "#FF6B01",
    sidebar: "#FFF4EC",
    darkSidebar: "#260E02",
  },
  {
    id: "green",
    name: "SettleXpert Green",
    label: "Growth & Recovery",
    primary: "#18C95F",
    sidebar: "#E7EBEA",
    darkSidebar: "#0E1E14",
  },
  {
    id: "blue",
    name: "SettleXpert Blue",
    label: "Trust & Protection",
    primary: "#0038C1",
    sidebar: "#EEF4FF",
    darkSidebar: "#071433",
  },
] as const;

export const FONT_OPTIONS = [
  {
    id: "plus-jakarta",
    name: "Plus Jakarta Sans",
    subtitle: "Geometric & Modern",
    cssVar: "var(--font-plus-jakarta-sans)",
  },
  {
    id: "inter",
    name: "Inter",
    subtitle: "Clean & Neutral",
    cssVar: "var(--font-inter)",
  },
  {
    id: "ibm-plex",
    name: "IBM Plex Sans",
    subtitle: "Crisp & Structured",
    cssVar: "var(--font-ibm-plex-sans)",
  },
  {
    id: "dm-sans",
    name: "DM Sans",
    subtitle: "Friendly & Readable",
    cssVar: "var(--font-dm-sans)",
  },
] as const;

const FONT_FALLBACK_STACK =
  'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const applyFontVar = (fontId?: string) => {
  const opt = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
  if (typeof document !== "undefined") {
    document.documentElement.style.setProperty(
      "--font-sans",
      `${opt.cssVar}, ${FONT_FALLBACK_STACK}`
    );
  }
};

type ThemeState = {
  themeName?: string;
  primaryColor: string;
  sidebarColor: string;
  fontId: string;
  hydrated: boolean;
  setHydrated: (state: boolean) => void;
  setPrimaryColor: (color: string) => void;
  setSidebarColor: (color: string) => void;
  setTheme: (primary: string, sidebar: string, name?: string) => void;
  setFont: (fontId: string) => void;
};

// Simple color scale generation
const generateColorScale = (base: string) => ({
  20: adjustColor(base, 280),
  30: adjustColor(base, 250),
  50: adjustColor(base, 200),
  100: adjustColor(base, 160),
  200: adjustColor(base, 120),
  300: adjustColor(base, 80),
  400: adjustColor(base, 40),
  500: base,
  600: adjustColor(base, -20),
  700: adjustColor(base, -40),
  800: adjustColor(base, -60),
  900: adjustColor(base, -80),
});

const generateSidebarScale = (base: string) => {
  const num = parseInt(base.replace("#", ""), 16) || 0;
  const isLight = ((num >> 16) * 0.299 + ((num >> 8) & 0x00ff) * 0.587 + (num & 0x0000ff) * 0.114) > 186;
  return {
    bg: base,
    hover: isLight ? adjustColor(base, -10) : adjustColor(base, 20),
    border: isLight ? adjustColor(base, -20) : adjustColor(base, 40),
    textPrimary: isLight ? "#1f2937" : "#f9fafb",
    textSecondary: isLight ? "#4b5563" : "#9ca3af",
  };
};

// Helper to set CSS variables
const setCSSVar = (name: string, value: string) => {
  if (typeof document !== "undefined") {
    document.documentElement.style.setProperty(name, value);
  }
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeName: "Light Blush",
      primaryColor: "#e62e4d",
      sidebarColor: "#fdebee",
      fontId: "plus-jakarta",
      hydrated: false,

      setHydrated: (state) => set({ hydrated: state }),

      setFont: (fontId) => {
        applyFontVar(fontId);
        set({ fontId });
      },

      setPrimaryColor: (color) => {
        const hoverColor = adjustColor(color, -20);
        const scale = generateColorScale(color);

        // Apply all CSS variables
        setCSSVar("--primary", color);
        setCSSVar("--primary-hover", hoverColor);
        
        Object.entries(scale).forEach(([key, value]) => {
          setCSSVar(`--primary-${key}`, value);
        });

        set({ primaryColor: color });
      },

      setSidebarColor: (color) => {
        const scale = generateSidebarScale(color);
        setCSSVar("--sidebar-bg", scale.bg);
        setCSSVar("--sidebar-hover", scale.hover);
        setCSSVar("--sidebar-border", scale.border);
        setCSSVar("--sidebar-text", scale.textPrimary);
        setCSSVar("--sidebar-text-muted", scale.textSecondary);
        set({ sidebarColor: color });
      },

      setTheme: (primary, sidebar, name) => {
        const hoverColor = adjustColor(primary, -20);
        const scale = generateColorScale(primary);

        setCSSVar("--primary", primary);
        setCSSVar("--primary-hover", hoverColor);

        Object.entries(scale).forEach(([key, value]) => {
          setCSSVar(`--primary-${key}`, value);
        });

        const sidebarScale = generateSidebarScale(sidebar);
        setCSSVar("--sidebar-bg", sidebarScale.bg);
        setCSSVar("--sidebar-hover", sidebarScale.hover);
        setCSSVar("--sidebar-border", sidebarScale.border);
        setCSSVar("--sidebar-text", sidebarScale.textPrimary);
        setCSSVar("--sidebar-text-muted", sidebarScale.textSecondary);

        set({ primaryColor: primary, sidebarColor: sidebar, themeName: name });
      },
    }),
    {
      name: "theme-storage",
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Reapply stored primary theme
          const hoverColor = adjustColor(state.primaryColor, -20);
          const scale = generateColorScale(state.primaryColor);
          
          setCSSVar("--primary", state.primaryColor);
          setCSSVar("--primary-hover", hoverColor);
          
          Object.entries(scale).forEach(([key, value]) => {
            setCSSVar(`--primary-${key}`, value);
          });
          
          // Reapply stored sidebar theme
          const sidebarScale = generateSidebarScale(state.sidebarColor);
          setCSSVar("--sidebar-bg", sidebarScale.bg);
          setCSSVar("--sidebar-hover", sidebarScale.hover);
          setCSSVar("--sidebar-border", sidebarScale.border);
          setCSSVar("--sidebar-text", sidebarScale.textPrimary);
          setCSSVar("--sidebar-text-muted", sidebarScale.textSecondary);

          applyFontVar(state.fontId);

          state.setHydrated(true);
        }
      },
    }
  )
);