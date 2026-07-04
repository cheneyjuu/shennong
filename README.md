# 盘古·神农 C 端小程序

业主端（C_USER）与基层工作端（网格员 / 志愿者 / 业主代表）双角色合一的微信小程序。
基于 Taro 4 + React 18 + TypeScript + Tailwind 3.4 构建。

## 本地开发

### 1. 安装依赖

```bash
npm install
# 或 pnpm install（推荐）
```

### 2. 启动后端

后端在 pangu 仓库，启动方式：

```bash
cd ../pangu
mvn -pl pangu-bootstrap -am org.springframework.boot:spring-boot-maven-plugin:3.2.5:run
```

后端默认监听 `localhost:8080`，前端默认配 `API_BASE_URL=http://localhost:8080/pangu/api/v1`（见 `src/config/env.dev.ts`）。

### 3. 启动前端编译

```bash
npm run dev:weapp
```

编译产物输出到 `dist/`，**用微信开发工具打开 `dist/` 目录**即可预览。

### 4. 开发工具关键设置

打开微信开发者工具 → 项目 → 详情 → 本地设置，勾选：

- ✅ **不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书**
- ✅ ES6 转 ES5
- ✅ 增强编译

不勾这些，本地 localhost 后端会被小程序拒绝请求。

## 真机预览

微信开发工具的「真机预览」走的是公网，**不能请求 localhost**。需要把本地后端用 ngrok / frp 穿透到公网 HTTPS：

```bash
# 安装 ngrok 后
ngrok http 8080
# 拿到 https://xxxxx.ngrok-free.app 之类的公网地址
```

把 `src/config/env.dev.ts` 的 `API_BASE_URL` 临时改为 ngrok 地址，再点开发工具的「预览」按钮扫码。

## 工程结构

```
src/
├── app.config.ts        小程序 pages / tabBar 全局配置
├── app.tsx              入口
├── app.scss             Tailwind 入口 + 全局 token
├── pages/
│   ├── auth/            登录 / 实名 / 刷脸 / 身份切换（共用）
│   ├── owner/           业主端（C_USER 登录后默认进入）
│   └── worker/          工作端（GRID_OPERATOR/VOLUNTEER/OWNER_REPRESENTATIVE 登录后进入）
├── components/
│   ├── common/          PageHeader / SectionCard / StatusChip 等共用件
│   ├── signature-pad/   自实现 Canvas 手写签名（贝塞尔平滑）
│   ├── face-auth/       刷脸入口卡片
│   ├── vote-panel/      投票面板（一般/重大/选举三模式）
│   └── progress-ring/   双过半进度环
├── lib/
│   ├── api.ts           Taro.request 封装 + 401 登出 + Result 信封解构
│   ├── auth.ts          手机号/微信登录 + Taro.Storage session 持久化
│   ├── store.ts         Zustand global store
│   ├── owner-voting.ts  对接 OwnerVotingController
│   ├── voting-progress.ts
│   ├── owner-properties.ts （依赖后端 PR-B）
│   ├── reminder.ts      催票（含 USE_MOCK 开关）
│   └── ...
├── config/
│   ├── env.ts           环境入口
│   ├── env.dev.ts       开发环境（含 USE_MOCK 开关）
│   └── env.prod.ts      生产环境
└── types/
    └── api.ts           与后端 DTO 对齐的 TS 类型
```

## 双角色登录路由

登录后按后端 `user_info.identity_type` + `role_key` 决定首页：

| 用户身份 | 判定 | 首页 |
|---|---|---|
| 业主 | `identity_type === 'C_USER'` | `pages/owner/home` |
| 网格员/志愿者/业主代表 | `identity_type === 'SYS_USER' && role_key ∈ {GRID_OPERATOR, VOLUNTEER, OWNER_REPRESENTATIVE}` | `pages/worker/workbench` |
| 业委会主任/委员/书记 | SYS_USER + 管理类 role_key | `pages/owner/home`（只读模式，可切身份） |
| 其他（超管/物业/服务商等） | 拒绝登录 | 提示「请使用 PC 管理台 yaochi」 |

详见 `src/lib/auth.ts` 的 `resolveDefaultPage()`。

## 后端联调状态

本期前端框架完整；开发环境保留 `USE_MOCK=true` 让未完成真实接入的模块继续本地演示。催票工作台已独立使用 `USE_REMINDER_MOCK=false` 默认走 pangu 后端真实接口，短信发送由后端 mock provider 控制。

已接入真实后端能力：

- **PR-A**（小改）`/auth/login` 加 `clientPortal=AUTO` 分支按手机号自动判定身份
- **PR-B**（小改）`GET /owner/me/properties` 我的房产列表
- **PR-C**（中改）业主已投状态字段 + 业主名册按 subjectId 过滤未投
- **PR-D**（中改）工作端「我的责任田」反查端点
- **PR-E**（中改）催票模块：`GET /reminder/tasks`、`GET /reminder/tasks/{subjectId}/pending`、`POST /reminder/tasks/{subjectId}/notify`

仍保留 mock / 待真实供应商接入：

- **PR-G**（中改）签名图 OSS 上传 + 结算时签名哈希聚合上司法链

需要真实联调时，优先按模块切换对应 mock 开关；催票模块使用 `env.USE_REMINDER_MOCK=false`，不需要关闭全局 `USE_MOCK`。

### L3 刷脸真实接口 smoke

刷脸认证已从前端 mock 切到微信原生核身：

- `src/config/env.dev.ts` / `env.prod.ts` 默认 `FACE_AUTH_PROVIDER='wechat'`；
- `src/lib/face-auth.ts` 先调用 `POST /me/auth/face/context` 读取当前登录业主的已登记实名信息，再调用 `wx.startFacialRecognitionVerify({ name, idCardNumber })`；
- 微信核身成功后提交 `POST /me/auth/face`，pangu 记录 `WECHAT` 凭证摘要并把当前 C_USER 升级为 L3；
- C 端页面不支持手工填写姓名或身份证；前后端都不上传或存储人脸图片 / 视频。

本地静态契约检查：

```bash
npm run smoke:face-auth
```

真机验收步骤：

1. 启动 pangu，并确认 Flyway 已到 `V3.29__owner_face_auth_attestation.sql`。
2. 用微信开发者工具打开 `dist/`，或用 HTTPS 穿透后真机预览。
3. 本仓库默认 `project.config.json` 使用 `touristappid`，只用于打开和编译项目；真实刷脸验收前必须替换为已开通微信人脸核身权限的正式小程序 AppID。
4. 使用 C_USER 账号登录，进入「我的 / 实名认证 / L3 刷脸认证」。
5. 页面应展示已登记姓名和身份证号的脱敏信息；确认无误后点击「开始微信刷脸认证」。
6. 预期微信原生核身 UI 弹起；完成后页面提示「刷脸成功」并返回。
7. 后端预期：`c_user.auth_level=3`，`t_owner_face_auth_attestation` 新增一条 `provider='WECHAT'`、`verified=1` 记录。

如果页面提示登记身份仍是测试或占位数据，需要先在 pangu 中补录正式实名信息；如果点击后无法弹起微信核身 UI，通常是小程序主体、服务类目或微信侧人脸核身权限未开通。

### worker 催票真实接口 smoke

拿到一个已登录的工作端 `SYS_USER` token 后，可先用脚本验证 `USE_REMINDER_MOCK=false`
分支依赖的三条后端接口：

```bash
PANGU_TOKEN='<jwt>' npm run smoke:reminder
```

默认只读：依次验证 `GET /reminder/tasks` 和
`GET /reminder/tasks/{subjectId}/pending`，并检查响应字段形状。

本地 pangu 库没有可催票任务时，可先在 pangu 仓库准备固定联调数据：

```bash
cd /Users/juchen/Documents/workspace/pangu
docker exec -i pangu-postgres psql -U postgres -d pangu_db < scripts/prepare-reminder-smoke.sql
```

如需验证逐户通知写入，再显式指定 UID：

```bash
PANGU_API_BASE_URL='http://127.0.0.1:18080/pangu/api/v1' \
PANGU_TOKEN='<jwt>' \
PANGU_REMINDER_SUBJECT_ID=990480 \
PANGU_REMINDER_NOTIFY_UID=70001 \
PANGU_REMINDER_NOTIFY_CHANNEL=PHONE \
PANGU_REMINDER_NOTIFY_NOTE='smoke real reminder endpoint' \
npm run smoke:reminder
```

可选参数：

- `PANGU_API_BASE_URL`：默认 `http://127.0.0.1:8080/pangu/api/v1`
- `PANGU_REMINDER_SUBJECT_ID`：不填时使用任务列表第一条
- `PANGU_REMINDER_NOTIFY_CHANNEL`：`PHONE` / `VISIT` / `WECHAT`
- `PANGU_REMINDER_NOTIFY_NOTE`：写入 `/notify` 的备注

## 12 项核心决策记录

见 `/Users/juchen/.claude/plans/declarative-cuddling-micali.md`。

🤖 Generated with [Claude Code](https://claude.com/claude-code)
