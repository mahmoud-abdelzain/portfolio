/* Single source for every owner fact. Change a name, link or asset path here. */
export const config = {
  name: {
    en: "Mahmoud Abdelzein",
    ar: "محمود عبد الزين",
  },
  monogram: "MA",
  signature: "Mahmoud",
  role: {
    en: "Backend Developer",
    ar: "مطوّر Backend",
  },
  location: {
    en: "Alexandria, Egypt",
    ar: "الإسكندرية، مصر",
  },
  email: "mahmoudabdelzain1@gmail.com",
  links: {
    github: "https://github.com/mahmoud-abdelzain",
    linkedin: "https://linkedin.com/in/mahmoud-abdel-zain-983064430",
  },
  repos: {
    taskflow: "https://github.com/mahmoud-abdelzain/taskflow-api",
    stockpilot: "https://github.com/mahmoud-abdelzain/stockpilot",
    batchlift: "https://github.com/mahmoud-abdelzain/batchlift",
  },
  assets: {
    cv: "/assets/cv.pdf",
    portrait: "/assets/portrait.jpg",
    projects: {
      taskflow: "/assets/projects/taskflow-api.jpg",
      stockpilot: "/assets/projects/stockpilot.jpg",
      batchlift: "/assets/projects/batchlift.jpg",
    },
  },
  fonts: {
    latin: '"Inter Tight", "Segoe UI", system-ui, -apple-system, sans-serif',
    arabic: '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif',
    scriptLatin: '"Caveat", "Segoe Print", cursive',
    scriptArabic: '"Aref Ruqaa", "IBM Plex Sans Arabic", serif',
  },
  displayFont: {
    en: { weight: 800, family: '"Inter Tight", "Segoe UI", sans-serif' },
    ar: { weight: 700, family: '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif' },
  },
  // Vocabulary for the WebGL text targets and hero tiles.
  contactText: {
    en: "LET'S TALK.",
    ar: "لنتحدث.",
  },
  heroGlyphs: ["db", "server", "braces", "terminal", "container", "queue", "lock", "git"],
};
