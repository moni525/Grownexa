import fs from 'node:fs';
import { createApp } from './app';
import { ENV } from './config/env';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const app = createApp();

app.listen(ENV.PORT, () => {
  console.log(
    `[GROWNEXA API] Listening on http://localhost:${ENV.PORT} (Gateway configured: ${Boolean(
      ENV.AGENT_SERVICE_URL,
    )})`,
  );
});
