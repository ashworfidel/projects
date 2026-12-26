// Vercel Node.js function. One small pool per warm instance. All mutable state lives in PostgreSQL.
import { openPostgres } from '../server/postgres.mjs';
import { hostedHandler } from '../server/hosted.mjs';
import { openStewardPostgres } from '../server/steward-postgres.mjs';

let handler;
export default async function studio(request, response) {
  try {
    if (!handler) {
      const salon = openPostgres();
      let webStore = null;
      // Only legacy single-database setups use the salon for the inbox, by explicit choice.
      if (process.env.STEWARD_DATABASE_URL) {
        try {
          webStore = openStewardPostgres();
        } catch {
          console.error('Check the website enquiry database settings.');
        }
      } else if (process.env.STEWARD_USE_SALON_DB === '1') webStore = salon;
      handler = hostedHandler(salon, process.env, Date.now, webStore);
    }
    await handler(request, response);
  } catch (err) {
    console.error('Studio initialization failed', err.code || err.name);
    if (!response.headersSent) {
      response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end('The studio is temporarily unavailable. Please try again later.');
    } else response.end();
  }
}
