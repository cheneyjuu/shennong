import type { UserInfo } from './auth'

export interface WorkerRoleView {
  label: string
  badge: string
  org: string
  side: string
  color: string
  colorDark: string
  soft: string
  initial: string
}

const ROLE_VIEW: Record<string, WorkerRoleView> = {
  GRID_MEMBER: {
    label: '网格员',
    badge: 'GRID_MEMBER',
    org: '和平街道办 · 网格化服务中心',
    side: '政务端 · G',
    color: '#1B4F9C',
    colorDark: '#143C78',
    soft: '#EAF1FA',
    initial: '网'
  },
  GRID_OPERATOR: {
    label: '网格员',
    badge: 'GRID_OPERATOR',
    org: '和平街道办 · 网格化服务中心',
    side: '政务端 · G',
    color: '#1B4F9C',
    colorDark: '#143C78',
    soft: '#EAF1FA',
    initial: '网'
  },
  VOLUNTEER: {
    label: '志愿者',
    badge: 'VOLUNTEER',
    org: '盘古花园 · 业主委员会',
    side: '业主端 · B',
    color: '#E8893D',
    colorDark: '#C76E27',
    soft: '#FCF0E6',
    initial: '志'
  },
  OWNER_REPRESENTATIVE: {
    label: '业主代表',
    badge: 'OWNER_REPRESENTATIVE',
    org: '盘古花园 · 楼栋业主代表',
    side: '业主端 · B',
    color: '#2E9E5B',
    colorDark: '#237A46',
    soft: '#E8F5EE',
    initial: '代'
  },
  PROPERTY_MANAGER: {
    label: '物业经理',
    badge: 'PROPERTY_MANAGER',
    org: '盘古花园 · 物业服务中心',
    side: '服务端 · S',
    color: '#0F8B8D',
    colorDark: '#0A6668',
    soft: '#E4F4F4',
    initial: '物'
  },
  PROPERTY_STAFF: {
    label: '物业人员',
    badge: 'PROPERTY_STAFF',
    org: '盘古花园 · 物业服务中心',
    side: '服务端 · S',
    color: '#0F8B8D',
    colorDark: '#0A6668',
    soft: '#E4F4F4',
    initial: '物'
  }
}

export function getWorkerRoleView(user: UserInfo | null | undefined): WorkerRoleView {
  if (user?.role_key && ROLE_VIEW[user.role_key]) return ROLE_VIEW[user.role_key]
  return {
    label: '工作人员',
    badge: user?.role_key ?? 'WORKER',
    org: '盘古花园 · 社区治理工作组',
    side: '工作端',
    color: '#1B4F9C',
    colorDark: '#143C78',
    soft: '#EAF1FA',
    initial: '工'
  }
}

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}
