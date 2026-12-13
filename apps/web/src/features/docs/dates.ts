/** "28 de noviembre de 2026" a partir de AAAA-MM-DD */
export const longDate = (iso: string, lang: string) => new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(iso));
