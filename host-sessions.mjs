import {createHash,randomBytes} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex');
export class HostSessions {
 constructor(db,pin){
  this.db=db;this.pinHash=hash(pin);
  db.exec('CREATE TABLE IF NOT EXISTS host_sessions(token_hash TEXT PRIMARY KEY,pin_hash TEXT NOT NULL)');
  db.prepare('DELETE FROM host_sessions WHERE pin_hash != ?').run(this.pinHash);
 }
 create(){const token=randomBytes(32).toString('hex');this.db.prepare('INSERT INTO host_sessions VALUES (?,?)').run(hash(token),this.pinHash);return token}
 has(token){return typeof token==='string'&&!!this.db.prepare('SELECT 1 FROM host_sessions WHERE token_hash=? AND pin_hash=?').get(hash(token),this.pinHash)}
}
