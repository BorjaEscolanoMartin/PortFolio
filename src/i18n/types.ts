export type Lang = 'es' | 'en'

// One value per language.
export type Translated<T> = { es: T; en: T }

// A shared value, or one value per language.
export type Localized<T> = T | Translated<T>
