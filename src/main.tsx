import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installClickSound } from './clickSound'
import './index.css'

installClickSound()

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
