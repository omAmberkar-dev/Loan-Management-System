import { createApp } from './app.js';
import { env } from './config/env.js';

/* Entry point: starts the HTTP server. */
const app = createApp();

app.listen(env.port, () => {
  console.log(`LMS backend listening on http://localhost:${env.port} (${env.nodeEnv})`);
});
