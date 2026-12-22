// src/components/LanguageSwitch.jsx
import { useLanguage } from '../i18n/useLanguage';
import { LANGUAGES } from '../i18n/language';

export default function LanguageSwitch() {
  const { lang, setLang, t } = useLanguage();

  return (
    <div className="site-header__languages">
      {LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={code === lang}
          aria-label={t.languageSwitch[code]}
          lang={code}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
