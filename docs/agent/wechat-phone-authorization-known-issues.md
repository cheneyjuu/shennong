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

项目尚处于开发阶段时，默认在 `preview` / `development` 构建中启用手工手机号登录；不以微信主体是否已认证作为开关条件：

1. 体验版输入手机号后调用现有开发短信登录接口，由服务端使用开发验证码建立或查找 C 端基础账户。
2. 手工手机号入口由 `PHONE_AUTH_MODE=manual-dev` 控制；生产构建固定为 `wechat`，不得根据接口报错自动降级到手工输入。
3. 模拟取号只能建立基础账户和匹配既有服务，不能直接生成房产、实名、表决资格或微信身份记录。
4. 手工登录没有微信身份记录，体验版不得继续展示微信头像、昵称授权入口。
5. 开发阶段上传前默认执行 `npm run build:weapp`（等同 `build:weapp:preview`）；只有明确进入正式发布时才执行 `npm run build:weapp:prod` 并验证官方授权链路。

## 体验版误连开发机复盘

已发生症状：真机体验版正常显示“开发测试手机号”，提交后却提示“网络异常，请检查后端服务是否启动”，生产后端同时保持可用且没有收到该登录请求。

根因与泛化：

1. 出问题的 bundle 实际选择了 `dev` 配置，请求被发往开发机局域网地址，真机在该网络之外无法连接。
2. 旧发布校验只搜索远程 API 字符串，但三个环境配置都被打入同一个 bundle，因此“字符串存在”不能证明运行时选中了体验环境，形成假通过。
3. 微信 CLI 的 `upload` 只上传指定制品；体验测试必须确认实际打开的是本次制品，而不是历史体验版本。

固定防线：

1. Taro 配置层只向客户端注入当前目标环境，未选中的 API 地址不得进入 bundle。
2. 每个制品必须且只能包含一个构建哨兵：`__PANGU_BUILD_DEV__`、`__PANGU_BUILD_PREVIEW__` 或 `__PANGU_BUILD_PROD__`。
3. `scripts/verify-build-environment.mjs` 必须在上传前通过；体验版和正式版中一旦出现开发机局域网地址立即阻断发布。
4. 开发阶段只使用 `npm run build:weapp` 或 `npm run build:weapp:preview` 产物；上传后以新预览码或已切换的体验版本完成真机登录验收。

## 固定验证

- `npm run type-check`
- `npm run build:weapp:prod`
- `npm run build:weapp:preview`
- `node scripts/verify-build-environment.mjs preview`
- 检查生产包中同时存在 `getPhoneNumber|agreePrivacyAuthorization`、`onGetPhoneNumber`、`onAgreePrivacyAuthorization`。
- 真机分别验证：首次隐私同意、已同意隐私、用户取消、额度不足、未声明手机号用途。

官方依据：

- [手机号快速验证组件](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html)
- [小程序隐私协议开发指南](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html)
- [button 组件](https://developers.weixin.qq.com/miniprogram/dev/component/button.html)
