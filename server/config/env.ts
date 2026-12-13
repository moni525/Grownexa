try {
  process.loadEnvFile?.();
} catch {
  // Ignore when .env is absent (e.g., cloud deployments using injected env vars)
}

export const ENV = {
  get PORT(): number {
    return Number(process.env.PORT ?? 4100);
  },
  get AGENT_SERVICE_URL(): string {
    return process.env.AGENT_SERVICE_URL?.trim() || '';
  },
  get AGENT_SERVICE_API_KEY(): string {
    return process.env.AGENT_SERVICE_API_KEY?.trim() || '';
  },
  get VERCEL_AI_BYPASS_SECRET(): string {
    return (
      process.env.VERCEL_AI_BYPASS_SECRET?.trim() ||
      process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim() ||
      ''
    );
  },
  get SESSION_TTL_MINUTES(): number {
    const val = Number(process.env.SESSION_TTL_MINUTES ?? 120);
    return Number.isFinite(val) && val > 0 ? val : 120;
  },
  get LOGIN_RATE_LIMIT_MAX(): number {
    const val = Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 5);
    return Number.isFinite(val) && val > 0 ? val : 5;
  },
  get LOGIN_RATE_LIMIT_WINDOW_MS(): number {
    const val = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000);
    return Number.isFinite(val) && val > 0 ? val : 15 * 60 * 1000;
  },
};
