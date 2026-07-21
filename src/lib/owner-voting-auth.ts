/**
 * 关联业务：统一业主线上表决的实名认证等级和认证跳转规则。
 *
 * 普通共同决定（含维修方案、一般决议、重大决议）要求 L2；
 * 业委会选举的线上投票要求 L3 活体实名认证。
 */
export type OwnerVotingPurpose = 'COMMON_DECISION' | 'COMMITTEE_ELECTION'

export function requiredOwnerVotingAuthLevel(purpose: OwnerVotingPurpose): 2 | 3 {
  return purpose === 'COMMITTEE_ELECTION' ? 3 : 2
}

export function hasRequiredOwnerVotingAuth(
  authLevel: number,
  purpose: OwnerVotingPurpose
): boolean {
  return authLevel >= requiredOwnerVotingAuthLevel(purpose)
}

export function ownerVotingAuthPath(
  purpose: OwnerVotingPurpose,
  returnTo?: string
): string {
  const basePath = purpose === 'COMMITTEE_ELECTION'
    ? '/pages/auth/auth-l3-face/index'
    : '/pages/auth/auth-l2/index'
  return returnTo ? `${basePath}?return=${encodeURIComponent(returnTo)}` : basePath
}
