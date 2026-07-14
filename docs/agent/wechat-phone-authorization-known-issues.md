# 微信手机号授权排障基线

关联业务：业主在“我的”中授权微信手机号，系统据此建立 C 端基础账户，再由服务端匹配已登记的房产与服务；手机号授权本身不产生产权或投票资格。

## 已发生问题

手机号与隐私授权使用耦合按钮时，只监听了 `getPhoneNumber`，没有同时监听 `agreePrivacyAuthorization`。真机在需要同步隐私同意状态时无法完成官方文档规定的完整事件链，前端又忽略了 `detail.errno`，最终把平台配置、额度、隐私拒绝等不同失败统一显示成“请重试”。

## 实现约束

1. 打开授权面板时先调用 `wx.getPrivacySetting`，仅在 `needAuthorization=true` 时使用 `getPhoneNumber|agreePrivacyAuthorization`。
2. 耦合按钮必须同时绑定 `bindgetphonenumber` 与 `bindagreeprivacyauthorization`；处理隐私回调时不得立即重建按钮，以免打断同一次原生手机号授权。
3. `bindgetphonenumber` 只有返回非空动态 `code` 才能请求后端。`code`、`errMsg`、`errno` 是三个独立字段，失败分支必须保留 `errno` 语义。
4. 上线前同时检查：小程序为非个人且已认证主体、隐私保护指引已声明手机号用途、手机号验证额度可用。编译成功只能证明事件绑定存在，不能证明平台能力已经开通。
5. 前端不得把平台授权失败解释为“名册未匹配”；名册匹配只会发生在后端成功换取手机号之后。

## 未认证主体的开发体验

微信主体未认证、尚未开通手机号验证能力时，只允许在明确的 `preview` / `development` 构建中启用手工手机号模拟：

1. 体验版输入手机号后调用现有开发短信登录接口，由服务端使用开发验证码建立或查找 C 端基础账户。
2. 手工手机号入口由 `PHONE_AUTH_MODE=manual-dev` 控制；生产构建固定为 `wechat`，不得根据接口报错自动降级到手工输入。
3. 模拟取号只能建立基础账户和匹配既有服务，不能直接生成房产、实名、表决资格或微信身份记录。
4. 手工登录没有微信身份记录，体验版不得继续展示微信头像、昵称授权入口。
5. 体验版上传前必须执行 `npm run build:weapp:preview`；正式发布仍执行 `npm run build:weapp` 并验证官方授权链路。

## 固定验证

- `npm run type-check`
- `npm run build:weapp`
- `npm run build:weapp:preview`
- 检查生产包中同时存在 `getPhoneNumber|agreePrivacyAuthorization`、`onGetPhoneNumber`、`onAgreePrivacyAuthorization`。
- 真机分别验证：首次隐私同意、已同意隐私、用户取消、额度不足、未声明手机号用途。

官方依据：

- [手机号快速验证组件](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html)
- [小程序隐私协议开发指南](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html)
- [button 组件](https://developers.weixin.qq.com/miniprogram/dev/component/button.html)
