/**
 * 全局状态——Zustand store。与 yaochi useStore 同心智。
 *
 * 仅持有「跨页面共享」的状态：当前 session / activeProperty（一户多房选中房产）/
 * 投票草稿（刷脸跳页后回来恢复用）。
 *
 * 单页面状态（loading / 表单 / 临时输入）不进 store，用 useState。
 */
import { create } from 'zustand'
import { loadSession, saveSession, clearSession, type Session, type UserInfo } from './auth'
import { setSessionRefreshedHandler, setUnauthorizedHandler } from './api'
import Taro from '@tarojs/taro'

interface VoteDraft {
  subjectId: number
  choice: 'SUPPORT' | 'AGAINST' | 'ABSTAIN' | null
  candidateIds?: number[]
}

interface StoreState {
  session: Session | null
  user: UserInfo | null
  /** 业主端弹层是否占用底部导航，避免授权确认按钮被自定义 TabBar 覆盖。 */
  ownerModalVisible: boolean
  /** 当前活跃的房产（c_owner_property.opid），一户多房用户切换用。 */
  activeOpid: number | null
  /** 投票草稿（刷脸跳页前缓存；持久化到 Taro.Storage）。 */
  voteDraft: VoteDraft | null

  setSession: (s: Session) => void
  clearSessionState: () => void
  setOwnerModalVisible: (visible: boolean) => void
  setActiveOpid: (opid: number | null) => void
  saveVoteDraft: (d: VoteDraft | null) => void
  hasPermission: (key: string) => boolean
}

const VOTE_DRAFT_KEY = 'pangu.shennong.voteDraft'

const useStore = create<StoreState>((set, get) => {
  // 启动时恢复 session（已登录刷新小程序仍保持登录态）
  const initial = loadSession()
  // 启动时恢复投票草稿
  let initialDraft: VoteDraft | null = null
  try {
    const raw = Taro.getStorageSync(VOTE_DRAFT_KEY)
    if (raw) initialDraft = JSON.parse(raw) as VoteDraft
  } catch {
    // ignore
  }

  return {
    session: initial,
    user: initial?.user ?? null,
    ownerModalVisible: false,
    activeOpid: null,
    voteDraft: initialDraft,

    setSession: (s) => {
      saveSession(s)
      set({ session: s, user: s.user })
    },

    clearSessionState: () => {
      clearSession()
      set({ session: null, user: null, ownerModalVisible: false, activeOpid: null })
    },

    setOwnerModalVisible: (visible) => set({ ownerModalVisible: visible }),

    setActiveOpid: (opid) => set({ activeOpid: opid }),

    saveVoteDraft: (d) => {
      if (d == null) {
        Taro.removeStorageSync(VOTE_DRAFT_KEY)
      } else {
        Taro.setStorageSync(VOTE_DRAFT_KEY, JSON.stringify(d))
      }
      set({ voteDraft: d })
    },

    hasPermission: (key) => {
      const u = get().user
      return u != null && u.permissions.includes(key)
    }
  }
})

// 注册 401 回调：清 session 并回到可匿名浏览的首页；用户可在“我的”重新授权微信手机号。
setUnauthorizedHandler(() => {
  useStore.getState().clearSessionState()
  Taro.reLaunch({ url: '/pages/owner/home/index' })
})

// 刷新会话后立即替换全局用户资料，租户切换、角色撤销等后台变化以服务端回包为准。
setSessionRefreshedHandler((session) => {
  useStore.getState().setSession(session)
})

export default useStore
