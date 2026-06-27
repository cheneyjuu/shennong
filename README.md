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
│   ├── face-auth/       刷脸采集（调后端代理云厂商）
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

## 后端缺口

本期前端框架完整，但部分功能依赖后端缺口（已 mock 占位）：

- **PR-A**（小改）`/auth/login` 加 `clientPortal=AUTO` 分支按手机号自动判定身份
- **PR-B**（小改）`GET /owner/me/properties` 我的房产列表
- **PR-C**（中改）业主已投状态字段 + 业主名册按 subjectId 过滤未投
- **PR-D**（中改）工作端「我的责任田」反查端点
- **PR-E**（中改）催票模块（`t_voting_reminder` 表 + 4 endpoint）
- **PR-F**（大改）刷脸云厂商对接（腾讯云/阿里云慧眼）
- **PR-G**（中改）签名图 OSS 上传 + 结算时签名哈希聚合上司法链

待后端就绪时，前端只需将 `env.USE_MOCK` 切 `false`，对应 lib 模块自动走真实端点。

## 12 项核心决策记录

见 `/Users/juchen/.claude/plans/declarative-cuddling-micali.md`。

🤖 Generated with [Claude Code](https://claude.com/claude-code)
