import { LoginSkywriting } from './assets/LoginSkywriting'

// Audi's writer measures the existing upper aircraft on its first layout pass.
export function LoginSky() {
  return (
    <>
      <div className="login-sky">
        <div className="audi-login-flight">
          <div className="audi-login-trail one" />
          <div className="audi-login-trail two" />
          <div className="audi-login-flight-aura" />
          <svg className="audi-login-plane" viewBox="0 0 50 40" focusable="false">
            <path fill="#f7fbff" d="M48.2 20c0-1.28-2.2-1.89-5.86-2.06l-15.8-.78L14.05 2.54c-1.27-1.55-3.59-1.2-3.23.81l5.08 13.41-9.7-.49-3.88-5.2C1.37 9.86-.17 10.43.22 12.01l2.17 8L.22 28c-.39 1.58 1.15 2.15 2.1.94l3.88-5.2 9.7-.49-5.08 13.41c-.36 2.01 1.96 2.36 3.23.81l12.49-14.62 15.8-.78c3.66-.17 5.86-.78 5.86-2.06z" />
            <path fill="#dceaff" opacity=".66" d="M27 17.2 14.5 3.3l5 14.1Zm0 5.6L14.5 36.7l5-14.1Z" />
          </svg>
        </div>
      </div>
      <LoginSkywriting />
    </>
  )
}
