// Vercel Function: every request is routed here by vercel.json.
// The Nest app is compiled to dist/ by `npm run build` before Vercel bundles this file.
import handler from '../dist/serverless.js';

export default handler;
