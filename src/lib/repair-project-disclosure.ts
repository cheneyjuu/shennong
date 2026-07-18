// 关联业务：读取业主本人可见报修所关联的已锁定维修工程方案及受控附件。
import { apiGet } from './api'

export type RepairProjectWorkflowType = 'BUILDING_REPAIR' | 'COMMUNITY_PUBLIC_REPAIR'
export type RepairProjectScopeType = 'BUILDING' | 'BUILDING_UNIT' | 'COMMUNITY'
export type RepairProjectFundSource = 'BUILDING_MAINTENANCE_FUND' | 'COMMUNITY_MAINTENANCE_FUND'
export type RepairProjectGovernancePath = 'BUILDING_REPAIR_DECISION' | 'COMMUNITY_ASSEMBLY_DECISION'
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

export type RepairProjectEvidenceStage =
  | 'BEFORE_CONSTRUCTION'
  | 'MATERIAL_ENTRY'
  | 'DURING_CONSTRUCTION'
  | 'CONCEALED_WORK'
  | 'COMPLETION'
  | 'ACCEPTANCE'

export interface OwnerRepairProjectDisclosure {
  workOrderId?: number | null
  projectId: number
  projectNo: string
  projectName: string
  workflowType: RepairProjectWorkflowType
  scopeType: RepairProjectScopeType
  buildingId?: number | null
  unitName?: string | null
  fundSource: RepairProjectFundSource
  governancePath: RepairProjectGovernancePath
  status: RepairProjectStatus
  plan: OwnerRepairPublishedPlan
}

export interface OwnerRepairPublishedPlan {
  planId: number
  versionNo: number
  planDescription: string
  budgetTotal: number
  allocationRuleType: 'BY_BUILDING_AREA' | 'EQUAL_BY_ROOM'
  allocationRuleDescription: string
  supplierSelectionMethod: 'COMPETITIVE_QUOTATION' | 'FRAMEWORK_SUPPLIER' | 'DIRECT_AWARD' | 'EMERGENCY_APPOINTMENT'
  supplierSelectionReason?: string | null
  selectedSupplier?: {
    quoteId: number
    supplierDeptId: number
    supplierName: string
    quoteAmount: number
    quoteSummary?: string | null
    quoteAttachmentId: number
    constructionPeriodDays?: number | null
    warrantyDays?: number | null
    selectionMethod: 'COMPETITIVE_QUOTATION' | 'FRAMEWORK_SUPPLIER' | 'DIRECT_AWARD' | 'EMERGENCY_APPOINTMENT'
    recommendationReason?: string | null
    insufficientQuoteReason?: string | null
    quoteLines?: Array<{
      projectItemId: number
      projectItemNo: string
      lineNo: number
      itemName: string
      specificationModel?: string | null
      brand?: string | null
      quantity: number
      unit: string
      taxIncludedUnitPrice: number
      taxRate: number
      taxIncludedAmount: number
      remark?: string | null
    }>
  } | null
  constructionManagementRequirements: string
  evidenceRequirements: Array<{
    stage: RepairProjectEvidenceStage
    description: string
    required: boolean
  }>
  safetyRequirements: string
  acceptanceMethod: string
  affectedOwnerScopeDescription?: string | null
  minimumAffectedOwnerAcceptors?: number | null
  affectedOwnerPassRule?: 'ALL' | 'AT_LEAST_RATIO' | null
  affectedOwnerApprovalRatio?: number | null
  settlementMethod: 'ACTUAL_QUANTITY' | 'FIXED_TOTAL'
  plannedStartDate: string
  plannedCompletionDate: string
  warrantyDays: number
  priceReviewRequired: boolean
  paymentMilestones: Array<{
    type: 'ADVANCE' | 'PROGRESS' | 'COMPLETION' | 'WARRANTY_RELEASE'
    maximumContractRatio: number
    requiredEvidenceCodes: string[]
  }>
  items: Array<{
    itemId: number
    itemNo: string
    locationText: string
    workContent: string
    quantity: number
    unit: string
    estimatedUnitPrice: number
    estimatedAmount: number
  }>
  allocationSummary: {
    roomCount: number
    ownerCount: number
    totalBuildArea: number
  }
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
