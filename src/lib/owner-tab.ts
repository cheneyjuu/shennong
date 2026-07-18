// 关联业务：四个业主主页面在微信缓存多个自定义 TabBar 实例时，统一同步当前页面的导航高亮。
import Taro, { useDidShow } from '@tarojs/taro'

export const OWNER_TAB_INDEX = {
  home: 0,
  voting: 1,
  repair: 2,
  profile: 3
} as const

export type OwnerTabIndex = (typeof OWNER_TAB_INDEX)[keyof typeof OWNER_TAB_INDEX]

export const OWNER_TAB_SELECTION_EVENT = 'owner:tab-selection'

export function isOwnerTabIndex(index: number): index is OwnerTabIndex {
  return Number.isInteger(index) && index >= OWNER_TAB_INDEX.home && index <= OWNER_TAB_INDEX.profile
}

export function syncOwnerTabSelection(index: OwnerTabIndex): void {
  Taro.eventCenter.trigger(OWNER_TAB_SELECTION_EVENT, index)
}

/**
 * 微信会为各个 tab 页面缓存独立的自定义 TabBar 实例；页面显示时必须广播当前索引，
 * 否则从“我的”返回首页后，首页对应的缓存实例仍可能保留“我的”的高亮状态。
 */
export function useOwnerTabSelection(index: OwnerTabIndex): void {
  useDidShow(() => {
    syncOwnerTabSelection(index)
  })
}
