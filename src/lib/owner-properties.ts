/**
 * 我的房产——业主名下所有房产（c_owner_property）。
 *
 * 依赖后端：GET /me/properties（按当前登录 c_user.uid 反查）。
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
  return property.communityName ?? '盘古·和畅雅苑'
}

export async function listMyProperties(): Promise<OwnerProperty[]> {
  return apiGet<OwnerProperty[]>('/me/properties')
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
