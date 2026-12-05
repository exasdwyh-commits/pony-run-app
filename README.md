# 《小马快跑》App v1.0 全栈工程（PRD v3.0）

融合 **「种菜收菜式小马养成 × Keep 式低门槛主题奖牌 × Ins/QQ 空间式健康生活展示 × 全球无障碍轻竞技 × KOC 分佣与健康食品复购闭环」** 的轻量级健康社交应用。

## 目录结构

```text
pony-run/
├── packages/shared/                # @pony-run/shared 领域模型、16贴纸、10套无属性换装、徽章与反霸凌守卫
├── apps/server/                    # Node.js + TypeScript 服务端（双区 PG/Redis 迁移 + 零配置本地引擎 + 可插拔微信/云端机审）
├── apps/web/                       # React + TypeScript + Vite 9:16 移动端 Web App (PWA + Three.js 3D)
├── apps/flutter_app/               # Flutter (Dart) 原生双端 4-Tab 完整客户端（共享 REST 契约 + HealthKit/Fluwx SDK 适配 + 单元测试）
├── assets-pipeline/                # Blender 统一底马与场景 3D 资产构建管线
├── docs/PRODUCTION_DEPLOYMENT.md   # 双区 PostgreSQL/Redis 生产部署与原生 SDK 对接清单
├── scripts/verify-all.sh           # 一键全链路验收脚本（typecheck + test + build + 实时 HTTP 冒烟）
└── docker-compose.yml              # CN 核心区 PG + GLOBAL 网关区 PG + Redis ZSET 容器编排
```

## 快速启动（零配置本地持久化模式）

```bash
cd pony-run
pnpm install
pnpm --filter @pony-run/shared build
pnpm dev
```

- Web 端：`http://localhost:5173`
- API 服务：`http://localhost:3001`（默认 `STORAGE_MODE=local`，数据自动保存至 `apps/server/.data/pony-run-db.json`）

## 切换双区 PostgreSQL + Redis 生产模式

详见 [docs/PRODUCTION_DEPLOYMENT.md](docs/PRODUCTION_DEPLOYMENT.md)，核心步骤：

1. 启动双区数据库与 Redis：`docker compose up -d`
2. 复制环境变量：`cp .env.example .env` 并设置 `STORAGE_MODE=postgres`（按需填入微信开放平台与云端机审 Webhook）
3. 执行迁移（Docker 容器初次启动已自动加载 `apps/server/migrations/*.sql`，亦可手动运行）：
   ```bash
   pnpm db:migrate
   ```
4. 启动服务：`pnpm dev`

## 核心 PRD v3.0 架构与合规对齐

| 维度 | 工程落地说明 |
| :--- | :--- |
| 极简 4 Tab | Web 与 Flutter 双端严格收束为「我的马厩 / 世界广场 / 周赛与奖牌 / 我的空间」，无私信、无自由评论区 |
| 每日封顶与收割 | 12,000 步有效封顶（超额按 200:1 折算风尚币）；早 2k / 中 5k / 晚 8k 三段宝箱；每周 1 次免费休养日 |
| 统一公平底马 | 10 套换装 5 槽位解锁校验与自由混搭，零竞技属性、零品种稀有度；支持反霸凌校验的小马自定义命名 (`PATCH /api/pony/name`) |
| 无障碍轻互动 | 仅传 `s01`–`s16` 贴纸事件 ID，客户端按母语（中/英/日/韩）自动渲染 + 送草料 + 幂等单向关注/搭子 |
| 周赛与商业闭环 | 周日 35,000 步结算 2,500 积分 + 24 秒确定性赛跑回放 + 反霸凌缺口看板 + 积分账本筛选 (`GET /api/points/ledger`)；小样付邮领跳微信小程序商城，禁止正装免费兑换 |
| 双区合规网关 | PII 锁死境内、首次公开 428 单独同意、海外明信片「先审后显」（支持云端机审 Webhook 降级）、10 万出境人数阈值告警及 `SINGLE_ZONE_MODE` 一键单区开关 |

## 测试与一键验收

```bash
pnpm verify      # 依次执行 typecheck + test + build + 实时 API 冒烟测试
pnpm typecheck
pnpm test
pnpm build
```
