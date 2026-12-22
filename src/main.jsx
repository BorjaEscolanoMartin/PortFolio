import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { LanguageProvider } from './i18n/LanguageContext.jsx'
import { PauseAnimationsProvider } from './motion/PauseAnimationsContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <PauseAnimationsProvider>
        <App />
      </PauseAnimationsProvider>
    </LanguageProvider>
  </StrictMode>,
)
