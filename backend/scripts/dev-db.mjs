/**
 * Sobe um PostgreSQL 18 REAL embutido (binários via npm `embedded-postgres`)
 * para desenvolvimento sem Docker. Os dados ficam em backend/.pgdata (gitignored).
 *
 * Uso: npm run db:dev   (Ctrl+C para parar)
 * Com Docker disponível prefira: docker compose up -d db  (na raiz do projeto)
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';

config();

const databaseDir = resolve(process.cwd(), '.pgdata');
const port = Number(process.env.DB_PORT ?? 5432);
const user = process.env.DB_USER ?? 'fieldops';
const password = process.env.DB_PASSWORD ?? 'fieldops';
const database = process.env.DB_NAME ?? 'fieldops';

const pg = new EmbeddedPostgres({ databaseDir, user, password, port, persistent: true });

const firstRun = !existsSync(resolve(databaseDir, 'PG_VERSION'));
if (firstRun) {
  console.log('[dev-db] Inicializando cluster em', databaseDir);
  await pg.initialise();
}
await pg.start();
if (firstRun) {
  await pg.createDatabase(database);
  console.log(`[dev-db] Banco "${database}" criado`);
}
console.log(`[dev-db] PostgreSQL pronto em localhost:${port} (db=${database}, user=${user})`);

const stop = async () => {
  console.log('\n[dev-db] Parando PostgreSQL...');
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// Mantém o processo vivo enquanto o Postgres roda.
setInterval(() => {}, 1 << 30);
