// Lists missing answers players have reported, most requested first: npm run reports
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.js';
import { byId } from '../public/js/data/index.js';
const db = openDatabase(process.env.DATABASE_FILE ?? fileURLToPath(new URL('../data/game.db', import.meta.url)));
const rows = db.prepare("SELECT * FROM reports WHERE status = 'new' ORDER BY count DESC, last_at DESC").all();
if (!rows.length) console.log('No missing answers reported yet.');
for (const r of rows) console.log(`${String(r.count).padStart(4)}x  ${r.answer}  ->  ${byId.get(r.question_id)?.prompt} [${r.question_id}]${r.note ? '  note: ' + r.note : ''}`);
