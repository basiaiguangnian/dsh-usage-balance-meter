# dsh-usage-balance-meter

> DeepSeek Harness 客户端插件：打开 DSH 页面后，在**输入框下方自动显示一行** —— 官方账户余额 ｜ 本会话费用估算（按官方峰谷价）｜ 当前峰谷时段。密钥只在电脑端（主机侧）解析，**绝不下发浏览器**。
>
> A DeepSeek Harness client plugin: after opening the DSH page, a single line
> appears **under the input box** — official account balance ｜ this-session
> cost estimate (official peak/off-peak pricing) ｜ current peak/off-peak
> window. The API key is resolved only on the host side and **never enters the
> browser**.

| 中文 | English |
| --- | --- |
| 余额来自官方 `/user/balance` 接口（与官网一致） | Balance comes from the official `/user/balance` API (identical to the website) |
| 费用按官方峰谷价表估算（北京时区） | Cost is estimated with the official peak/off-peak price table (Beijing time) |
| 中英双语，跟随 DSH 界面语言 | Bilingual, follows the DSH UI language |
| 轻量设置页（显示开关 / 价格覆盖 / 刷新间隔 / 币种） | Lightweight settings (toggles / price overrides / refresh interval / currency) |
| 开源，MIT 许可证 | Open source, MIT licensed |

---

## ✨ 功能截图（占位） / Screenshots (placeholder)

```
[ 截图占位：输入框下方一行显示  ¥41.70 ｜ 费用 ¥0.0421 ｜ in 1.2k · out 3.4k ｜ 高峰时段 ]
[ Screenshot placeholder: one line under the composer — ¥41.70 | cost ¥0.0421 | in 1.2k · out 3.4k | Peak hours ]
```

---

## 📦 安装 / Installation

要求（Requirements）：DSH `0.1.1-rc.2`（web profile）、Node.js ≥ 20、`pnpm`（缺省时安装脚本会用 corepack 兜底）。

### 方式 A：一条命令（推荐）/ One command (recommended)

```bash
npx dsh-usage-balance-meter setup
```

脚本会：定位 `$DSH_HOME/profiles/web`（默认 `~/.dsh/profiles/web`）→ 用 pnpm 装入本插件 → 向 `cordis.patch.yml` 追加一行 loader patch（幂等，可重复执行）→ 提示重启。

```bash
npx dsh-usage-balance-meter setup --profile web        # 指定 profile
npx dsh-usage-balance-meter setup --source ./dist       # 本地目录安装（开发用）
```

### 方式 B：手动 / Manual

1. 安装到 profile：

   ```bash
   cd ~/.dsh/profiles/web
   pnpm add dsh-usage-balance-meter
   ```

2. 在 `cordis.patch.yml` 追加（已存在则跳过）：

   ```yaml
   - insert:
       - id: usage-balance-meter
         name: 'dsh-usage-balance-meter'
         config:
           showBalance: true
           showCost: true
           showPeak: true
           refreshInterval: 60
           currency: auto
           priceOverrides: {}
   ```

3. 重启并硬刷新：

   ```bash
   npx @deepseek-ai/dsh web   # 重启后浏览器 Ctrl+Shift+R 硬刷新
   ```

### 配置密钥 / API key

插件通过 DSH 的凭据服务读取 `DEEPSEEK_API_KEY`（`~/.dsh/.credentials.yaml` 或进程环境变量），与模型调用共用同一把钥匙，无需额外配置。**密钥只用于主机侧请求官方余额接口，不进入浏览器。**

The plugin reads `DEEPSEEK_API_KEY` through the DSH credentials service
(`~/.dsh/.credentials.yaml` or the process environment) — the same key the
model calls use. **The key is only used host-side to query the official
balance endpoint and never enters the browser.**

---

## ⚙️ 配置 / Configuration

设置页入口：DSH 设置 → 本插件页面（中英跟随界面）。共 4 项：

| 设置项 | 说明 |
| --- | --- |
| 显示开关 | 余额 / 会话费用（含 token 用量）/ 峰谷标签 各自独立开关 |
| 价格覆盖 | 各模型单价覆盖（元/百万 tokens，填峰值价，空闲自动为一半）；留空用内置官方价表 |
| 刷新间隔 | 余额刷新秒数，默认 60（范围 10–3600） |
| 币种 | `auto`（跟随界面 → CNY）/ CNY / USD；余额始终按官方接口原币种显示 |

Settings page: DSH Settings → this plugin. Four items — display toggles
(balance / cost incl. tokens / peak label), per-model price overrides
(CNY per 1M tokens, peak values; off-peak is half automatically; empty =
built-in official table), balance refresh interval in seconds (default 60,
range 10–3600), and currency (`auto` follows the UI → CNY, or CNY / USD; the
balance always shows in the API's native currency).

> 费用为**估算值**，以官方账单为准；价表快照于 2026-08-23 抓取，官方调价后请在设置页覆盖或等待版本更新。
> Cost figures are **estimates**; the official bill wins. The built-in price
> table was captured on 2026-08-23; override prices in settings or update the
> plugin when DeepSeek changes pricing.

---

## 🗑️ 卸载 / Uninstall

### 一条命令 / One command

```bash
npx dsh-usage-balance-meter setup --remove
```

### 手动 / Manual

1. 从 `cordis.patch.yml` 删除 `usage-balance-meter` 的 insert 行（连同注释）。
2. 卸载依赖：

   ```bash
   cd ~/.dsh/profiles/web
   pnpm remove dsh-usage-balance-meter
   ```

3. 重启 `dsh web` 并硬刷新浏览器。插件不写任何持久化状态，卸载即干净。

The plugin keeps no persistent state of its own — uninstalling the patch row
and the package is a clean removal.

---

## 🔒 安全说明 / Security

- API 密钥只在主机侧解析与使用；浏览器端代码不含、也不请求任何密钥。
- 余额接口请求仅携带 `Authorization: Bearer`，无其他鉴权信息外发。
- 本插件不收集、不上传任何数据（除官方余额接口本身）。

- The API key is resolved and used host-side only; the browser bundle never
  contains or requests it.
- Balance requests carry only `Authorization: Bearer`; nothing else is sent.
- No telemetry, no third-party endpoints (only the official balance API).

---

## 📄 License

[MIT](./LICENSE)

## 🧩 兼容性 / Compatibility

目标版本 `@deepseek-ai/dsh@0.1.1-rc.2`。投影 API 使用 `stateSchema` + `wire`
新形态；DSH 版本升级若导致槽位/投影变动，请升级插件或查阅 README。
