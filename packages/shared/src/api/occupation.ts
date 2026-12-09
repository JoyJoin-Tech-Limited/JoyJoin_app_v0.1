import type { ApiTransport } from './core.js'

export interface OccupationSearchMatch {
  occupationId: string
  displayName: string
  industryId: string
  confidence: number
}

export interface OccupationSearchResponse {
  query: string
  matches: OccupationSearchMatch[]
  matchSource: 'exact' | 'embedding' | 'none'
}

export function searchOccupation(
  api: ApiTransport,
  query: string
): Promise<OccupationSearchResponse> {
  return api<OccupationSearchResponse>({
    path: '/api/occupation/search',
    method: 'POST',
    data: { query },
  })
}

/**
 * Pre-reveal clarifying question for profession capture.
 *
 * Wire contract between `apps/server/src/lib/professionAsk.ts` and the
 * profession overlay. Kept here rather than declared twice so the client can
 * never drift from what the server actually sends.
 *
 * `allowSkip` is always `true` by design: the question is an offer, not a gate
 * (visual spec §4, decision Q2).
 */
export interface ProfessionAskCandidate {
  id: string
  label: string
}

export interface ProfessionAsk {
  question: string
  candidates: ProfessionAskCandidate[]
  allowSkip: true
}
