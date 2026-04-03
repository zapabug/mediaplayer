import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ModuleRunner } from './runner/ModuleRunner'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ModuleRunner />
  </StrictMode>
)
