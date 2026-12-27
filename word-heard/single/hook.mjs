import { registerHooks } from 'node:module';
registerHooks({ load(url, ctx, next) { return next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx); } });
