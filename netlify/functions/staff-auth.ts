import { handleStaffAuthAction } from './lib/staffAuthEngine';

interface NetlifyEvent {
  httpMethod: string;
  body: string | null;
  headers?: Record<string, string | undefined>;
}

export const handler = async (event: NetlifyEvent) => {
  let parsed: Record<string, any> = {};
  try {
    parsed = event.body ? JSON.parse(event.body) : {};
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid JSON request payload.' }),
    };
  }

  const authHeader =
    event.headers?.authorization || event.headers?.Authorization || undefined;
  const clientIp =
    event.headers?.['x-nf-client-connection-ip'] ||
    event.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    'unknown';

  const result = await handleStaffAuthAction({
    method: event.httpMethod,
    body: parsed,
    authorization: authHeader,
    clientIp,
  });

  return {
    statusCode: result.statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(result.body),
  };
};
