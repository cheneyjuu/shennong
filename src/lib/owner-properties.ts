/**
 * 关联业务：业主查询当前小区房产、跨小区房产组合，并在房产绑定流程中确认产权身份。
 *
 * 当前小区房产依赖 GET /me/properties；跨小区候选依赖 GET /me/property-portfolio。
 */
import { apiGet, apiPost } from './api'

export interface OwnerProperty {
  opid: number
  uid: number
  tenantId: number
  buildingId: number
  unitName?: string
  roomId: number
  communityName?: string
  buildingName?: string
  roomName?: string
  buildAreaSqm: number
  isJointOwnership: number
  isVotingDelegate: number
  accountStatus: number
  verifyType?: string
  verifyStatus?: string
}

export interface PropertyBindingOptions {
  communities: CommunityOption[]
}

export interface CommunityOption {
  tenantId: number
  communityName: string
  buildings: BuildingOption[]
}

export interface BuildingOption {
  buildingId: number
  buildingName: string
  units: UnitOption[]
}

export interface UnitOption {
  unitName: string
  rooms: RoomOption[]
}

export interface RoomOption {
  rosterId: number
  roomId: number
  roomName: string
  buildArea: number
  /** 当前登录账号的实名姓名与手机号均与该名册登记一致。 */
  identityMatched: boolean
}

export interface PropertyBindingSubmitResult {
  status: 'BOUND' | 'NEED_EVIDENCE' | 'PENDING_VERIFY'
  claimId?: number
  opid?: number
  message: string
}

export interface PropertyBindingClaim {
  claimId: number
  tenantId: number
  buildingName: string
  unitName: string
  roomName: string
  applicantRealName?: string
  applicantPhone?: string
  matchResult?: string
  claimStatus: 'AUTO_APPROVED' | 'PENDING_VERIFY' | 'APPROVED' | 'REJECTED'
  rejectReason?: string | null
  boundOpid?: number | null
  createTime: string
  reviewedAt?: string | null
}

export function ownerPropertyTitle(property: OwnerProperty): string {
  const building = property.buildingName ?? `${property.buildingId} 号楼`
  const unit = property.unitName ? ` ${property.unitName}` : ''
  const room = property.roomName ?? `${property.roomId} 室`
  return `${building}${unit} ${room}`
}

export function ownerPropertyCommunity(property: OwnerProperty): string {
  return property.communityName?.trim() || '未返回小区名称'
}

export async function listMyProperties(): Promise<OwnerProperty[]> {
  return apiGet<OwnerProperty[]>('/me/properties')
}

/**
 * 查询当前自然人名下的跨小区房产组合。
 * 该列表只用于展示切换候选，真正切换租户仍由后端 switch-tenant 校验并重签 token。
 */
export async function listMyPropertyPortfolio(): Promise<OwnerProperty[]> {
  return apiGet<OwnerProperty[]>('/me/property-portfolio')
}

export function listPropertyBindingOptions(): Promise<PropertyBindingOptions> {
  return apiGet<PropertyBindingOptions>('/me/property-bindings/options')
}

export function submitPropertyBindingClaim(input: {
  rosterId: number
  jointOwnership: boolean
  votingDelegate: boolean
  proofType?: string
  proofImagesBase64?: string[]
}): Promise<PropertyBindingSubmitResult> {
  return apiPost<PropertyBindingSubmitResult>('/me/property-bindings/claims', input)
}

export function listPropertyBindingClaims(): Promise<PropertyBindingClaim[]> {
  return apiGet<PropertyBindingClaim[]>('/me/property-bindings/claims')
}
