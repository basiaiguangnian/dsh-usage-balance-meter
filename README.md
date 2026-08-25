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
| 余额/用量来自可配置数据源：官方 `/user/balance` 或代理网关累计用量 `/v1/dashboard/billing/usage`（方案A） | Balance/usage comes from a configurable source: official `/user/balance` or proxy cumulative usage `/v1/dashboard/billing/usage` (Option A) |
| **供应商联动**：显示当前 API 调用地址；官方供应商按峰谷价算费用，第三方供应商显示总 token 用量（可配置平峰价后显示费用） | **Provider-aware**: shows the current API endpoint; official providers bill with peak/off-peak prices, third-party providers show total token usage (or a cost estimate once flat prices are configured) |
| 费用按官方峰谷价表估算（北京时区） | Cost is estimated with the official peak/off-peak price table (Beijing time) |
| 中英双语，跟随 DSH 界面语言 | Bilingual, follows the DSH UI language |
| 轻量设置页（显示开关 / 价格覆盖 / 刷新间隔 / 币种 / 数据源 / 接口地址 / 第三方价格） | Lightweight settings (toggles / price overrides / refresh interval / currency / balance source / base URL / third-party prices) |
| 开源，MIT 许可证 | Open source, MIT licensed |

---

## ✨ 功能截图（占位）/ Screenshots (placeholder)

```
[ 截图占位：输入框下方一行胶囊显示 —— ¥41.70 ｜ 费用 ¥0.0421 ｜ in 1.2k · out 3.4k ｜ 空闲时段 ｜ https://ai.ideatech.info/v1 ]
[ Screenshot placeholder: one pill row under the composer — ¥41.70 | cost ¥0.0421 | in 1.2k · out 3.4k | Off-peak | https://ai.ideatech.info/v1 ]
```

UI 原型：已选定 **v2 胶囊风格**，并吸收 **v4 的调用地址显示**（其余方案见
[`docs/prototypes/index.html`](docs/prototypes/index.html)）。
UI prototypes: **v2 pill style** was chosen, with the **v4 provider-address
display** merged in (other options in [`docs/prototypes/index.html`](docs/prototypes/index.html)).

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
           balanceMode: balance        # balance（官方余额）| usage（代理累计用量）
           balanceBaseUrl: ""          # 留空=官方 https://api.deepseek.com；代理模式填网关地址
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

设置页入口：DSH 设置 → 本插件页面（中英跟随界面）。共 7 项：

| 设置项 | 说明 |
| --- | --- |
| 显示开关 | 余额/用量 ｜ 会话费用（含 token 用量）｜ 峰谷标签 各自独立开关 |
| 价格覆盖 | 各模型单价覆盖（元/百万 tokens，填峰值价，空闲自动为一半）；留空用内置官方价表 |
| 刷新间隔 | 余额/用量刷新秒数，默认 60（范围 10–3600） |
| 币种 | `auto`（跟随界面 → CNY）/ CNY / USD；余额/用量按接口返回原币种显示 |
| 余额数据源 | `balance`（官方余额 `/user/balance`）或 `usage`（代理累计用量 `/v1/dashboard/billing/usage`） |
| 接口地址 | 留空默认官方 `https://api.deepseek.com`；**代理模式**填网关地址（如 `https://ai.ideatech.info`），用量按网关返回（分 → USD） |
| 第三方供应商价格 | 各模型平峰价（元/百万 tokens，不区分峰谷）；**留空则第三方供应商只显示总 token 用量**，配置后按此价估算费用 |

Settings page: DSH Settings → this plugin. Seven items — display toggles
(balance/usage, cost incl. tokens, peak label), per-model price overrides
(CNY per 1M tokens, peak values; off-peak is half automatically; empty =
built-in official table), balance/usage refresh interval in seconds (default
60, range 10–3600), currency (`auto` follows the UI → CNY, or CNY / USD;
balance/usage always shows in the API's returned currency), balance source
(`balance` = official `/user/balance`, `usage` = proxy cumulative usage
`/v1/dashboard/billing/usage`), API base URL (empty = official
`https://api.deepseek.com`; set the gateway URL in proxy mode, usage units
follow the gateway: cents → USD), and third-party flat prices (CNY per 1M
tokens, no peak/off-peak; empty = third-party providers show total token
usage only, configured = cost estimate).

### 供应商联动 / Provider-aware display

插件读取 DSH 的 `settings` 服务（`llm-pi-ai` 供应商表 + `agent-default-model`
默认路由），把当前会话的供应商解析成**调用地址**并展示在胶囊行末尾：

- **官方供应商**（地址主机为 `api.deepseek.com`）：费用按官方峰谷价表估算（现有逻辑）；
- **第三方供应商**（如 `ai.ideatech.info`）：默认显示**总 token 用量**；
  在设置页「第三方供应商价格」配置平峰价后改为显示费用（不区分峰谷，按配置价平算）；
  未配置价格时，鼠标悬停在用量胶囊上会提示「可在设置中配置价格」。

会话尚未发请求时回退到 `agent-default-model` 的默认路由；供应商无法解析时保持
原有官方费用显示（向后兼容）。

The plugin reads the harness `settings` service (`llm-pi-ai` provider table
and the `agent-default-model` default route) and resolves the session's
provider into an **API endpoint** shown as the last pill:

- **Official provider** (base URL host is `api.deepseek.com`): cost estimated
  with the official peak/off-peak table (existing logic);
- **Third-party provider** (e.g. `ai.ideatech.info`): shows **total token
  usage** by default; configure flat prices under "Third-party provider
  prices" to switch to a cost estimate (flat, no peak/off-peak). With no
  configured prices, hovering the usage pill hints that prices can be
  configured.
- Before any request, the view falls back to the `agent-default-model`
  default route; an unresolvable provider keeps the official cost display
  (backwards compatible).

### 代理模式 / Proxy mode（方案A）

切换到第三方网关（如 New API）后，官方 `/user/balance` 在网关侧通常不可用
（被劫持为管理台页面）。此时在设置页把「余额数据源」改为 `usage`，并把
「接口地址」填为网关地址即可显示**累计用量**（`GET <网关>/v1/dashboard/billing/usage`，
`total_usage` 单位分，显示为 USD）。网关不暴露「剩余余额」概念，只提供用量。

After switching to a third-party gateway (e.g. New API), the official
`/user/balance` is usually unavailable there. Set the balance source to
`usage` and the base URL to the gateway to show **cumulative usage**
(`GET <gateway>/v1/dashboard/billing/usage`, `total_usage` in cents, shown in
USD). Gateways expose no "remaining balance" concept to API keys — only usage.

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
