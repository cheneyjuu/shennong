/**
 * 业主投票端封装——对齐后端 OwnerVotingController（pangu-interfaces/.../OwnerVotingController.java）。
 *
 * 4 个端点：
 *   GET  /me/voting-subjects                       业主可见议题列表
 *   GET  /me/voting-subjects/{id}                  议题详情
 *   GET  /me/voting-subjects/{id}/candidates       选举类候选人列表
 *   POST /me/voting-subjects/{id}/votes            普通议题投票提交
 *
 * 业主大会按本次冻结规则支持纸质、线上实名或两者并行。业主大会的公示、
 * 全部事项、材料、本人专有部分和整包提交由 owner-assembly-disclosure 模块办理，
 * 不能复用普通单事项投票写接口。
 *
 * 投票枚举与后端一致（按 name 序列化）。
 */
import { apiGet, apiPost } from './api'

export type SubjectType = 'GENERAL' | 'MAJOR' | 'ELECTION'
export type SubjectStatus = 'DRAFT' | 'PENDING_COMMITTEE' | 'PENDING_STREET' | 'PUBLISHED' | 'VOTING' | 'CLOSED' | 'SETTLED' | 'CANCELLED'
export type VotingScope = 'COMMUNITY' | 'BUILDING' | 'UNIT'
export type VoteChoice = 'SUPPORT' | 'AGAINST' | 'ABSTAIN'
export type VoteChannel = 'ONLINE' | 'PAPER' | 'OFFLINE_PROXY'

export interface OwnerAssemblyPackage {
  packageId: number
  status: string
  /**
   * 作为旧议题列表到业主大会统一办理页的跳转标识。
   * 正式展示内容必须以业主大会披露接口的已发布快照为准。
   */
  disclosurePublished?: boolean
}

/** 业主可见议题（OwnerSubjectResponse）。 */
export interface OwnerSubject {
  subjectId: number
  title: string
  content?: string | null
  subjectType: SubjectType
  status: SubjectStatus
  scope: VotingScope
  scopeReferenceId: number | null
  voteStartAt: string | null
  voteEndAt: string | null
  clockSuspendedAt: string | null
  clockSuspendedBySubjectId: number | null
  assemblyPackage?: OwnerAssemblyPackage | null
  maxWinners?: number | null
  partyRatioFloor: number | null
  /** 当前登录业主是否已提交过有效投票；不包含选择结果和其他业主数据。 */
  voted: boolean
  voteChoice?: VoteChoice | null
}

export interface Candidate {
  candidateId: number
  subjectId: number
  uid: number
  name?: string | null
  nickName?: string | null
  manifesto?: string | null
  partyMember: boolean | number
  qualificationStatus?: string
}

export interface VoteAcknowledgement {
  voteId: number
  voted?: boolean
  votedAt?: string
}

export interface CastVoteRequest {
  /** 业主名下房产 opid（一户多房用户必传） */
  opid: number
  /** 选举投票必传：候选人 id；一般 / 重大决议传 null */
  targetId?: number | null
  choice: VoteChoice
  /** 普通重大决议必传：签名图哈希（前端 sha256） */
  signatureHash?: string | null
  /** 投票写入通道；C 端正常投票固定为 ONLINE */
  voteChannel?: VoteChannel | null
}

export function listOwnerSubjects(params: { status?: SubjectStatus; size?: number } = {}): Promise<OwnerSubject[]> {
  const q = new URLSearchParams()
  if (params.status) q.set('status', params.status)
  q.set('size', String(params.size ?? 50))
  return apiGet<OwnerSubject[]>(`/me/voting-subjects?${q.toString()}`)
}

export interface OwnerSubjectDetailResponse {
  subject: OwnerSubject
  voted: boolean
}

export async function getOwnerSubject(subjectId: number): Promise<OwnerSubject> {
  const detail = await apiGet<OwnerSubjectDetailResponse>(`/me/voting-subjects/${subjectId}`)
  return { ...detail.subject, voted: detail.voted }
}

export function listCandidates(subjectId: number): Promise<Candidate[]> {
  return apiGet<Candidate[]>(`/me/voting-subjects/${subjectId}/candidates`)
}

export function castVote(subjectId: number, req: CastVoteRequest): Promise<VoteAcknowledgement> {
  return apiPost<VoteAcknowledgement>(`/me/voting-subjects/${subjectId}/votes`, req)
}
