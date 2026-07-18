// 关联业务：维修服务页使用深色服务头部，并支持下拉刷新本人报修与验收任务。
export default definePageConfig({
  navigationStyle: 'custom',
  navigationBarTextStyle: 'white',
  backgroundTextStyle: 'dark',
  enablePullDownRefresh: true
})
