const token = (name) => `oklch(from var(--${name}) l c h / <alpha-value>)`;
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
    colors: {
      transparent: "var(--transparent)",
      current: "currentColor",
      background: token("background"),
      surface: token("surface"),
      surfaceAlt: token("surface-alt"),
      border: token("border"),
      primary: token("primary"),
      accent: token("accent"),
      success: token("success"),
      danger: token("danger"),
      gold: token("primary"),
      muted: token("muted"),
      text: token("text"),
    },
    extend: {
      fontSize: {
        xs: ["12px", "16px"],
        sm: ["13px", "20px"],
        base: ["14px", "20px"],
      },
      boxShadow: {
        glow: "none",
        soft: "none",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};
