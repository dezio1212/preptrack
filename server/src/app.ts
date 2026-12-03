import { existsSync } from 'node:fs';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { daftarkanRute, type Konteks } from './rute.ts';
import { GalatPengguna } from './layanan/ujian.ts';

export async function buatApp(ctx: Konteks, opsi: { logger?: boolean; layaniWeb?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: opsi.logger ?? false, bodyLimit: 10 * 1024 * 1024 });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof GalatPengguna) {
      return reply.status(err.status).send({ galat: err.message, detail: err.detail ?? [] });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.status(status).send({ galat: (err as Error).message, detail: [] });
    req.log.error(err);
    return reply.status(500).send({ galat: 'Terjadi kesalahan di server', detail: [String((err as Error).message ?? err)] });
  });

  daftarkanRute(app, ctx);

  const adaWeb = opsi.layaniWeb && existsSync(ctx.cfg.webDist);
  if (adaWeb) {
    await app.register(fastifyStatic, { root: ctx.cfg.webDist, wildcard: false, index: ['index.html'] });
  }
  app.setNotFoundHandler((req, reply) => {
    if (!adaWeb || req.url.startsWith('/api/') || req.method !== 'GET') {
      return reply.status(404).send({ galat: 'Tidak ditemukan', detail: [] });
    }
    return reply.sendFile('index.html');
  });
  return app;
}
