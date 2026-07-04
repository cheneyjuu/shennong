import { apiGet, apiPost } from './api'

export type RepairSpaceScope = 'PRIVATE' | 'PUBLIC'

export type RepairStatus =
  | 'SUBMITTED'
  | 'PENDING_VERIFY'
  | 'NEED_MANUAL_LOCATION'
  | 'VERIFIED'
  | 'ASSIGNED'
  | 'SURVEYING'
  | 'PLAN_SUBMITTED'
  | 'GOVERNANCE_PENDING'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'PENDING_ACCEPTANCE'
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

export interface RepairWorkOrder {
  workOrderId: number
  orderNo: string
  tenantId: number
  title: string
  description?: string | null
  source: string
  spaceScope: RepairSpaceScope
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
  createTime: string
}

export interface PageResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
}

export const REPAIR_STATUS_LABEL: Record<RepairStatus, string> = {
  SUBMITTED: '已提交',
  PENDING_VERIFY: '待现场核验',
  NEED_MANUAL_LOCATION: '待补充位置',
  VERIFIED: '已核验',
  ASSIGNED: '已派单',
  SURVEYING: '初勘中',
  PLAN_SUBMITTED: '方案已提交',
  GOVERNANCE_PENDING: '治理审批中',
  APPROVED: '已批准',
  IN_PROGRESS: '施工中',
  PENDING_ACCEPTANCE: '待验收',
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
  HANDOVER_LOCK: '交接锁定'
}

export function isRepairClosed(status: RepairStatus): boolean {
  return ['ARCHIVED', 'REJECTED', 'CANCELLED'].includes(status)
}

export function formatRepairPlace(order: RepairWorkOrder): string {
  if (order.spaceScope === 'PRIVATE') return `房屋 ${order.roomId ?? '-'}`
  if (order.buildingId != null) return `楼栋 ${order.buildingId}`
  return order.locationText || '待现场定位'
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

export function createPrivateRepair(input: {
  opid: number
  title: string
  description?: string
  category?: string
  evidenceText?: string
}): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>('/me/repairs/private', input)
}

export function createPublicRepair(input: {
  buildingId?: number | null
  locationText?: string
  title: string
  description?: string
  category?: string
  evidenceText?: string
}): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>('/me/repairs/public', input)
}

export function evaluateRepair(
  workOrderId: number,
  input: { satisfactionScore: number; comment?: string }
): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>(`/me/repairs/${workOrderId}/evaluation`, input)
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

export function repairAction(
  workOrderId: number,
  action: string,
  body: unknown = {}
): Promise<RepairWorkOrder> {
  return apiPost<RepairWorkOrder>(`/admin/repair-work-orders/${workOrderId}/${action}`, body)
}
