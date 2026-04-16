/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // DCIMS primary palette
        primary: {
          50:  "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#93c5fd",
          400: "#60a5fa",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
          800: "#1e40af",
          900: "#1e3a8a",
          950: "#172554",
        },
        // Sidebar / dark surfaces
        surface: {
          900: "#0f172a",
          800: "#1e293b",
          700: "#334155",
          600: "#475569",
        },
        // Status colors
        status: {
          active:         "#16a34a",
          maintenance:    "#d97706",
          unreachable:    "#dc2626",
          provisioning:   "#6366f1",
          decommissioned: "#6b7280",
        },
        // Severity colors
        severity: {
          p1: "#dc2626",
          p2: "#d97706",
          p3: "#2563eb",
          p4: "#6b7280",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      animation: {
        "fade-in":    "fadeIn 0.2s ease-in-out",
        "slide-up":   "slideUp 0.3s ease-out",
        "slide-in":   "slideIn 0.25s ease-out",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "spin-slow":  "spin 3s linear infinite",
      },
      keyframes: {
        fadeIn:  { "0%": { opacity: 0 }, "100%": { opacity: 1 } },
        slideUp: { "0%": { transform: "translateY(12px)", opacity: 0 }, "100%": { transform: "translateY(0)", opacity: 1 } },
        slideIn: { "0%": { transform: "translateX(-12px)", opacity: 0 }, "100%": { transform: "translateX(0)", opacity: 1 } },
      },
      boxShadow: {
        "card":  "0 1px 3px 0 rgba(0,0,0,.08), 0 1px 2px -1px rgba(0,0,0,.08)",
        "card-hover": "0 4px 16px 0 rgba(0,0,0,.12), 0 2px 4px -1px rgba(0,0,0,.1)",
        "glow-blue": "0 0 20px rgba(59,130,246,0.3)",
        "glow-red":  "0 0 20px rgba(239,68,68,0.3)",
      },
    },
  },
  plugins: [],
};
