/**
 * 工作端「我的责任田」+ 业主名册查询。
 *
 * 端点：
 *   GET /admin/building-assignments/users/me/buildings（被分配者视角，依赖 PR-D，USE_MOCK 时 stub）
 *   GET /owners?page=&size=&buildingId=（OwnerController.list，靠后端 @DataScope 注入 building_id IN(...)
 *       自动收口到当前网格员/志愿者的责任田楼栋）
 */
import env from '@/config/env'
import { apiGet } from './api'

export interface MyBuilding {
  buildingId: number
  /** 该楼栋户数（统计自 c_owner_property） */
  unitCount: number
  /** 该楼栋本月催票完成率（mock 字段，待催票模块就绪后由后端补） */
  reminderCompletionRate?: number
}

export interface OwnerProfile {
  uid: number
  /** 脱敏姓名（后端返回，前端不再处理） */
  nickName: string
  phoneMasked: string
  buildingId: number
  roomId: number
  buildAreaSqm: number
  authLevel: number
  /** 是否已对当前议题投票——依赖 PR-C，USE_MOCK 时前端 stub */
  votedCurrent?: boolean
}

export async function listMyBuildings(): Promise<MyBuilding[]> {
  if (env.USE_MOCK) {
    return [
      { buildingId: 30001, unitCount: 24, reminderCompletionRate: 0.83 },
      { buildingId: 30002, unitCount: 28, reminderCompletionRate: 0.5 },
      { buildingId: 30003, unitCount: 32, reminderCompletionRate: 0.25 }
    ]
  }
  return apiGet<MyBuilding[]>('/admin/building-assignments/users/me/buildings')
}

export async function listOwnersByBuilding(buildingId: number): Promise<OwnerProfile[]> {
  if (env.USE_MOCK) {
    const seed = (buildingId % 100) * 10
    return Array.from({ length: 8 }, (_, i) => ({
      uid: 70000 + seed + i,
      nickName: `业${seed + i}**`,
      phoneMasked: `138****${(seed + i).toString().padStart(4, '0')}`,
      buildingId,
      roomId: 100 * (i + 1) + 1,
      buildAreaSqm: 90 + i * 5.5,
      authLevel: i % 3 === 0 ? 1 : 2,
      votedCurrent: i % 2 === 0
    }))
  }
  return apiGet<OwnerProfile[]>(`/owners?buildingId=${buildingId}&page=1&size=100`)
}
