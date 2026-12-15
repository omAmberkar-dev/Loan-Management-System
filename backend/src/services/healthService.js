/* Business logic lives in services. Controllers call these and only shape the HTTP response. */
export function getHealthStatus() {
  return {
    service: 'lms-backend',
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
