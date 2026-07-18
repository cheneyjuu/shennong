// 关联业务：读取业主本人可见的已锁定维修方案、维修点位、可信资金切片及受控附件。
import { apiGet } from './api'

export type RepairProjectWorkflowType = 'BUILDING_REPAIR' | 'COMMUNITY_PUBLIC_REPAIR'
export type RepairProjectScopeType = 'BUILDING' | 'BUILDING_UNIT' | 'COMMUNITY'
export type RepairProjectFundSource = 'BUILDING_MAINTENANCE_FUND' | 'COMMUNITY_MAINTENANCE_FUND'
export type RepairProjectGovernancePath = 'BUILDING_REPAIR_DECISION' | 'COMMUNITY_ASSEMBLY_DECISION'
export type RepairProjectFundingSourceType =
  | 'SPECIAL_MAINTENANCE_LEDGER'
  | 'PUBLIC_REVENUE_LEDGER'
  | 'LIABLE_PARTY'
  | 'DEVELOPER_WARRANTY'
  | 'OWNER_SELF_FUNDING'
export type RepairWorkPointLocationType = 'REFERENCE_ROOM' | 'COMMON_AREA'
export type RepairWorkPointCauseStatus = 'PENDING_INVESTIGATION' | 'CONFIRMED' | 'UNCONFIRMED'
export type RepairQuoteLineType =
  | 'MATERIAL_EQUIPMENT'
  | 'LABOR_SERVICE'
  | 'CONSTRUCTION_MEASURE'
  | 'TRANSPORT_CLEANUP'
  | 'OTHER'
export type RepairProjectStatus =
  | 'DRAFT'
  | 'PLAN_LOCKED'
  | 'GOVERNANCE_IN_PROGRESS'
  | 'AUTHORIZED'
  | 'CONTRACT_EFFECTIVE'
  | 'IN_PROGRESS'
  | 'PENDING_ACCEPTANCE'
  | 'COMPLETED'
  | 'WARRANTY'
  | 'ARCHIVED'
  | 'CANCELLED'

export interface OwnerRepairProjectDisclosure {
  workOrderId: number | null
  projectId: number
  projectNo: string
  projectName: string
  workflowType: RepairProjectWorkflowType
  scopeType: RepairProjectScopeType
  buildingId: number | null
  unitName: string | null
  fundSource: RepairProjectFundSource | null
  governancePath: RepairProjectGovernancePath | null
  status: RepairProjectStatus
  plan: OwnerRepairPublishedPlan
}

export interface OwnerRepairPublishedPlan {
  planId: number
  versionNo: number
  planDescription: string
  budgetTotal: number
  supplierSelectionMethod: 'COMPETITIVE_QUOTATION' | 'FRAMEWORK_SUPPLIER' | 'DIRECT_AWARD' | 'EMERGENCY_APPOINTMENT'
  supplierSelectionReason: string | null
  selectedSupplier: {
    quoteId: number
    supplierDeptId: number
    supplierName: string
    amountExcludingTax: number
    taxRate: number
    taxAmount: number
    quoteAmount: number
    quoteSummary: string | null
    quoteAttachmentId: number
    constructionPeriodDays: number | null
    warrantyDays: number | null
    selectionMethod: 'COMPETITIVE_QUOTATION' | 'FRAMEWORK_SUPPLIER' | 'DIRECT_AWARD' | 'EMERGENCY_APPOINTMENT'
    recommendationReason: string | null
    insufficientQuoteReason: string | null
    quoteLines: Array<{
      workPointId: number | null
      workPointName: string | null
      lineNo: number
      itemName: string
      lineType: RepairQuoteLineType
      workDescription: string | null
      specificationModel: string | null
      brand: string | null
      procurementMethod: string | null
      quantity: number
      unit: string
      unitPriceExcludingTax: number
      amountExcludingTax: number
      taxIncludedUnitPrice: number
      taxRate: number
      taxIncludedAmount: number
      remark: string | null
    }>
  } | null
  workPoints: Array<{
    workPointId: number
    businessName: string
    buildingId: number | null
    unitName: string | null
    locationType: RepairWorkPointLocationType
    referenceRoomId: number | null
    commonAreaName: string | null
    spaceName: string | null
    orientation: string | null
    component: string | null
    specificPart: string | null
    symptom: string
    causeStatus: RepairWorkPointCauseStatus
    causeBasis: string | null
    proposedMeasure: string
    technicalRequirements: string | null
    quantity: number | null
    unit: string | null
    preliminaryEstimatedAmount: number | null
    estimateSource: string | null
  }>
  fundingSlices: Array<{
    sourceType: RepairProjectFundingSourceType
    approvedAmount: number
  }>
  attachments: Array<{
    attachmentId: number
    purpose: 'ORIGINAL_QUOTE' | 'SITE_PHOTO' | 'OFFICIAL_DOCUMENT' | 'OTHER'
    originalFileName: string
    contentType: string
    fileSize: number
  }>
  lockedAt: string
}

export interface OwnerRepairProjectAttachmentTicket {
  attachmentId: number
  downloadUrl: string
  expiresAt: string
}

export async function getMyRepairProjectDisclosure(
  workOrderId: number
): Promise<OwnerRepairProjectDisclosure | null> {
  const result = await apiGet<OwnerRepairProjectDisclosure | null>(
    `/me/repair-projects/by-work-order/${workOrderId}`
  )
  return result ?? null
}

export function getMyRepairProjectAttachmentTicket(
  workOrderId: number,
  attachmentId: number
): Promise<OwnerRepairProjectAttachmentTicket> {
  return apiGet<OwnerRepairProjectAttachmentTicket>(
    `/me/repair-projects/by-work-order/${workOrderId}/attachments/${attachmentId}/download-ticket`
  )
}

export function getMyRepairProjectDecisionDisclosure(
  decisionId: number
): Promise<OwnerRepairProjectDisclosure | null> {
  return apiGet<OwnerRepairProjectDisclosure | null>(
    `/me/repair-projects/decisions/${decisionId}/disclosure`
  )
}

export function getMyRepairProjectDecisionAttachmentTicket(
  decisionId: number,
  attachmentId: number
): Promise<OwnerRepairProjectAttachmentTicket> {
  return apiGet<OwnerRepairProjectAttachmentTicket>(
    `/me/repair-projects/decisions/${decisionId}/attachments/${attachmentId}/download-ticket`
  )
}
