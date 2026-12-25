/* Verifies that en.js and ar.js expose the same keys and no empty values. */
import en from "../src/i18n/en.js";
import ar from "../src/i18n/ar.js";

const enKeys = Object.keys(en).sort();
const arKeys = Object.keys(ar).sort();
const missingInAr = enKeys.filter((k) => !(k in ar));
const missingInEn = arKeys.filter((k) => !(k in en));
const empty = [...enKeys.filter((k) => !String(en[k]).trim()), ...arKeys.filter((k) => !String(ar[k]).trim())];
const fills = (o) => Object.entries(o).filter(([, v]) => String(v).includes("[FILL"));

console.log(`keys: en=${enKeys.length} ar=${arKeys.length}`);
console.log(`missing in ar: ${missingInAr.length ? missingInAr.join(", ") : "none"}`);
console.log(`missing in en: ${missingInEn.length ? missingInEn.join(", ") : "none"}`);
console.log(`empty values: ${empty.length ? empty.join(", ") : "none"}`);
console.log(`[FILL] en=${fills(en).length}: ${fills(en).map(([k]) => k).join(", ")}`);
console.log(`[FILL] ar=${fills(ar).length}: ${fills(ar).map(([k]) => k).join(", ")}`);
if (missingInAr.length || missingInEn.length || empty.length) process.exit(1);
