// 关联业务：社区议事页使用深色服务头部，并支持业主下拉刷新公示、表决与结算状态。
export default definePageConfig({
  navigationStyle: 'custom',
  navigationBarTextStyle: 'white',
  backgroundTextStyle: 'dark',
  enablePullDownRefresh: true
})
