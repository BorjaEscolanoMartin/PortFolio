export type Lang = 'es' | 'en'

// A shared value, or one value per language.
export type Localized<T> = T | { es: T; en: T }
