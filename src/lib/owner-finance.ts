// 关联业务：业主首页仅展示当前小区最近一期已公示的专项维修资金收支，不以实时账目或公共收益占位。
import { apiGet } from './api'

export interface OwnerMaintenanceFundSummary {
  snapshotId: number
  period: string
  inflowAmount: number | string
  outflowAmount: number | string
  publishedAt: string
}

/**
 * 获取当前 JWT 小区上下文中最近一期已公示的专项维修资金摘要。
 *
 * 后端在无已公示快照时返回 null；这代表正常空态，不能由前端填充估算金额。
 */
export function getLatestPublishedMaintenanceFundSummary(): Promise<OwnerMaintenanceFundSummary | null> {
  return apiGet<OwnerMaintenanceFundSummary | null>('/disclosures/maintenance-fund/latest')
}
