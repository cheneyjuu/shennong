// 关联业务：对接业主报修、楼栋维修征询及维修工程受影响业主验收接口。
import { apiDelete, apiGet, apiPost, apiUpload } from './api'
import type { VotingNonResponseSummary } from './voting-result'

export type RepairSpaceScope = 'PRIVATE' | 'PUBLIC'
export type RepairPublicAreaScope = 'BUILDING' | 'COMMUNITY'

export type RepairStatus =
  | 'SUBMITTED'
  | 'PENDING_VERIFY'
  | 'NEED_MANUAL_LOCATION'
  | 'VERIFIED'
  | 'ASSIGNED'
  | 'SURVEYING'
  | 'SURVEY_COMPLETED'
  | 'PROJECT_LINKED'
  | 'QUOTE_COLLECTING'
  | 'QUOTE_SUBMITTED'
  | 'SUPPLIER_RECOMMENDED'
  | 'PLAN_SUBMITTED'
  | 'LOCAL_DECISION_PENDING'
  | 'LOCAL_DECISION_PASSED'
  | 'ASSEMBLY_DECISION_PENDING'
  | 'APPROVAL_DOCUMENT_PREPARING'
  | 'PRICE_REVIEW_PENDING'
  | 'GOVERNANCE_PENDING'
  | 'GOVERNANCE_CONFIRMED'
  | 'SEALED'
  | 'CONTRACT_SIGNING'
  | 'CONTRACT_EFFECTIVE'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'PENDING_ACCEPTANCE'
  | 'ACCEPTANCE_EXCEPTION'
  | 'RECTIFICATION_REQUIRED'
  | 'COMPLETED'
  | 'EVALUATED'
  | 'ARCHIVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'SUSPENDED'
  | 'ESCALATED'
  | 'REASSIGN_REQUIRED'
  | 'PLAN_REVISION_REQUIRED'
  | 'CHANGE_REVIEW_PENDING'
  | 'PAYMENT_EXCEPTION'
  | 'HANDOVER_LOCK'
  | 'EMERGENCY_REPORTED'
  | 'EMERGENCY_MITIGATION'
  | 'EMERGENCY_PLAN_PENDING'
  | 'EMERGENCY_REPAIRING'

export interface RepairWorkOrder {
  workOrderId: number
  orderNo: string
  tenantId: number
  title: string
  description?: string | null
  source: string
  spaceScope: RepairSpaceScope
  publicAreaScope?: RepairPublicAreaScope | null
  status: RepairStatus
  reporterAccountId: number
  reporterUid?: number | null
  reporterUserId?: number | null
  roomId?: number | null
  buildingId?: number | null
  locationText?: string | null
  needManualLocation: boolean
  locationLocked: boolean
  assignedUserId?: number | null
  assigneeRoleKey?: string | null
  assigneeDeptId?: number | null
  category?: string | null
  riskLevel?: string | null
  surveySummary?: string | null
  planBudget?: number | null
  fundSource?: string | null
  fundGateBlocked: boolean
  satisfactionScore?: number | null
  satisfactionComment?: string | null
  version: number
  createTime: string
  updateTime: string
}

export interface RepairEvent {
  eventId: number
  workOrderId: number
  action: string
  fromStatus?: RepairStatus | null
  toStatus?: RepairStatus | null
  actorAccountId?: number | null
  actorIdentityType?: string | null
  actorIdentityId?: number | null
  remark?: string | null
  payloadJson?: string | null
  createTime: string
}

export interface RepairLocationOptions {
  communities: RepairLocationCommunityOption[]
}

export interface RepairDecisionRoom {
  roomId: number
  buildArea: number
}

export interface RepairOwnerLocalDecision {
  decisionId: number
  workOrderId: number
  orderNo: string
  title: string
  locationText?: string | null
  surveySummary?: string | null
  scopeLabel?: string | null
  opid: number
  roomId: number
  roomName: string
  buildArea: number
  supplierName: string
  quoteAmount: number
  quoteSummary?: string | null
  quoteAttachmentId?: number | null
  myChoice?: 'AGREE' | 'DISAGREE' | 'ABSTAIN' | null
}

/** 统一维修表决任务；一个项目可因业主名下多个专有部分返回多条本人权利记录。 */
export interface RepairProjectVotingTask {
  projectId: number
  planId: number
  projectNo: string
  projectName: string
  subjectId: number
  executionPackageId: number
  roomId: number
  opid: number
  buildingName: string
  unitName?: string | null
  roomName: string
  collectionMode: 'PAPER' | 'ONLINE_WITH_PAPER_ASSISTANCE' | 'PAPER_AND_ONLINE'
  status: 'PREPARED' | 'VOTING' | 'SETTLED' | 'VOIDED'
  result?: 'PASSED' | 'FAILED' | null
  packageHash: string
  voteStartAt: string
  voteEndAt: string
}

export interface RepairProjectVotingDisclosure {
  projectId: number
  projectNo: string
  projectName: string
  plan: { planId: number; versionNo: number; description: string; budgetTotal: number }
  subject: { subjectId: number; title: string; content: string }
  result?: {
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
  collectionMode: RepairProjectVotingTask['collectionMode']
  status: 'FROZEN' | 'VOTING' | 'CLOSED' | 'SETTLED' | 'VOIDED'
  packageHash: string
  voteStartAt: string
  voteEndAt: string
  properties: RepairProjectVotingTask[]
  progress: {
    collectionMode: RepairProjectVotingTask['collectionMode']
    packageHash: string
    properties: Array<{
      opid: number
      acknowledged: boolean
      receipt?: { submissionId: number; confirmationHash: string; submittedAt: string } | null
      paperAssistance?: { requestId: number; status: string } | null
      participated: boolean
      participationChannel?: 'PAPER' | 'ONLINE' | null
      paperDeliveryStatus: 'NOT_REGISTERED' | 'PENDING_REVIEW' | 'CONFIRMED' | 'REJECTED'
      paperBallotStatus: 'NOT_RECEIVED' | 'RECEIVED' | 'IN_ENTRY' | 'COMPLETED' | 'VOIDED'
    }>
  }
  workPoints: Array<{ workPointId: number; businessName: string; proposedMeasure?: string | null }>
  attachments: Array<{ attachmentId: number; purpose: string; originalFileName: string; contentType: string; fileSize: number }>
}

export interface RepairAttachmentPreviewTicket {
  attachmentId: number
  originalFileName: string
  contentType: string
  actualSize: number
  previewUrl: string
  pagePreviewUrls?: string[]
  converted: boolean
  expiresAt: string
}

export type RepairAttachmentKind = 'OWNER_REPORT_IMAGE' | 'LOCATION_IMAGE' | 'SURVEY_IMAGE' | 'SURVEY_VIDEO'

export interface RepairAttachment {
  attachmentId: number
  attachmentKind: RepairAttachmentKind
  originalFileName: string
  contentType: string
  actualSize: number
  etag: string
  status: 'READY' | 'BOUND'
}

export interface RepairLocationCommunityOption {
  tenantId: number
  communityName: string
  buildings: RepairLocationBuildingOption[]
}

export interface RepairLocationBuildingOption {
  buildingId: number
  buildingName: string
  units: RepairLocationUnitOption[]
}

export interface RepairLocationUnitOption {
  unitName: string
  rooms: RepairLocationRoomOption[]
}

export interface RepairLocationRoomOption {
  roomId: number
  roomName: string
}

export interface PageResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
}

export type RepairProjectAcceptanceConclusion = 'PASSED' | 'RECTIFICATION_REQUIRED'

export type RepairProjectAcceptanceRole =
  | 'AFFECTED_OWNER'
  | 'BUILDING_LEADER'
  | 'COMMITTEE_EXECUTIVE_APPROVER'
  | 'COMMITTEE_SEAL_OPERATOR'
  | 'PROPERTY_TECHNICAL_COSIGNER'
  | 'THIRD_PARTY_TECHNICAL_COSIGNER'

export interface RepairProjectAcceptanceRequirement {
  requirementCode: string
  businessName: string
  eligibleRoles: RepairProjectAcceptanceRole[]
  minimumPassingCount: number
  evidenceRequired: boolean
}

export interface RepairProjectAcceptancePolicy {
  policyId: number
  projectId: number
  planId: number
  workflowType: 'BUILDING_REPAIR' | 'COMMUNITY_PUBLIC_REPAIR'
  policyHash: string
  acceptanceMethod: string
  requirements: RepairProjectAcceptanceRequirement[]
  finalizerRoles: RepairProjectAcceptanceRole[]
  basisAttachmentIds: number[]
  basisSummary: string
  affectedOwnerCount: number
  minimumAffectedOwnerParticipants: number
  affectedOwnerPassRule: 'ALL' | 'AT_LEAST_RATIO'
  affectedOwnerApprovalRatio: number
}

export interface RepairProjectAcceptanceRound {
  acceptanceId: number
  roundNo: number
  status: 'COLLECTING' | 'RECTIFICATION_REQUIRED' | 'PASSED'
  submittedAt: string
  completedAt?: string | null
}

export interface RepairProjectAcceptanceParty {
  partyId: number
  partyRole: RepairProjectAcceptanceRole
  roomId?: number | null
  participantName: string
  conclusion: RepairProjectAcceptanceConclusion
  opinion?: string | null
  evidenceAttachmentId?: number | null
  submittedAt: string
}

export interface RepairProjectAcceptanceSummary {
  participatingAffectedOwnerCount: number
  passedAffectedOwnerCount: number
  rectificationCount: number
  buildingLeaderPassed: boolean
  committeeExecutivePassed: boolean
  committeeSealApplied: boolean
  propertyTechnicalCosigned: boolean
  thirdPartyTechnicalCosigned: boolean
}

export interface RepairProjectAcceptanceEvidence {
  attachmentId: number
  originalFileName: string
  contentType: string
  actualSize: number
}

export interface RepairProjectAcceptanceTask {
  projectId: number
  projectName: string
  policy: RepairProjectAcceptancePolicy
  round: RepairProjectAcceptanceRound
  affectedRoomIds: number[]
  currentSubmission?: RepairProjectAcceptanceParty | null
  summary: RepairProjectAcceptanceSummary
}

export const REPAIR_STATUS_LABEL: Record<RepairStatus, string> = {
  SUBMITTED: '已提交',
  PENDING_VERIFY: '待现场核验',
  NEED_MANUAL_LOCATION: '待补充位置',
  VERIFIED: '已核验',
  ASSIGNED: '已派单',
  SURVEYING: '勘验中',
  SURVEY_COMPLETED: '勘验已完成',
  PROJECT_LINKED: '已转维修工程项目',
  QUOTE_COLLECTING: '询价中',
  QUOTE_SUBMITTED: '已报价',
  SUPPLIER_RECOMMENDED: '已定供应商',
  PLAN_SUBMITTED: '方案已提交',
  LOCAL_DECISION_PENDING: '楼栋表决中',
  LOCAL_DECISION_PASSED: '楼栋表决已通过',
  ASSEMBLY_DECISION_PENDING: '业主大会表决中',
  APPROVAL_DOCUMENT_PREPARING: '报审文件编制中',
  PRICE_REVIEW_PENDING: '待审价',
  GOVERNANCE_PENDING: '治理审批中',
  GOVERNANCE_CONFIRMED: '业委会已确认',
  SEALED: '已盖章',
  CONTRACT_SIGNING: '合同签署中',
  CONTRACT_EFFECTIVE: '合同已生效',
  APPROVED: '已批准',
  IN_PROGRESS: '施工中',
  PENDING_ACCEPTANCE: '待验收',
  ACCEPTANCE_EXCEPTION: '验收例外待处理',
  RECTIFICATION_REQUIRED: '需整改',
  COMPLETED: '已完成',
  EVALUATED: '已评价',
  ARCHIVED: '已归档',
  REJECTED: '已驳回',
  CANCELLED: '已撤销',
  SUSPENDED: '已暂停',
  ESCALATED: '已升级',
  REASSIGN_REQUIRED: '需改派',
  PLAN_REVISION_REQUIRED: '方案需修改',
  CHANGE_REVIEW_PENDING: '变更审核中',
  PAYMENT_EXCEPTION: '支付异常',
  HANDOVER_LOCK: '交接锁定',
  EMERGENCY_REPORTED: '应急已报告',
  EMERGENCY_MITIGATION: '应急止损中',
  EMERGENCY_PLAN_PENDING: '应急方案待审',
  EMERGENCY_REPAIRING: '应急抢修中'
}

export function isRepairClosed(status: RepairStatus): boolean {
  return ['ARCHIVED', 'REJECTED', 'CANCELLED'].includes(status)
}

export function formatRepairPlace(order: RepairWorkOrder): string {
  if (order.locationText) return order.locationText
  if (order.spaceScope === 'PRIVATE') return '已关联报修房产'
  return '公共区域待定位'
}

function queryString(params: Record<string, string | number | null | undefined>): string {
  const query = Object.entries(params)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

export function listMyRepairs(): Promise<RepairWorkOrder[]> {
  return apiGet<RepairWorkOrder[]>('/me/repairs')
}

export function getMyRepair(workOrderId: number): Promise<RepairWorkOrder> {
  return apiGet<RepairWorkOrder>(`/me/repairs/${workOrderId}`)
}

export function listMyRepairLocalDecisions(): Promise<RepairOwnerLocalDecision[]> {
  return apiGet<RepairOwnerLocalDecision[]>('/me/repair-local-decisions')
}

export function submitMyRepairLocalDecisionVote(
  decisionId: number,
  input: { opid: number; choice: 'AGREE' | 'DISAGREE' | 'ABSTAIN' }
): Promise<RepairOwnerLocalDecision> {
  return apiPost<RepairOwnerLocalDecision>(`/me/repair-local-decisions/${decisionId}/votes`, input)
}

export function listMyRepairProjectVotingTasks(): Promise<RepairProjectVotingTask[]> {
  return apiGet<RepairProjectVotingTask[]>('/me/repair-projects/voting-tasks')
}

export function getMyRepairProjectVoting(projectId: number): Promise<RepairProjectVotingDisclosure> {
  return apiGet<RepairProjectVotingDisclosure>(`/me/repair-projects/${projectId}/voting`)
}

export function acknowledgeMyRepairProjectVoting(
  projectId: number,
  input: { opid: number; packageHash: string; confirmed: boolean }
): Promise<unknown> {
  return apiPost(`/me/repair-projects/${projectId}/voting/acknowledgements`, input)
}

export function submitMyRepairProjectVoting(
  projectId: number,
  idempotencyKey: string,
  input: {
    opid: number
    packageHash: string
    confirmed: boolean
    decisions: Array<{ subjectId: number; choice: 'SUPPORT' | 'AGAINST' | 'ABSTAIN' }>
  }
): Promise<{ submissionId: number; confirmationHash: string; submittedAt: string }> {
  return apiPost(`/me/repair-projects/${projectId}/voting/ballots`, input, {
    headers: { 'Idempotency-Key': idempotencyKey }
  })
}

export function requestMyRepairPaperAssistance(
  projectId: number,
  input: { opid: number; packageHash: string }
): Promise<{ requestId: number; status: string }> {
  return apiPost(`/me/repair-projects/${projectId}/voting/paper-assistance`, input)
}

export function withdrawMyRepairPaperAssistance(
  projectId: number,
  requestId: number,
  input: { opid: number; packageHash: string }
): Promise<{ requestId: number; status: string }> {
  return apiPost(`/me/repair-projects/${projectId}/voting/paper-assistance/${requestId}/withdraw`, input)
}

export function getMyRepairProjectVotingAttachmentTicket(
  projectId: number,
  attachmentId: number
): Promise<{ attachmentId: number; downloadUrl: string; expiresAt: string }> {
  return apiGet(`/me/repair-projects/${projectId}/voting/attachments/${attachmentId}/download-ticket`)
}

export function getMyRepairDecisionQuotePreview(
  decisionId: number,
  opid: number
): Promise<RepairAttachmentPreviewTicket> {
  return apiGet<RepairAttachmentPreviewTicket>(
    `/me/repair-local-decisions/${decisionId}/quote-preview?opid=${encodeURIComponent(String(opid))}`
  )
}

export function createPrivateRepair(input: {
  opid: number
  title: string
  description?: string
  category?: string
}): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>('/me/repairs/private', input)
}

export function createPublicRepair(input: {
  publicAreaScope: RepairPublicAreaScope
  buildingId?: number | null
  locationText?: string
  title: string
  description?: string
  category?: string
}): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>('/me/repairs/public', input)
}

/** 关联业务：业主发起报修后，将本地现场照片上传并固化到本人创建的工单。 */
export function uploadMyRepairAttachment(
  workOrderId: number,
  input: { filePath: string; contentType: string }
): Promise<RepairAttachment> {
  return apiUpload<RepairAttachment>(`/me/repairs/${workOrderId}/attachments`, input.filePath, 'file', {
    contentType: input.contentType
  })
}

export function evaluateRepair(
  workOrderId: number,
  input: { satisfactionScore: number; comment?: string }
): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>(`/me/repairs/${workOrderId}/evaluation`, input)
}

export function listMyRepairProjectAcceptanceTasks(): Promise<RepairProjectAcceptanceTask[]> {
  return apiGet<RepairProjectAcceptanceTask[]>('/me/repair-projects/acceptance-tasks')
}

export function getMyRepairProjectAcceptanceTask(projectId: number): Promise<RepairProjectAcceptanceTask> {
  return apiGet<RepairProjectAcceptanceTask>(`/me/repair-projects/${projectId}/acceptance`)
}

export function submitMyRepairProjectAcceptance(
  projectId: number,
  input: {
    roomId: number
    participantName: string
    conclusion: RepairProjectAcceptanceConclusion
    opinion?: string
    evidenceAttachmentId?: number
  }
): Promise<RepairProjectAcceptanceParty> {
  return apiPost<RepairProjectAcceptanceParty>(`/me/repair-projects/${projectId}/acceptance`, input)
}

/** 关联业务：受影响业主按实施方案要求上传本人现场验收照片，作为验收结论的原始证据。 */
export function uploadMyRepairProjectAcceptanceEvidence(
  projectId: number,
  filePath: string
): Promise<RepairProjectAcceptanceEvidence> {
  return apiUpload<RepairProjectAcceptanceEvidence>(
    `/me/repair-projects/${projectId}/acceptance/attachments`,
    filePath,
    'file',
    {}
  )
}

export function pageRepairWorkOrders(params: {
  status?: string
  scope?: string
  keyword?: string
  page?: number
  size?: number
} = {}): Promise<PageResponse<RepairWorkOrder>> {
  return apiGet<PageResponse<RepairWorkOrder>>(
    `/admin/repair-work-orders${queryString({
      status: params.status === 'ALL' ? undefined : params.status,
      scope: params.scope === 'ALL' ? undefined : params.scope,
      keyword: params.keyword,
      page: params.page ?? 1,
      size: params.size ?? 20
    })}`
  )
}

export function listRepairEvents(workOrderId: number): Promise<RepairEvent[]> {
  return apiGet<RepairEvent[]>(`/admin/repair-work-orders/${workOrderId}/events`)
}

export function listRepairLocationOptions(): Promise<RepairLocationOptions> {
  return apiGet<RepairLocationOptions>('/admin/repair-work-orders/location-options')
}

export function listRepairDecisionRooms(workOrderId: number): Promise<RepairDecisionRoom[]> {
  return apiGet<RepairDecisionRoom[]>(`/admin/repair-work-orders/${workOrderId}/local-decision-rooms`)
}

export function repairAction(
  workOrderId: number,
  action: string,
  body: unknown = {}
): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>(`/admin/repair-work-orders/${workOrderId}/${action}`, body)
}

export async function uploadRepairAttachment(
  workOrderId: number,
  input: {
    attachmentKind: RepairAttachmentKind
    filePath: string
    contentType: string
  }
): Promise<RepairAttachment> {
  return apiUpload<RepairAttachment>(
    `/admin/repair-work-orders/${workOrderId}/attachments`,
    input.filePath,
    'file',
    {
      attachmentKind: input.attachmentKind,
      contentType: input.contentType
    }
  )
}

export function deleteRepairAttachment(workOrderId: number, attachmentId: number): Promise<void> {
  return apiDelete<void>(`/admin/repair-work-orders/${workOrderId}/attachments/${attachmentId}`)
}
