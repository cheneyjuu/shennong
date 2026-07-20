// 关联业务：统一表达表决结果中的实际有效票和依生效规则认定的未反馈票。
export type VotingNonResponsePolicy = 'NOT_PARTICIPATED' | 'FOLLOW_MAJORITY' | 'ABSTAIN'

export interface VotingSourceTally {
  participatingArea: number
  participatingOwnerCount: number
  supportArea: number
  supportOwnerCount: number
  againstArea: number
  againstOwnerCount: number
  abstainArea: number
  abstainOwnerCount: number
}

export interface VotingNonResponseSummary {
  policy: VotingNonResponsePolicy
  eligibleOwnerCount: number
  eligibleArea: number
  majorityChoice: 'SUPPORT' | 'AGAINST' | 'ABSTAIN' | null
  derivationAggregateHash: string
  actual: VotingSourceTally
  deemed: VotingSourceTally
}
