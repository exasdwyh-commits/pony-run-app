# 《小马快跑》生产环境部署与原生 SDK 对接清单（PRD v3.0）

本清单用于将当前全栈工程从本地零配置演示模式切换至生产环境，严格对齐 PRD v3.0 的**双区数据合规隔离**与**KOC 商业闭环**规范。

## 1. 双区数据库与 Redis 生产部署

### 1.1 环境变量配置（`.env`）
复制 `.env.example` 为 `.env`，并按实际云机房填写：

| 变量名 | 说明 | 合规要求 |
| :--- | :--- | :--- |
| `STORAGE_MODE` | 设为 `postgres` 启用双区 PostgreSQL + Redis | 生产环境必须启用 |
| `REGION_CODE` | `CN`（国内阿里云/腾讯云）或 `GLOBAL`（AWS/GCP 新加坡/美西） | 两个节点独立部署 |
| `CN_DATABASE_URL` | 国内核心区 PG 连接串（含 `users_local`, `ponies`, `daily_steps`, `points_ledger`, `kol_attribution`） | **100% 锁死境内，永不出境** |
| `GLOBAL_DATABASE_URL` | 全球最小化同步网关 PG 连接串（仅含脱敏 `global_postcards`, `buddy_relations`, `team_step_aggregates`） | 严禁写入手机号/OpenID/GPS/体重 |
| `REDIS_URL` | 阵营拉锯条与周榜 ZSET 缓存 | 按区域部署或仅存聚合步数 |
| `SINGLE_ZONE_MODE` | 默认 `false`；突发舆情或合规核查时置 `true`（或调用 `/api/compliance/single-zone-toggle`） | 一键回退纯单区模式 |
| `ANNUAL_OUTBOUND_ALERT_THRESHOLD` | 默认 `80000`（8 万预警线，接近 10 万法定免申报阈值时触发标准合同备案流程） | 依据网信办数据跨境规定 |
| `WECHAT_APP_ID` / `WECHAT_APP_SECRET` | 微信开放平台移动应用凭证（配置后服务端自动启用 `LiveWeChatAdapter`） | 仅境内节点持有 |
| `WECHAT_MALL_APP_ID` | 独立微信小程序商城 AppID（用于 6–9.9 元付邮领小样核销跳转） | 严禁在 App 本体开放正装免费兑换 |

### 1.2 数据库迁移
```bash
pnpm install --frozen-lockfile
pnpm db:migrate
```
- `001_cn_core_schema.sql` 仅在境内核心区数据库执行（含数据库级 `effective_steps <= 12000` 硬约束）。
- `002_global_gateway_schema.sql` 在全球同步网关数据库执行（明信片默认 `audit_status_cn = 'pending'`，国内广场强制先审后显）。

## 2. 微信开放平台与独立商城核销对接

1. **服务端**：配置 `WECHAT_APP_ID`、`WECHAT_APP_SECRET`、`WECHAT_MALL_APP_ID` 后，`/api/auth/wechat` 自动调用 `https://api.weixin.qq.com/sns/oauth2/access_token` 校验 `code` 并换取真实 `openid` / `unionid`。
2. **Flutter 客户端（`fluwx`）**：
   - iOS：在 `Info.plist` 配置 `LSApplicationQueriesSchemes`（`weixin`, `weixinULAPI`, `weixinURLParamsAPI`）与 Universal Link。
   - Android：在 `WXEntryActivity` 注册微信回调并配置签名包名。
   - 商城跳转：调用 `fluwx.open(target: MiniProgram(username: mallOriginalId, path: mallJump.path))`，自动携带 `redeemCode` 与博主专属满减券 `kolCouponCode`。

## 3. 原生步数采集（iOS HealthKit / Android Health Connect）

- **iOS (`apps/flutter_app/ios/Runner/Info.plist`)**：
  - 添加 `NSHealthShareUsageDescription`（说明仅用于同步今日步数喂养小马与参与周赛）。
  - 在 Xcode Signing & Capabilities 启用 `HealthKit`。
- **Android (`apps/flutter_app/android/app/src/main/AndroidManifest.xml`)**：
  - 声明 `<uses-permission android:name="android.permission.health.READ_STEPS" />` 与 `<uses-permission android:name="android.permission.ACTIVITY_RECOGNITION" />`。
  - 在应用启动后通过 `health` 插件请求只读步数权限（严禁申请体重、心率、精确 GPS 权限写入跨境接口）。

## 4. 上线前合规自检清单

- [ ] 首次发布公开明信片必须触发 `428 CONSENT_REQUIRED` 并记录 `cross_border_consent_at` 单独同意时间戳。
- [ ] 海外明信片在未通过国内云端图片安全机审（`audit_status_cn = 'approved'`）前，对国内广场不可见。
- [ ] 世界广场无私信聊天室、无自由长评论区，仅传输 `s01`–`s16` 贴纸事件 ID。
- [ ] 互督看板与小马改名均经过 `assertAntiBullyingText` 拦截体重/身材焦虑与羞辱词。
- [ ] 单区回退总开关 `/api/compliance/single-zone-toggle` 已在后台权限保护下完成演练。

## 5. 安全鉴权与容器化构建

- **会话鉴权 (`SESSION_SECRET`)**：`/api/auth/wechat` 签发 HMAC-SHA256 Bearer Token（7 天有效），客户端携带 `Authorization: Bearer <token>` 即可免 `x-user-id` 访问接口。
- **管理员权限保护 (`ADMIN_API_KEY`)**：配置后，`/api/compliance/single-zone-toggle` 与 `/api/plaza/postcards/:id/approve-cn` 强制校验 `x-admin-key` 请求头，未携带或错误直接返回 `401 ADMIN_AUTH_REQUIRED`。
- **接口限流 (`RATE_LIMIT_MAX_PER_MIN`)**：默认单 IP 每分钟 120 次请求，超限返回 `429 RATE_LIMIT_EXCEEDED`。
- **Docker 多阶段生产镜像构建**：
  ```bash
  docker build -f apps/server/Dockerfile -t pony-run-server:latest .
  docker build -f apps/web/Dockerfile -t pony-run-web:latest .
  ```
