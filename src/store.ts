import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
export function indexBrain(root: string) {
  const runtime = path.join(root, 'brain/runtime');
  fs.mkdirSync(runtime, { recursive: true });
  const db = new Database(path.join(runtime, 'brain.db'));
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY); CREATE TABLE IF NOT EXISTS nodes(id TEXT PRIMARY KEY,type TEXT NOT NULL,path TEXT UNIQUE NOT NULL,version INTEGER NOT NULL,title TEXT,description TEXT NOT NULL,content_hash TEXT NOT NULL,indexed_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS edges(source_id TEXT,target_id TEXT,relation TEXT,required INTEGER,PRIMARY KEY(source_id,target_id,relation));',
  );
  const loaderFiles: string[] = [];
  const walk = (d: string) =>
    fs
      .readdirSync(d, { withFileTypes: true })
      .forEach((e) =>
        e.isDirectory()
          ? walk(path.join(d, e.name))
          : loaderFiles.push(path.join(d, e.name)),
      );
  walk(path.join(root, 'brain'));
  const now = new Date().toISOString();
  const insert = db.prepare(
    'INSERT OR REPLACE INTO nodes VALUES (?,?,?,?,?,?,?,?)',
  );
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM nodes').run();
    for (const file of loaderFiles.filter((f) => /\.(yaml|yml|md)$/.test(f))) {
      const rel = path.relative(path.join(root, 'brain'), file);
      const content = fs.readFileSync(file);
      insert.run(
        rel.replace(/\.(yaml|yml|md)$/, '').replaceAll('/', '-'),
        file.endsWith('.md') ? 'prompt' : 'data',
        rel,
        1,
        undefined,
        content.toString(),
        crypto.createHash('sha256').update(content).digest('hex'),
        now,
      );
    }
  });
  tx();
  db.close();
  return path.join(runtime, 'brain.db');
}
