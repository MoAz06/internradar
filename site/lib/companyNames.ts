/** The list has one entry per company and country (Lloyds has one per city), so a count of entries is not a
 * count of companies. Most entries of one company share its name; these have a label of their own. Google
 * DeepMind, Microsoft Research and Citadel Securities hire on their own, so they stay apart. */
const sameAs: Record<string, string> = {
  "Amazon / AWS": "Amazon",
  "Amazon / AWS (Belgium)": "Amazon",
  "Amazon / AWS (France)": "Amazon",
  "Amazon / AWS (Germany)": "Amazon",
  "Amazon / AWS (Sweden)": "Amazon",
  "Apple (Munich)": "Apple",
  "BNP Paribas (CIB)": "BNP Paribas",
  "Google (Munich)": "Google",
  "Infineon Technologies": "Infineon",
  "Natixis CIB": "Natixis",
  "Natixis in Portugal": "Natixis",
  "Thales Nederland": "Thales",
};

/** The company behind an entry's name. */
export const companyOf = (name: string) => sameAs[name] ?? name;

/** How many companies these entry names are, however many countries each one is in. */
export const companyCount = (names: string[]) => new Set(names.map(companyOf)).size;
