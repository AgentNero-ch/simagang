import "dotenv/config";

const rawJwtSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && !rawJwtSecret) {
  throw new Error("JWT_SECRET wajib diset di environment produksi.");
}

export const env = {
  databaseUrl:
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@127.0.0.1:5432/simagang",
  jwtSecret:
    rawJwtSecret ?? "simagang-dev-secret-change-in-production-64bytes",
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  storageDir: process.env.STORAGE_DIR ?? "backend/storage",
  smtpHost: process.env.SMTP_HOST ?? "127.0.0.1",
  smtpPort: Number(process.env.SMTP_PORT ?? "1025"),
  smtpSecure: process.env.SMTP_SECURE === "true",
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  smtpFrom:
    process.env.SMTP_FROM ??
    '"SiMagang Prodi SI Gunadarma" <no-reply@simagang.gunadarma.ac.id>',
  emailLogoUrl: process.env.EMAIL_LOGO_URL ?? "",
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI ?? "",
  isProd: process.env.NODE_ENV === "production",
};
