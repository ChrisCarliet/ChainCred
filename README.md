/**
 * ChainCred SDK
 * Query agent reputation scores and credentials from any TypeScript/JS project.
 *
 * @example
 * import { ChainCred } from 'chaincred-sdk'
 * const cc = new ChainCred({ network: 'base-sepolia' })
 * const score = await cc.getScore('0x...')
 */

export interface ChainCredConfig {
  apiUrl?:  string
  network?: 'base-mainnet' | 'base-sepolia'
  x402Receipt?: string
}

export interface AgentScore {
  address:         string
  score:           number
  tier:            'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond'
  breakdown: {
    payments: number
    tasks:    number
    peers:    number
  }
  stats: {
    totalPayments:  number
    tasksCompleted: number
    endorsements:   number
  }
  updatedAt: number
}

export interface AgentCredential {
  id:        string
  subject:   string
  credType:  string
  vcJson:    string
  issuedAt:  number
  expiresAt: number | null
  revoked:   boolean
}

const DEFAULT_API = 'http://localhost:3001/api'

export class ChainCred {
  private apiUrl: string
  private x402Receipt: string

  constructor(config: ChainCredConfig = {}) {
    this.apiUrl       = config.apiUrl || DEFAULT_API
    this.x402Receipt  = config.x402Receipt || ''
  }

  /**
   * Get the credit score for an agent wallet.
   * Requires a valid x402 receipt or the endpoint will return 402.
   */
  async getScore(address: string): Promise<AgentScore> {
    const res = await fetch(`${this.apiUrl}/score/${address}`, {
      headers: { 'X-402-Receipt': this.x402Receipt },
    })
    if (res.status === 402) throw new Error('x402 payment required to access score')
    if (!res.ok) throw new Error(`Score lookup failed: ${res.status}`)
    const raw = await res.json()
    return {
      address: raw.address,
      score:   raw.score,
      tier:    raw.tier,
      breakdown: {
        payments: raw.payment_comp,
        tasks:    raw.task_comp,
        peers:    raw.peer_comp,
      },
      stats: {
        totalPayments:  raw.total_payments,
        tasksCompleted: raw.tasks_completed,
        endorsements:   raw.endorsements,
      },
      updatedAt: raw.updated_at,
    }
  }

  /**
   * Get all valid credentials for an agent wallet.
   */
  async getCredentials(address: string): Promise<AgentCredential[]> {
    const res = await fetch(`${this.apiUrl}/credentials/${address}`)
    if (!res.ok) throw new Error(`Credential lookup failed: ${res.status}`)
    return res.json()
  }

  /**
   * Get the top N agents by score.
   */
  async getLeaderboard(limit = 50): Promise<AgentScore[]> {
    const res = await fetch(`${this.apiUrl}/leaderboard?limit=${limit}`)
    if (!res.ok) throw new Error('Leaderboard fetch failed')
    return res.json()
  }

  /**
   * Express middleware — requires minimum score to access a route.
   * Returns 403 if the agent's score is below the threshold.
   */
  requireScore(opts: { min: number; addressHeader?: string }) {
    const self = this
    return async (req: any, res: any, next: any) => {
      const header = opts.addressHeader || 'x-agent-address'
      const address = req.headers[header]
      if (!address) return res.status(400).json({ error: 'Missing agent address header' })
      try {
        const score = await self.getScore(address)
        if (score.score < opts.min) return res.status(403).json({ error: 'Insufficient agent score', required: opts.min, actual: score.score })
        next()
      } catch {
        res.status(403).json({ error: 'Could not verify agent score' })
      }
    }
  }
}

export default ChainCred
