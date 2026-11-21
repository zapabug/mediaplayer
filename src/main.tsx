import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ModuleRunner } from './runner/ModuleRunner'
import { installScreensaverExit } from './screensaverExit'

installScreensaverExit()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ModuleRunner />
  </StrictMode>
)
