/**
 * 我的房产——业主名下所有房产（c_owner_property）。
 *
 * 依赖后端 PR-B：GET /me/properties（按当前登录 c_user.uid 反查）。
 * USE_MOCK=true 时返回前端 stub 数据。
 */
import env from '@/config/env'
import { apiGet } from './api'

export interface OwnerProperty {
  opid: number
  uid: number
  tenantId: number
  buildingId: number
  roomId: number
  buildAreaSqm: number
  isJointOwnership: number
  isVotingDelegate: number
  accountStatus: number
}

export async function listMyProperties(): Promise<OwnerProperty[]> {
  if (env.USE_MOCK) {
    // mock：模拟一户两房（演示一户多房切换器）
    return [
      {
        opid: 10001,
        uid: 70001,
        tenantId: 10001,
        buildingId: 30001,
        roomId: 301,
        buildAreaSqm: 113.5,
        isJointOwnership: 0,
        isVotingDelegate: 1,
        accountStatus: 1
      },
      {
        opid: 10002,
        uid: 70001,
        tenantId: 10001,
        buildingId: 30002,
        roomId: 502,
        buildAreaSqm: 96.2,
        isJointOwnership: 1,
        isVotingDelegate: 0,
        accountStatus: 1
      }
    ]
  }
  // 待 PR-B 合并
  return apiGet<OwnerProperty[]>('/me/properties')
}
