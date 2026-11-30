import { betterAuth } from 'better-auth'
import { pool } from './db.js'

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
    : undefined

export const googleEnabled = !!google

export const auth = betterAuth({
  database: pool,
  baseURL: process.env.PUBLIC_URL, // ex.: https://financas.seudominio.com.br
  basePath: '/api/auth',
  secret: process.env.AUTH_SECRET,
  trustedOrigins: process.env.PUBLIC_URL ? [process.env.PUBLIC_URL] : [],
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  socialProviders: google ? { google } : {},
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 dias — app de celular, login raro
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    database: { generateId: 'uuid' },
    useSecureCookies: process.env.PUBLIC_URL?.startsWith('https://') ?? false,
  },
})
