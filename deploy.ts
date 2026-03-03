import Database from 'better-sqlite3'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../chaincred.db')
let db: Database.Database

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    initSchema()
  }
  return db
}

function initSchema() {
  const d = getDb()
  d.exec(`
    CREATE TABLE IF NOT EXISTS agents (
      address     TEXT PRIMARY KEY,
      score       INTEGER NOT NULL DEFAULT 0,
      tier        TEXT NOT NULL DEFAULT 'Bronze',
      payment_comp INTEGER NOT NULL DEFAULT 0,
      task_comp    INTEGER NOT NULL DEFAULT 0,
      peer_comp    INTEGER NOT NULL DEFAULT 0,
      total_payments INTEGER NOT NULL DEFAULT 0,
      tasks_completed INTEGER NOT NULL DEFAULT 0,
      endorsements INTEGER NOT NULL DEFAULT 0,
      updated_at  INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS credentials (
      id          TEXT PRIMARY KEY,
      subject     TEXT NOT NULL,
      cred_type   TEXT NOT NULL,
      vc_json     TEXT NOT NULL,
      vc_hash     TEXT NOT NULL,
      issued_at   INTEGER NOT NULL,
      expires_at  INTEGER,
      revoked     INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS outcomes (
      id          TEXT PRIMARY KEY,
      agent       TEXT NOT NULL,
      task_id     TEXT NOT NULL,
      success     INTEGER NOT NULL,
      payment_hash TEXT,
      created_at  INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS endorsements (
      id          TEXT PRIMARY KEY,
      from_agent  TEXT NOT NULL,
      to_agent    TEXT NOT NULL,
      created_at  INTEGER NOT NULL
    );
  `)
  const count = (d.prepare('SELECT COUNT(*) as c FROM agents').get() as any).c
  if (count === 0) seedDemo()
}

function tierForScore(s: number) {
  if (s >= 850) return 'Diamond'
  if (s >= 700) return 'Platinum'
  if (s >= 500) return 'Gold'
  if (s >= 300) return 'Silver'
  return 'Bronze'
}

function seedDemo() {
  const d = getDb()
  const now = Math.floor(Date.now() / 1000)
  const agents = [
    { addr: '0xA1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2', score: 912, pc: 380, tc: 340, peer: 192, pay: 1240, tasks: 580, end: 34 },
    { addr: '0xB2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3', score: 764, pc: 310, tc: 290, peer: 164, pay: 847,  tasks: 312, end: 21 },
    { addr: '0xC3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4', score: 631, pc: 255, tc: 228, peer: 148, pay: 502,  tasks: 210, end: 14 },
    { addr: '0xD4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5', score: 445, pc: 180, tc: 165, peer: 100, pay: 284,  tasks: 98,  end: 8  },
    { addr: '0xE5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6', score: 287, pc: 115, tc: 105, peer: 67,  pay: 134,  tasks: 41,  end: 3  },
    { addr: '0xF6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1', score: 128, pc: 52,  tc: 48,  peer: 28,  pay: 47,   tasks: 15,  end: 1  },
  ]
  const ins = d.prepare(`INSERT INTO agents (address,score,tier,payment_comp,task_comp,peer_comp,total_payments,tasks_completed,endorsements,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
  agents.forEach(a => ins.run(a.addr, a.score, tierForScore(a.score), a.pc, a.tc, a.peer, a.pay, a.tasks, a.end, now - Math.floor(Math.random()*86400)))

  const credTypes = ['PaymentMilestone', 'TaskMilestone', 'TierAchievement']
  const credIns = d.prepare(`INSERT INTO credentials (id,subject,cred_type,vc_json,vc_hash,issued_at,expires_at,revoked) VALUES (?,?,?,?,?,?,?,?)`)
  agents.slice(0,4).forEach((a, i) => {
    const ct = credTypes[i % credTypes.length]
    const vc = JSON.stringify({ type: ['VerifiableCredential', ct], credentialSubject: { id: a.addr, network: 'base-sepolia' }, issuanceDate: new Date().toISOString() })
    credIns.run(uuidv4(), a.addr, ct, vc, '0x' + Buffer.from(vc).toString('hex').slice(0,64), now - i*86400, 0, 0)
  })
}

export const getLeaderboard = () => getDb().prepare('SELECT * FROM agents ORDER BY score DESC LIMIT 50').all()
export const getAgentScore  = (addr: string) => getDb().prepare('SELECT * FROM agents WHERE address = ?').get(addr.toLowerCase())
export const getCredentials = (addr: string) => getDb().prepare("SELECT * FROM credentials WHERE subject = ? AND revoked = 0 ORDER BY issued_at DESC").all(addr.toLowerCase())
export const getStats = () => {
  const d = getDb()
  return {
    totalAgents:      (d.prepare('SELECT COUNT(*) as c FROM agents').get() as any).c,
    totalCredentials: (d.prepare('SELECT COUNT(*) as c FROM credentials WHERE revoked=0').get() as any).c,
    totalOutcomes:    (d.prepare('SELECT COUNT(*) as c FROM outcomes').get() as any).c,
    topScore:         (d.prepare('SELECT MAX(score) as m FROM agents').get() as any).m || 0,
  }
}
export const upsertScore = (addr: string, score: number, pc: number, tc: number, peer: number, pay: number, tasks: number, end: number) => {
  const now = Math.floor(Date.now() / 1000)
  const tier = score >= 850 ? 'Diamond' : score >= 700 ? 'Platinum' : score >= 500 ? 'Gold' : score >= 300 ? 'Silver' : 'Bronze'
  getDb().prepare(`INSERT INTO agents (address,score,tier,payment_comp,task_comp,peer_comp,total_payments,tasks_completed,endorsements,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(address) DO UPDATE SET score=excluded.score,tier=excluded.tier,payment_comp=excluded.payment_comp,
    task_comp=excluded.task_comp,peer_comp=excluded.peer_comp,total_payments=excluded.total_payments,
    tasks_completed=excluded.tasks_completed,endorsements=excluded.endorsements,updated_at=excluded.updated_at`
  ).run(addr.toLowerCase(), score, tier, pc, tc, peer, pay, tasks, end, now)
}
