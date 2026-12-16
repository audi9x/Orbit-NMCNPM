import { mountLoginSky } from '/login-sky.mjs'

await Promise.all(['login.css', 'login-skywriting.css'].map(name => new Promise((resolve, reject) => {
  const sheet = document.createElement('link')
  sheet.rel = 'stylesheet'
  sheet.href = '/login-assets/' + name
  sheet.onload = resolve
  sheet.onerror = reject
  document.head.append(sheet)
})))

export function renderLogin(root) {
  if (root.querySelector('#login-form')) return
  root.innerHTML = `<main class="audi-login" aria-labelledby="login-title">
    <div class="login-scenery" aria-hidden="true"></div>
    <div class="login-stack">
      <hgroup class="login-heading">
        <h1 class="login-title" id="login-title"><span class="login-kicker">ĐỒ ÁN</span><span class="login-sr"> - </span><span class="login-subject"><span>NHẬP MÔN</span> <span>CÔNG NGHỆ PHẦN MỀM</span></span></h1>
      </hgroup>
      <form id="login-form" class="login-glass" aria-label="Đăng nhập" aria-busy="false">
        <div class="login-field"><label for="presenter-email">Email</label><input id="presenter-email" name="email" type="email" autocomplete="off" required></div>
        <div class="login-field"><label for="presenter-password">Mật khẩu</label><div class="login-password">
          <input id="presenter-password" name="password" type="password" autocomplete="off" required>
          <button type="button" class="login-eye" aria-label="Hiển thị ký tự" aria-pressed="false" title="Hiện mật khẩu"><span aria-hidden="true"></span></button>
        </div></div>
        <button class="login-submit" type="submit">Đăng nhập<span class="login-arrow" aria-hidden="true"></span></button>
      </form>
    </div>
  </main>`
  const form = root.querySelector('form')
  const email = form.elements.email, password = form.elements.password
  // This isolated mockup uses only its existing, prefilled classroom fixture.
  const sample = { email: 'minhanh@example.invalid', password: 'orbit-demo' }
  email.value = sample.email
  password.value = sample.password
  const eye = form.querySelector('.login-eye')
  eye.onclick = () => {
    const show = password.type === 'password'
    password.type = show ? 'text' : 'password'
    eye.setAttribute('aria-pressed', String(show))
    eye.title = show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
  }
  form.onsubmit = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (email.value === sample.email && password.value === sample.password) {
      location.assign('?view=dashboard')
      return
    }
    if (!form.querySelector('[role="alert"]')) {
      const error = document.createElement('p')
      error.className = 'login-error'
      error.setAttribute('role', 'alert')
      error.textContent = 'Dùng tài khoản minh họa điền sẵn khi mở trang.'
      form.querySelector('.login-submit').before(error)
    }
  }
  mountLoginSky(root.querySelector('.login-scenery'))
}
