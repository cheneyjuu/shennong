/**
 * 小程序 pages 与 tabBar 配置（Taro 4 标准）。
 *
 * tabBar.custom=true 启用自定义 tabBar——实际渲染在 src/custom-tab-bar/index.tsx，
 * 这里 list 仍需保留（微信小程序规范要求；list 用于 fallback 或 setSelectedIndex 索引映射）。
 *
 * 4 个 Tab 对齐设计稿：首页 / 投票 / 维修 / 我的
 * 我的房产作为子页，从「我的」页 navigateTo 跳入（不占 Tab 位）。
 */
export default defineAppConfig({
  pages: [
    'pages/auth/onboarding/index',
    'pages/owner/home/index',
    'pages/owner/voting-list/index',
    'pages/owner/disclosure/index',
    'pages/owner/profile/index',
    'pages/owner/voting-detail/index',
    'pages/owner/assembly-disclosure/index',
    'pages/owner/vote-confirm/index',
    'pages/owner/election/index',
    'pages/owner/vote-receipt/index',
    'pages/owner/property-list/index',
    'pages/owner/my-properties/index',
    'pages/owner/property-bind/index',
    'pages/owner/vote-history/index',
    'pages/owner/settings/index',
    'pages/owner/messages/index',
    'pages/owner/income-detail/index',
    'pages/owner/fund-detail/index',
    'pages/owner/repair-list/index',
    'pages/owner/repair-decision/index',
    'pages/owner/repair-acceptance/index',
    'pages/owner/repair-detail/index',
    'pages/owner/repair-submit/index',
    'pages/auth/auth-overview/index',
    'pages/auth/auth-l2/index',
    'pages/auth/auth-l3-face/index',
    'pages/auth/auth-result/index',
    'pages/auth/identity-switch/index',
    'pages/worker/workbench/index',
    'pages/worker/building-list/index',
    'pages/worker/building-detail/index',
    'pages/worker/reminder-list/index',
    'pages/worker/repair-list/index',
    'pages/worker/profile/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#FFFFFF',
    navigationBarTitleText: '盘古·业主自治',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    custom: true,
    color: '#8A93A2',
    selectedColor: '#1B4F9C',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      { pagePath: 'pages/owner/home/index', text: '首页' },
      { pagePath: 'pages/owner/voting-list/index', text: '投票' },
      { pagePath: 'pages/owner/repair-list/index', text: '维修' },
      { pagePath: 'pages/owner/profile/index', text: '我的' }
    ]
  }
})
