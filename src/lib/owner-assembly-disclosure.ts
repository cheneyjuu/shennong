// 关联业务：业主查看已发布的业主大会材料，并按冻结名册完成线上、纸质或混合表决。
import { apiGet, apiPost } from './api'
import type { VotingNonResponseSummary } from './voting-result'

export type OwnersAssemblyDisclosureStage =
  | 'PUBLIC_NOTICE'
  | 'PAPER_VOTING'
  | 'ONLINE_VOTING'
  | 'PAPER_AND_ONLINE_VOTING'
  | 'RESULT_FORMED'

export type OwnersAssemblyVoteChoice = 'SUPPORT' | 'AGAINST' | 'ABSTAIN'

export interface OwnersAssemblyDisclosureMaterial {
  materialId: number
  fileName: string
  contentType: string | null
  fileSize: number | null
  contentSha256?: string | null
}

export interface OwnersAssemblyPublicNotice extends OwnersAssemblyDisclosureMaterial {
  contentSha256: string | null
  publishedAt: string | null
}

export interface OwnersAssemblyDisclosureSubject {
  subjectId: number
  subjectType: 'GENERAL' | 'MAJOR'
  title: string
  content: string | null
  status: string
  result: {
    quorumSatisfied: boolean
    passed: boolean
    totalArea: number
    totalOwnerCount: number
    participatingArea: number
    participatingOwnerCount: number
    supportArea?: number | null
    supportOwnerCount?: number | null
    againstArea?: number | null
    againstOwnerCount?: number | null
    abstainArea?: number | null
    abstainOwnerCount?: number | null
    nonResponse?: VotingNonResponseSummary | null
  } | null
}

export interface OwnersAssemblyDisclosureRule {
  meetingForm: 'WRITTEN_CONSULTATION' | 'INTERNET' | 'ONLINE_AND_OFFLINE'
  votingChannel: 'PAPER_ONLY' | 'ONLINE_ONLY' | 'PAPER_AND_ONLINE'
  planPublicityDays: number
  meetingNoticeDays: number
  resultAnnouncementDays: number
  validDeliveryMethods: string[]
  nonResponsePolicy: 'NOT_PARTICIPATED' | 'FOLLOW_MAJORITY' | 'ABSTAIN'
  paperBallotSealRequired: boolean
}

export interface OwnersAssemblyPropertyProgress {
  opid: number
  buildingId: number
  roomId: number
  buildingName: string
  unitName: string | null
  roomName: string
  onlineAcknowledged: boolean
  submitted: boolean
  receiptId: number | null
  confirmationHash: string | null
  submittedAt: string | null
  paperAssistanceRequestId: number | null
  paperAssistanceStatus: 'NOT_REQUESTED' | 'REQUESTED' | 'FULFILLED' | 'WITHDRAWN'
  participated: boolean
  participationChannel: 'PAPER' | 'ONLINE' | null
  paperDeliveryStatus: 'NOT_REGISTERED' | 'PENDING_REVIEW' | 'CONFIRMED' | 'REJECTED'
  paperBallotStatus: 'NOT_RECEIVED' | 'RECEIVED' | 'IN_ENTRY' | 'COMPLETED' | 'VOIDED'
}

export interface OwnersAssemblyDisclosureParticipation {
  eligible: boolean
  participated: boolean
  participatedAt: string | null
  eligiblePropertyCount: number
  expectedDecisionCount: number
  countedDecisionCount: number
  packageHash: string | null
  paper: {
    deliveryStatus: string
    ballotStatus: string
  }
  properties: OwnersAssemblyPropertyProgress[]
}

/** 所有材料、事项、规则口径和本人进度均来自服务端冻结的正式表决包。 */
export interface OwnersAssemblyDisclosure {
  packageId: number
  assemblyTitle: string
  stage: OwnersAssemblyDisclosureStage
  publicNotice: OwnersAssemblyPublicNotice
  planAttachments: OwnersAssemblyDisclosureMaterial[]
  paperBallotTemplate: OwnersAssemblyDisclosureMaterial
  subjects: OwnersAssemblyDisclosureSubject[]
  rule: OwnersAssemblyDisclosureRule
  publicNoticeStartAt: string | null
  publicNoticeEndAt: string | null
  voteStartAt: string | null
  voteEndAt: string | null
  votingInstruction: string
  participation: OwnersAssemblyDisclosureParticipation
}

export interface OwnersAssemblyMaterialDownloadTicket {
  materialId: number
  originalFileName: string
  contentType: string | null
  fileSize: number | null
  downloadUrl: string
  expiresAt: string
}

export interface OwnersAssemblyOnlineReceipt {
  submissionId: number
  confirmationHash: string
  submittedAt: string
}

export function getOwnerAssemblyDisclosure(packageId: number): Promise<OwnersAssemblyDisclosure> {
  return apiGet<OwnersAssemblyDisclosure>(`/me/owners-assembly-disclosures/${packageId}`)
}

export function getOwnerAssemblyMaterialDownloadTicket(
  packageId: number,
  materialId: number
): Promise<OwnersAssemblyMaterialDownloadTicket> {
  return apiGet<OwnersAssemblyMaterialDownloadTicket>(
    `/me/owners-assembly-disclosures/${packageId}/materials/${materialId}/download-ticket`
  )
}

export function acknowledgeOwnerAssemblyMaterials(
  packageId: number,
  input: { opid: number; packageHash: string; confirmed: boolean }
): Promise<unknown> {
  return apiPost(`/me/owners-assembly-disclosures/${packageId}/online-acknowledgements`, input)
}

export function submitOwnerAssemblyOnlineBallot(
  packageId: number,
  idempotencyKey: string,
  input: {
    opid: number
    packageHash: string
    confirmed: boolean
    decisions: Array<{ subjectId: number; choice: OwnersAssemblyVoteChoice }>
  }
): Promise<OwnersAssemblyOnlineReceipt> {
  return apiPost(`/me/owners-assembly-disclosures/${packageId}/online-ballots`, input, {
    headers: { 'Idempotency-Key': idempotencyKey }
  })
}

export function requestOwnerAssemblyPaperAssistance(
  packageId: number,
  input: { opid: number; packageHash: string }
): Promise<{ requestId: number; status: string }> {
  return apiPost(`/me/owners-assembly-disclosures/${packageId}/paper-assistance-requests`, input)
}

export function withdrawOwnerAssemblyPaperAssistance(
  packageId: number,
  requestId: number,
  input: { opid: number; packageHash: string }
): Promise<{ requestId: number; status: string }> {
  return apiPost(
    `/me/owners-assembly-disclosures/${packageId}/paper-assistance-requests/${requestId}/withdraw`,
    input
  )
}
