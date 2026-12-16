import { createRoot } from 'react-dom/client'
import { LoginSky } from '../../apps/web/app/login/LoginSky'

export function mountLoginSky(host: HTMLElement) {
  createRoot(host).render(<LoginSky />)
}
