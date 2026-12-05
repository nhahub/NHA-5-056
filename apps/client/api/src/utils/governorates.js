// Egypt's 27 governorates. The key is what the database stores (patient request address, provider coverage, catalog
// coverage); the names are for display. toGovernorateKey accepts a key, an Arabic or an English name (older rows
// stored names), so matching works whatever an old screen saved.
const GOVERNORATES = [
  { key: "cairo", ar: "القاهرة", en: "Cairo" },
  { key: "giza", ar: "الجيزة", en: "Giza" },
  { key: "alexandria", ar: "الإسكندرية", en: "Alexandria" },
  { key: "qalyubia", ar: "القليوبية", en: "Qalyubia" },
  { key: "sharqia", ar: "الشرقية", en: "Sharqia" },
  { key: "dakahlia", ar: "الدقهلية", en: "Dakahlia" },
  { key: "gharbia", ar: "الغربية", en: "Gharbia" },
  { key: "monufia", ar: "المنوفية", en: "Monufia" },
  { key: "beheira", ar: "البحيرة", en: "Beheira" },
  { key: "kafr_el_sheikh", ar: "كفر الشيخ", en: "Kafr El Sheikh" },
  { key: "damietta", ar: "دمياط", en: "Damietta" },
  { key: "port_said", ar: "بورسعيد", en: "Port Said" },
  { key: "ismailia", ar: "الإسماعيلية", en: "Ismailia" },
  { key: "suez", ar: "السويس", en: "Suez" },
  { key: "faiyum", ar: "الفيوم", en: "Faiyum" },
  { key: "beni_suef", ar: "بني سويف", en: "Beni Suef" },
  { key: "minya", ar: "المنيا", en: "Minya" },
  { key: "asyut", ar: "أسيوط", en: "Asyut" },
  { key: "sohag", ar: "سوهاج", en: "Sohag" },
  { key: "qena", ar: "قنا", en: "Qena" },
  { key: "luxor", ar: "الأقصر", en: "Luxor" },
  { key: "aswan", ar: "أسوان", en: "Aswan" },
  { key: "red_sea", ar: "البحر الأحمر", en: "Red Sea" },
  { key: "new_valley", ar: "الوادي الجديد", en: "New Valley" },
  { key: "matrouh", ar: "مطروح", en: "Matrouh" },
  { key: "north_sinai", ar: "شمال سيناء", en: "North Sinai" },
  { key: "south_sinai", ar: "جنوب سيناء", en: "South Sinai" }
];

const GOVERNORATE_KEYS = GOVERNORATES.map((item) => item.key);

// Arabic spelling differences (أ/إ/آ, ة/ه, ى/ي, diacritics) and English case/spaces must not break a match
const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[ً-ْ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/^محافظه\s+/, "")
    .replace(/\s+governorate$/, "")
    .replace(/[\s-]+/g, "_");

const LOOKUP = new Map();
GOVERNORATES.forEach((item) => {
  [item.key, item.ar, item.en].forEach((name) => LOOKUP.set(normalize(name), item.key));
});
// a few common alternative spellings
[["el_fayoum", "faiyum"], ["fayoum", "faiyum"], ["alex", "alexandria"], ["menofia", "monufia"], ["assiut", "asyut"], ["qalyoubia", "qalyubia"], ["el_beheira", "beheira"], ["portsaid", "port_said"]].forEach(([alias, key]) =>
  LOOKUP.set(alias, key)
);

const toGovernorateKey = (value) => LOOKUP.get(normalize(value)) || null;

const governorateName = (key, lang = "ar") => {
  const item = GOVERNORATES.find((g) => g.key === key);
  return item ? item[lang] || item.ar : key;
};

module.exports = { GOVERNORATES, GOVERNORATE_KEYS, toGovernorateKey, governorateName };
