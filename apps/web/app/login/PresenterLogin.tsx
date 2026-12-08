'use client'

import { type FormEventHandler, useState } from 'react'
import { LoginSky } from './LoginSky'
import './assets/login.css'

type LoginProps = {
  onSubmit: FormEventHandler<HTMLFormElement>
  busy: boolean
  error: string
}

export function PresenterLogin({ onSubmit, busy, error }: LoginProps) {
  const [visible, setVisible] = useState(false)

  return (
    <main className="audi-login" aria-labelledby="login-title">
      <div className="login-scenery" aria-hidden="true"><LoginSky /></div>
      <div className="login-stack">
        <hgroup className="login-heading">
          <h1 className="login-title" id="login-title">
            <span className="login-kicker">ĐỒ ÁN</span>
            <span className="login-sr"> - </span>
            <span className="login-subject">
              <span>NHẬP MÔN</span>{' '}
              <span>CÔNG NGHỆ PHẦN MỀM</span>
            </span>
          </h1>
        </hgroup>
        <form
          id="login-form"
          className="login-glass"
          aria-label="Đăng nhập"
          aria-busy={busy}
          onSubmit={onSubmit}
        >
          <div className="login-field">
            <label htmlFor="presenter-email">Email</label>
            <input id="presenter-email" name="email" type="email" autoComplete="username"
              autoCapitalize="none" spellCheck={false} required />
          </div>
          <div className="login-field">
            <label htmlFor="presenter-password">Mật khẩu</label>
            <div className="login-password">
              <input id="presenter-password" name="password" type={visible ? 'text' : 'password'}
                autoComplete="current-password" required />
              <button
                type="button"
                className="login-eye"
                aria-label="Hiển thị ký tự"
                aria-pressed={visible}
                title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setVisible(!visible)}
              >
                <span aria-hidden="true" />
              </button>
            </div>
          </div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button type="submit" className="login-submit" disabled={busy}>
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            <span className={busy ? 'login-spinner' : 'login-arrow'} aria-hidden="true" />
          </button>
        </form>
      </div>
    </main>
  )
}
