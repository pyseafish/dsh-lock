[English](README.md) | 简体中文

# dsh-lock — DeepSeek Harness 密码锁

给 DeepSeek Harness 加一把密码锁：打开 DSH 需要密码，离开工位自动上锁，敏感的工作区/会话单独加密码；锁屏时界面模糊，密码不会以明文保存或上传。

> 这是一个**屏幕锁**：它阻止别人在已解锁的电脑上继续使用 DSH，但**不是磁盘加密**，也不会加密 profile 目录里的数据。详见[安全说明](#安全说明与限制)。

## 功能

- **全局启动密码** — 打开 DSH 时先显示锁屏，输入密码后才能使用。
- **工作区 / 会话密码** — 给指定工作区或会话单独设密码，或让它复用全局密码；进入时要求解锁，离开后自动重新锁定。这类锁定只遮住右侧内容区，左侧边栏仍可使用（方便直接切换走开），只有全局锁会遮住整个窗口。
- **无操作自动锁** — N 分钟没有键鼠输入就自动锁定（0 = 关闭）。
- **每日锁定时段** — 在每天固定的时间窗口内锁定（如 22:00–07:00，支持跨午夜）。
- **模糊锁屏** — 锁定时对界面应用毛玻璃模糊，可调模糊半径，也可改为完全不透明的遮挡。
- **远程策略开关** — 决定 DSH 锁定时，远程 Web / dshgo / 微信 clawbot 等客户端是否仍可访问。
- **设置 → 密码锁页面** — 所有选项都在 DSH 设置侧栏里配置，无需手改文件。
- **中英双语界面**，跟随 DSH 语言。

## 锁定范围：全局锁 vs 工作区/会话锁

| | 全局锁 | 工作区 / 会话锁 |
|---|---|---|
| 触发 | 启动密码；存在全局密码时的「立即锁定」、无操作自动锁、每日时段 | 进入已配置且作用域总开关打开的工作区/会话 |
| 遮挡范围 | **整个窗口**，包括侧边栏 | **仅右侧内容区**；侧边栏保持可见可点击，锁屏提示「侧边栏仍可使用：切换到其他工作区或会话即可继续」 |
| 解锁方式 | 全局密码 | 目标自己的密码，或全局密码（全局密码始终可作为兜底） |

**作用域总开关**：`workspaceLock` / `sessionLock` 分别是工作区、会话两种目标的总开关，默认关闭。总开关关闭时，即使已保存目标也不会锁定（配置条目保留，重新打开立即恢复）；在设置页保存目标密码时，界面会自动打开对应的总开关。因此在设置里「保存了密码却不生效」通常就是总开关没开。

**复用全局密码**：目标可以不带自己的盐/哈希，而是标记为使用全局密码（设置页目标表单里的「使用全局密码」）。已知行为：如果之后移除了全局密码，这类目标会保留徽标但暂时不生效（避免出现没有可用密码的锁屏），重新设置全局密码后恢复。

## 安装

安装后必须**完全退出并重新打开** DSH Desktop（只关窗口不够），插件才会加载。

### 方式 A：DSH 设置 → 插件（推荐，界面可用时）

1. 打开 **设置 → 插件**（部分 DSH 版本没有这个面板）。
2. 选择**添加插件**：
   - 本地文件夹：`F:\dsh-lock`；
   - 或远程仓库：`github:pyseafish/dsh-lock`。
3. 启用插件，然后完全退出并重开 DSH。

### 方式 B：一行 PowerShell 安装器（desktop profile 可用）

在仓库根目录运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-profile.ps1
```

脚本会先把 profile 的 `package.json` 备份为 `package.json.dsh-lock.bak`，再把它以 `link:` 依赖加入 `dependencies`、追加进 `dsh.profile.bundles`，并在 profile 的 `node_modules` 下建一个目录链接（Windows 用 junction）。常用参数：

```powershell
... -File .\scripts\install-profile.ps1 -Profile desktop   # 默认就是 desktop
... -File .\scripts\install-profile.ps1 -WhatIf            # 只预览，不落盘
... -File .\scripts\install-profile.ps1 -Restart           # 安装后自动结束 DSH 进程并重启
... -File .\scripts\install-profile.ps1 -DshHome D:\dsh    # 非默认 DSH 主目录
... -File .\scripts\install-profile.ps1 -PluginDir ...     # 非默认插件目录（默认是仓库根）
```

脚本不提供「卸载」开关：手动从 profile 的 `package.json` 里去掉 `dsh-lock` 依赖与 bundle 项、删除 `node_modules\dsh-lock` 链接（或直接用 `package.json.dsh-lock.bak` 还原），再重开 DSH 即可。

### 方式 C：手动链接

1. 在 profile 清单（`%USERPROFILE%\.dsh\profiles\desktop\package.json`）的 `dependencies` 里加：

   ```json
   "dsh-lock": "link:F:/dsh-lock"
   ```

2. 把 `"dsh-lock"` 追加到同一文件的 `dsh.profile.bundles` 数组末尾。
3. 建目录链接（Windows，管理员权限的 cmd）：

   ```bat
   mklink /J "%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-lock" "F:\dsh-lock"
   ```

4. 完全退出并重开 DSH。`dsh-lock` 的 patch 由插件自带的 `cordis.patch.yml` 注入，不需要手改 profile 的 patch 文件。

## 快速开始

1. **设置 → 密码锁**。
2. 在「全局密码」里输入并确认密码，点**设置密码**。
3. 打开**启用密码锁**与**启动时要求输入全局密码**。
4. 点**立即锁定**验证效果：整个窗口模糊，输入密码解锁。

### 给工作区 / 会话单独加锁

1. 先在「全局密码」里设置密码（目标若复用全局密码，这一步是前提）。
2. 在「工作区与会话密码」里选一个目标，选择**单独密码**（输入并确认）或**使用全局密码**，保存。保存时对应的作用域总开关会自动打开。
3. 打开该工作区/会话即会锁定；侧边栏仍可使用，可直接切换到其他工作区或会话继续。

## 设置项

| 设置 | 默认值 | 作用 |
|---|---|---|
| 启用密码锁 `enabled` | 开 | 总开关；关闭后插件完全不生效 |
| 启动时要求输入全局密码 `globalLock` | 关 | 启动 DSH 时要求输入全局密码（全局锁覆盖整个窗口） |
| 全局密码 `globalHash`/`globalSalt` | 空 | 全局密码的 PBKDF2-SHA256 哈希与盐；空 = 未设置。界面里不要手改 |
| 工作区密码 `workspaceLock` | 关 | 工作区目标的**作用域总开关**：关 = 已保存的工作区目标全部不锁定（条目保留）；保存工作区密码时界面自动打开 |
| 会话密码 `sessionLock` | 关 | 会话目标的**作用域总开关**：关 = 已保存的会话目标全部不锁定（条目保留）；保存会话密码时界面自动打开 |
| 受保护目标 `targets` | `{}` | 已配置的工作区/会话密码表（JSON）；每项可含自己的盐与哈希，或标记 `useGlobal: true` 复用全局密码（此时盐/哈希为空）；由界面维护 |
| 无操作后锁定 `autoLockMinutes` | 0 | N 分钟无输入后锁定；0 = 关闭 |
| 锁定时段 `scheduleEnabled` | 关 | 开启每日锁定时间窗口 |
| 时段开始 `scheduleStart` | 22:00 | 本地时间 HH:MM，含开始时刻 |
| 时段结束 `scheduleEnd` | 07:00 | 本地时间 HH:MM，不含结束时刻；开始 > 结束表示跨午夜 |
| 锁定时允许远程访问 `allowRemoteWhileLocked` | 开 | DSH 锁定时远程客户端是否仍可访问（见下表） |
| 模糊强度 `blurRadius` | 18 | 锁屏毛玻璃模糊强度，0–40 px |
| 完全隐藏内容 `hideContentWhileLocked` | 关 | 开 = 用不透明遮挡代替半透明模糊 |
| 锁状态 `lockState` | `{}` | 客户端写回给 Host 的锁定状态，供远程访问门禁使用；只读 |

关闭 `workspaceLock` / `sessionLock` 会立即让对应作用域失效，并自动解除当前已锁定的该作用域目标（不会把人困在锁屏后）；重新打开后再次锁定。会话没有可用的会话目标时，会回退到它所属工作区的目标。

## 远程访问策略

当 DSH 本机被锁定时，远程客户端（远程 Web、dshgo、微信 clawbot 等）的行为取决于「锁定时允许远程」：

| 本机状态 | 锁定时允许远程 | 远程 Web / dshgo | 非 owner 的 Remote API |
|---|---|---|---|
| 未锁定 | 任意 | 完全可用 | 允许 |
| 已锁定 | 开 | 完全可用（远程端不显示锁屏） | 允许 |
| 已锁定 | 关 | 显示锁屏，需要密码 | 拒绝（`dsh-lock: locked`） |

## 安全说明与限制

- **屏幕锁不等于磁盘加密。** 它只阻止别人在已解锁的电脑上操作 DSH；直接读取 profile 目录、文件系统或磁盘镜像的人不受此限制。
- 密码不会以明文保存或发送：客户端用 **PBKDF2-SHA256（210000 次迭代、16 字节随机盐、32 字节输出）** 计算哈希，profile 的 `cordis.patch.yml` 里只保存盐和哈希。
- 远程门禁是**尽力而为**：Host 端只在 `allowRemoteWhileLocked` 关闭且本机处于锁定状态时，拒绝经由 Remote 网关的非 owner 请求；它依赖客户端写回的 `lockState`，不是强制的服务端认证。
- **无法拦截 Host 进程内的集成**（例如作为 Host 插件运行的微信 clawbot）——这类调用不经过 Remote 网关。
- **忘记密码 / 想彻底移除锁**：删除 profile 配置里的 `dsh-lock` 条目、重置 `cordis.patch.yml`（或清理 DSH 页面数据中的相关 localStorage）即可清除锁设置。能改这些文件的人本来就能绕过此锁，请用操作系统账户与磁盘加密保护真正的安全边界。

## 开发

```powershell
node scripts\build-client.mjs   # 把 src/client/*.js 拼成 lib/client.js
node scripts\check.mjs          # 静态检查打包产物
node --test                     # 运行 node:test 测试（无外部依赖）
```

运行时无第三方依赖，只使用 DSH 提供的 React / ReactDOM / primitives。

源码布局：

| 路径 | 内容 |
|---|---|
| `src/client/prelude.js` | 共享 require、React.createElement 简写、样式注入、工具函数 |
| `src/client/lock-core.js` | 纯逻辑：哈希/校验、时间窗口、目标与锁状态解析（可在 Node 中单测） |
| `src/client/lock-engine.js` | 状态机：设置读取、锁定原因、计时器、解锁 |
| `src/client/i18n.js` | 中英文案 |
| `src/client/lock-overlay.js` | 锁屏 React 组件与 `#dsh-lock-overlay-root` 容器 |
| `src/client/settings-page.js` | 设置 → 密码锁页面 |
| `src/client/index.js` | `apply(ctx)` 与 slot/locale/configForms 接线 |
| `lib/index.js` | Host 端 Config 与远程访问门禁 |
| `lib/client.js` | 构建产物（已提交） |
| `scripts/install-profile.ps1` | 一键安装到 DSH profile |
| `test/*.test.mjs` | node:test 测试 |

## 许可证

MIT © 2026 pyseafish
