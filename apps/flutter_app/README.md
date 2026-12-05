# 《小马快跑》Flutter 原生双端骨架 (`apps/flutter_app`)

与 `apps/server` 严格共享同一套 REST API 契约（PRD v3.0），内含：
- **严格 4 Tab 导航**：`我的马厩 / 世界广场 / 周赛与奖牌 / 我的空间`（无私信、无自由评论区）
- **可插拔步数采集 Adapter (`lib/services/health_adapter.dart`)**：已预留 Apple HealthKit & Google Health Connect 原生权限与读取骨架 + 本地模拟器降级实现
- **可插拔微信开放平台 Adapter (`lib/services/wechat_adapter.dart`)**：微信一键登录、朋友圈/好友海报分享、独立微信小程序商城小样核销跳转
- **16 条多语言贴纸本地渲染 (`lib/data/stickers.dart`)**：仅传 `s01`–`s16` 事件 ID
- **共享 Blender 3D / 2D 资产**：原生端可直接复用 `apps/web/public/assets/` 下的 `models/*.glb`（`pony_base.glb`, `ranch_diorama.glb`, `race_track.glb`）、`skins/*.png`、`icons/*.png`、`badges/*.png` 与 `scenes/*.jpg`

## 初始化与真机运行步骤

1. 安装 [Flutter SDK](https://docs.flutter.dev/get-started/install) 与 Xcode / Android Studio。
2. 生成原生平台壳工程：
   ```bash
   cd apps/flutter_app
   flutter create . --org com.ponyrun.app --project-name pony_run
   flutter pub get
   ```
3. 配置原生权限：
   - **iOS (`ios/Runner/Info.plist`)**：添加 `NSHealthShareUsageDescription`、微信 Universal Link 及 `LSApplicationQueriesSchemes` (`weixin`, `weixinULAPI`)。
   - **Android (`android/app/src/main/AndroidManifest.xml`)**：声明 `android.permission.health.READ_STEPS` 与 `ACTIVITY_RECOGNITION`。
4. 启动后端 `pnpm --filter @pony-run/server dev` 后运行：
   - Android 模拟器：`flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3001`
   - iOS 模拟器：`flutter run --dart-define=API_BASE_URL=http://127.0.0.1:3001`
