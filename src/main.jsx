import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { LanguageProvider } from './i18n/LanguageContext.jsx'
import { PauseAnimationsProvider } from './motion/PauseAnimationsContext.jsx'

// At once: the browser looks for the anchor of the URL, and gives a reload its place back, as soon as
// this script ends. Without the sections there, the page would stay at the top.
flushSync(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <LanguageProvider>
        <PauseAnimationsProvider>
          <App />
        </PauseAnimationsProvider>
      </LanguageProvider>
    </StrictMode>,
  )
})

// From here on, the links of the page move it little by little (index.css). Not before: the browser
// would also go like that to the anchor, or to the place of a reload, which it does in the first
// frame after the load.
const allowSmoothScroll = () =>
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('smooth-scroll')))
if (document.readyState === 'complete') allowSmoothScroll()
else window.addEventListener('load', allowSmoothScroll, { once: true })
