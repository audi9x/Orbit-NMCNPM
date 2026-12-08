/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  trailingSlash: true,
  devIndicators: false,
  ...(process.env.ORBIT_VERIFY_EXPORT === '1' ? { distDir: '.local/verify-web' } : {}),
}
export default config
