# IPScope

> 网络出口与隐私自检：无广告、无追踪、纯静态。

**IPScope** 是一个干净、无广告、无追踪、纯静态的 IP 检测与隐私自检网站，可以看作 [ippure.com](https://ippure.com/) 的自建替代品：打开即显示出口 IP、地理位置、运营商 / ASN、时区，并附带多源交叉验证、DNS 加密解析检查、WebRTC 泄露检测、浏览器指纹和代理 / VPN 风险提示。

- 线上地址：<https://eange1o.github.io/ipscope/>
- 源码仓库：<https://github.com/EAnge1o/ipscope>
- 技术栈：原生 HTML + CSS + JavaScript，**零依赖、零构建、零后端、零 Cookie、零统计脚本**
- 界面：参考 [The Guardian Design System](https://design.theguardian.com/) 的编辑设计语言——衬线大标题、深海军蓝底色、暗蓝高亮、蓝系板块色、细线分隔与 lozenge 按钮；**单一深色主题、统一深蓝色调**，不使用黄色；自托管开源字体，不请求 Google Fonts；中文为主，响应式

![IPScope 桌面端界面](screenshots/desktop-overview.jpg)

## 功能

| 模块 | 内容 |
| --- | --- |
| 出口概览 | 主出口 IP（IPv4 优先，IPv6 单栈时自动切换）、国家 / 省市区、经纬度、邮编、运营商、ASN、时区、网络类型；一键复制 IP 或整份文字摘要 |
| 双栈出口 | 同时展示 IPv4 与 IPv6 的共识 IP、归属地、运营商与 ASN；Cloudflare 边缘节点、TLS / HTTP 版本、WARP 状态 |
| 多源交叉验证 | 7 个初始数据源并行请求 + 针对共识 IP 的二次校验（iplocation.net），显示每个源的出口 IP、归属地、运营商 / ASN、延迟与状态；自动计算各协议族共识 IP，比对国家 / 地区、ASN、时区是否一致，并标出分歧 |
| DNS 加密解析与泄露面 | 通过 AliDNS / Cloudflare / Google 三个公共 DoH 解析 `whoami.akamai.net` 与 `o-o.myaddr.l.google.com`，展示每个解析器的可达性、延迟、出口解析器 IP、是否转发 EDNS Client Subnet（ECS）子网，并判断 ECS 是否与出口同子网 |
| WebRTC 泄露检测 | 用 Cloudflare / Google STUN 收集 ICE 候选，区分 `host` / `srflx` / `relay`、mDNS 隐藏地址与公网地址，并与出口 IP 比对；不一致时给出高风险提示 |
| 代理 / VPN 风险信号 | 综合网络类型（ISP / hosting / business / education）、Cloudflare WARP / Gateway、系统时区与 IP 时区、浏览器语言与 IP 国家、WebRTC、IPv4/IPv6 归属一致性、DNS ECS、多源归属冲突等信号，给出四级启发式风险等级和逐条解释 |
| 浏览器指纹 | UA、Client Hints、平台、语言、系统时区与 UTC 偏移、屏幕 / 视口 / DPR、CPU 线程、设备内存、触控能力、Cookie / DNT / GPC、WebGL 厂商与渲染器、Canvas 哈希，以及本地组合生成的指纹 ID；全部在浏览器内计算，不上传 |
| 降级与容错 | 每个数据源独立超时与错误展示；任一源失败只影响对应行；IP 源全部失败时仍可使用 DNS / WebRTC / 指纹；无 IPv6、无 WebGL、无 `screen` 等环境差异均有兜底文案 |

### 截图

| 桌面端 · 多源交叉验证 | 桌面端 · DNS 检测 |
| --- | --- |
| ![多源交叉验证](screenshots/desktop-sources.jpg) | ![DNS 检测](screenshots/desktop-dns.jpg) |

| 桌面端 · WebRTC 与风险信号 | 桌面端 · 浏览器指纹 |
| --- | --- |
| ![WebRTC 与风险信号](screenshots/desktop-webrtc.jpg) | ![浏览器指纹](screenshots/desktop-fingerprint.jpg) |

| 移动端 · 出口概览 | 移动端 · 多源交叉验证 |
| --- | --- |
| ![移动端出口概览](screenshots/mobile-overview.jpg) | ![移动端多源交叉验证](screenshots/mobile-sources.jpg) |

更多移动端截图见 [`screenshots/`](screenshots/)。

## 设计系统

2027-01-01 的前端重做以 [design.theguardian.com](https://design.theguardian.com/) 为参考，只借鉴其公开的编辑设计语言，不使用 Guardian 的商标、logo、roundel 或专有字体文件：

| 维度 | 做法 |
| --- | --- |
| 色彩 | 统一深蓝色调：页面 `#0A111C`、容器 `#111A2B`、边框 `#24324A`、正文 `#EEF2F8` / `#C3CEDF` / `#8C9BB2`；暗蓝强调色 `#1B4B91`（悬停 `#2459A8`）与 `#2F66B3` 用于出口 IP、指纹 ID、主按钮、字标方点与页脚栏目标题；顶条 `#081426`、页脚 `#071120`；板块色统一为蓝系明度变体：`#6A9BE6` / `#4F82CC` / `#5B90DC` / `#7C9FD6` / `#4677C2`，并配深蓝 faded 背景；风险等级保留低饱和语义色（绿 / 琥珀 / 橙 / 红），数据源徽章统一为蓝系 |
| 标题与正文 | 英文标题与数字使用开源的 **Fraunces** 可变衬线体（高对比、大字号光学尺寸，接近 Guardian Headline 的编辑气质）；中文标题使用 **Noto Serif SC** 子集（重命名为 `IPScope Serif SC`，粗宋体标题）；UI、数据与正文使用 **Inter** 可变无衬线体；IP、哈希、坐标等技术值使用等宽字体 |
| 字体加载 | 三套字体全部放在 `assets/fonts/` 自托管（`fraunces-var.woff2` 约 121 KB、`inter-var.woff2` 约 48 KB、`ipscope-serif-sc-subset.woff2` 约 300 KB），`font-display: swap` 并预加载标题字体；**没有任何第三方字体请求**。中文子集只包含当前页面用到的字符，新增中文文案时若出现缺字会自动回退到系统的 Noto Serif SC / 宋体 |
| 版式 | 最大宽度 1300px，12 栏 / 20px 间距的编辑网格；每个板块是 `#111A2B` 底、1px `#24324A` 边框、顶部 4px 蓝系板块色粗线的 flat container，无圆角、无阴影、无渐变 |
| 字体层级 | 报头 `IPScope` 大字标 + 暗蓝方点；主标题 `h1` 与各板块 `h2` 用衬线体；板块小标题（kicker）用带字距的粗体大写无衬线并着蓝系板块色；导语与正文用无衬线 |
| 高亮与组件 | 出口 IP 放在 `#1B4B91` 暗蓝高亮块上（白色衬线字，`box-decoration-break: clone`，长 IPv6 换行时逐行高亮）；指纹 ID 使用整块 `#1B4B91` 底 + 白字；风险等级用大号衬线字 + 四格矩形 meter；标签为 2px 小圆角方形 tag（非胶囊）；分隔用 1px 细线与表头 2px 亮色线；按钮为 Guardian 风格 lozenge（全圆角胶囊）：主操作暗蓝底白字、次操作描边、指纹块内深海军蓝底白字 |
| 主题 | 仅保留单一深色主题，整体统一为深蓝色调：页面 `#0A111C`、容器 `#111A2B`、暗蓝强调 `#1B4B91`、顶条 `#081426`、页脚 `#071120`；不再使用任何黄色，也没有浅色主题、主题切换按钮或 `localStorage` 写入 |
| 响应式 | ≤1080px 出口主卡占满 12 栏、风险与双栈并排；≤900px 报头上下堆叠、DNS 单列；≤820px 数据源表格转为卡片、详情 2×2；≤700px 移动端布局（顶部蓝条、横向滚动导航、简报 2×2、单列侧卡）；375px 下无横向溢出 |

字体许可：Fraunces、Inter、Noto Serif SC 均为 SIL Open Font License 1.1，许可全文见 [`assets/fonts/LICENSES.txt`](assets/fonts/LICENSES.txt)。

## 本地运行

不需要安装依赖或构建，任意静态文件服务器即可：

```powershell
cd "C:\claude projects\ipscope"
python -m http.server 8080
# 浏览器打开 http://localhost:8080
```

也可以使用 `npx serve .` 或 VS Code Live Server。建议通过 `http://localhost` 访问而不是直接双击 `index.html`：部分浏览器在 `file://` 下对剪贴板、WebRTC 或跨域请求有额外限制。

## 部署到 GitHub Pages

仓库已经包含 GitHub Actions 工作流 [`.github/workflows/pages.yml`](.github/workflows/pages.yml)：

1. 把代码推到 GitHub 仓库的 `main` 分支。
2. 在仓库 **Settings → Pages → Build and deployment** 中把 **Source** 设为 **GitHub Actions**；或者用命令行启用：

   ```powershell
   gh api -X POST repos/OWNER/REPO/pages -f build_type=workflow
   ```

3. 工作流会自动执行：`actions/configure-pages@v5` → `actions/upload-pages-artifact@v3`（上传仓库根目录）→ `actions/deploy-pages@v4`。
4. 部署完成后访问 `https://<owner>.github.io/<repo>/`。

当前线上站点：**<https://eange1o.github.io/ipscope/>**

> 缓存提示：GitHub Pages 的 CDN 对静态资源返回 `Cache-Control: max-age=600`（约 10 分钟）。`index.html` 通过 `?v=8` 查询参数引用 `styles.css`、`app.js`；修改静态资源后请同步递增这个版本号，避免访客拿到旧文件。

## 数据源与频率限制

所有请求都由浏览器直接发往下列第三方公共服务，**不经过任何自建代理或后端**。限额与条款可能随时调整，以下为编写时的实测情况与官方常见说明，请以各服务官网为准；个人低频使用即可，脚本化高频调用请自行申请 Key 或自建服务。

| 数据源 | 用途 / 字段 | 免费与频率限制（以官网为准） | CORS / 备注 |
| --- | --- | --- | --- |
| [`ipwho.is`](https://ipwho.is/) | 综合归属：IP、国家 / 地区、省市区、经纬度、邮编、时区、ASN、ISP、`connection.type` | 免费、无需 Key；免费额度与条款以官网为准，适合低频使用 | `Access-Control-Allow-Origin: *`；免费响应中的 `security` 字段实测为 `null`，因此不用于代理判定 |
| [`api.ipapi.is`](https://api.ipapi.is/) | 综合归属：IP、国家、省市区、经纬度、时区、公司、ASN | 免费匿名层（无 Key）返回 12 个字段；不含 `is_proxy` / `is_vpn` 等风险字段；限额以官网为准 | `Access-Control-Allow-Origin: *`；在本次内置浏览器实测中连接被重置，界面会显示失败并继续使用其他源 |
| [`api.country.is`](https://api.country.is/) | 出口 IP + 国家代码 | 免费、无需 Key、开源 | `Access-Control-Allow-Origin: *` |
| [`Cloudflare Trace`](https://www.cloudflare.com/cdn-cgi/trace) | 出口 IP、国家代码 `loc`、边缘节点 `colo`、`warp`、`gateway`、TLS / HTTP 版本 | 免费公共端点，无公开配额；请勿滥用 | `Access-Control-Allow-Origin: *`；返回 `key=value` 纯文本 |
| [`ipify`](https://www.ipify.org/)（`api64.ipify.org`） | 出口 IP（IPv4 / IPv6 自动） | 免费、无需注册；官方长期宣称不限请求量，合理使用 | `Access-Control-Allow-Origin: *` |
| [`icanhazip`](https://icanhazip.com/)（`ipv4.icanhazip.com` / `ipv6.icanhazip.com`） | IPv4 与 IPv6 出口分别回显 | 免费公共回显服务，合理使用 | `Access-Control-Allow-Origin: *`；无对应协议栈时请求失败，界面显示「无 IPv6 出口」等提示 |
| [`iplocation.net`](https://www.iplocation.net/)（`api.iplocation.net/?ip=<IP>`） | 对共识 IP 做二次校验：国家、ISP | 免费、无需 Key；限额以官网为准 | `Access-Control-Allow-Origin: *`；只接受显式 `ip` 参数，因此作为第二轮校验而不是初始源 |
| [`AliDNS DoH`](https://www.alidns.com/)（`dns.alidns.com/resolve`） | DoH JSON：`whoami.akamai.net` A、`o-o.myaddr.l.google.com` TXT | 免费公共加密 DNS，合理使用 | `Access-Control-Allow-Origin: *`；中国大陆网络可达性好 |
| [`Cloudflare DoH`](https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/)（`cloudflare-dns.com/dns-query`） | DoH JSON 查询同上 | 免费公共加密 DNS，合理使用 | 需要 `Accept: application/dns-json`；正常网络返回 `*`；本次命令行 `curl` 被重置，但内置浏览器实测可达 |
| [`Google Public DNS`](https://developers.google.com/speed/public-dns/docs/doh/json)（`dns.google/resolve`） | DoH JSON 查询同上 | 免费公共加密 DNS，合理使用 | 正常网络返回 `*`；本次命令行 `curl` 超时，但内置浏览器实测可达，并返回了 ECS 子网 |
| STUN：`stun.cloudflare.com:3478`、`stun.l.google.com:19302`、`stun1.l.google.com:19302` | WebRTC ICE 候选收集 | 免费公共 STUN，可能被网络环境阻断 | 不是 HTTP API，不受 CORS 约束；全部不可达时只显示本地候选或「未返回候选」 |

### 未采用 / 替换记录

编写与实测过程中遇到以下 CORS、配额或可用性问题，均已换源或在界面降级，记录如下：

| 候选源 | 遇到的问题 | 处理 |
| --- | --- | --- |
| `api.ipify.org` | 本机命令行测试 TLS 连接被重置 | 改用同服务的 `api64.ipify.org`（内置浏览器实测可达） |
| `ipapi.co` | 测试环境返回 Cloudflare 403 质询页（`Just a moment...`），浏览器 `fetch` 无法稳定使用；免费额度约 1,000 次/天 | 不采用 |
| `ip-api.com` | 免费接口仅支持 HTTP，在 HTTPS 的 GitHub Pages 上会被当作混合内容拦截；HTTPS 与 `proxy` 等字段需要付费 | 不采用；代理判断改用启发式信号组合 |
| `ipinfo.io` | 测试环境返回 Cloudflare 质询或连接中断；无 token 的免费响应不含 `privacy` 字段 | 不采用 |
| `freeipapi.com` | 307 重定向后超时 | 不采用 |
| `ipwhois.app` | 429 `Rate limit exceeded` | 不采用 |
| `api.ip.sb/geoip` | 403 Forbidden | 不采用 |
| `api.ip2location.io` | 响应带 `is_proxy` 字段、自述 1,000 次/天，但**没有** `Access-Control-Allow-Origin`，浏览器 CORS 不可用 | 不采用 |
| `proxycheck.io` | 有 `proxy` / `risk` / `vpn` 字段，但响应没有 `Access-Control-Allow-Origin` | 不采用 |
| `api.bigdatacloud.net` | 403 `access denied or your quota limit has been exceeded` | 不采用 |
| `doh.pub`（DNSPod DoH） | DoH JSON 可用，但响应没有 `Access-Control-Allow-Origin`，浏览器跨域不可用 | 不采用；保留 AliDNS 作为默认可达的 DoH |
| Cloudflare / Google DoH | 本机命令行 `curl` 访问超时或被重置；但内置浏览器实测两者均可达，Google 还返回了 ECS | **保留**，并设置 7 秒超时，失败时仍由 AliDNS 提供结果 |
| 第三方“完整 DNS 泄露测试”服务 | 真正的泄露测试需要权威 DNS 服务器记录随机子域查询的来源，通常依赖额外会话或后端，不符合纯静态零后端的定位 | 不集成；改为能力边界内的 DoH 可达性 + 解析器出口 + ECS 近似检测，并在界面明确说明（见下文） |

## 检测原理与边界

### 多源交叉验证

- 第一轮并行请求 7 个初始源（`ipwho.is`、`ipapi.is`、`Cloudflare Trace`、`country.is`、`ipify`、`icanhazip` IPv4、`icanhazip` IPv6），每个源独立 8 秒超时。
- 第一轮结束后，按 IPv4 / IPv6 分组统计出现次数最多的 IP 作为该协议族的共识地址；如果同一协议族出现多个不同地址，会标记为「存在分歧」。
- 随后对每个共识 IP 追加一次 `iplocation.net` 校验；如果某个协议族的共识 IP 没有 `ipwho.is` 的综合数据（例如双栈环境下 `ipwho.is` 只返回了 IPv6），会额外请求 `ipwho.is/<ip>` 补充 `connection.type`、邮编等字段，用于风险判断。
- 「综合源」指除国家 / 地区外还能提供至少一项归属字段（省市区 / ISP / ASN / 时区）的数据源；`Cloudflare Trace`、`country.is` 只确认国家 / 地区，单独计数，避免把纯国家源算成完整交叉验证。
- 归属字段采用「综合源优先、缺字段互补」的合并策略：`ipwho.is` > `ipapi.is` > `iplocation.net`，不会用低优先级源覆盖已有值。

### DNS 检测：为什么叫「近似检测」

纯静态页面**无法**观察你的操作系统 / 路由器实际把 DNS 查询发给了谁。真正的 DNS 泄露测试需要：为每个访客生成随机子域，由自建权威 DNS 服务器记录哪些递归解析器来查询过、来源 IP 是什么，再与出口 IP 比对——这必须有一个后端。

本站坚持零后端，因此只做三件可以诚实做到的事：

1. **DoH 可达性**：浏览器能否访问 AliDNS / Cloudflare / Google 的公共加密 DNS。
2. **解析器出口 IP**：通过 DoH 查询 `whoami.akamai.net` 与 `o-o.myaddr.l.google.com`，看公共解析器自己看到的出口地址。它与你的出口 IP 不同是正常的——公共 DoH 由服务商代你递归解析。
3. **ECS 子网转发**：读取 `o-o.myaddr.l.google.com` 的 TXT 回答里是否包含 `edns0-client-subnet x.x.x.x/nn`。如果解析器把你的子网转发给了权威服务器，会标为「留意」；如果该子网与你的出口同子网，会额外注明。

界面中的说明卡片会向访客解释这一边界，不会把「DoH 可达」冒充成「没有 DNS 泄露」。

### WebRTC 检测

- 创建 `RTCPeerConnection`，配置 Cloudflare 与 Google 的 STUN 服务器，收集 ICE 候选约 4.2 秒或直到收集完成。
- 解析 `candidate` 字符串，区分候选类型（`host` / `srflx` / `prflx` / `relay`）、协议、地址与端口；识别 mDNS `.local` 隐藏地址、私有 / 保留地址与公网地址，IPv4-mapped IPv6 会还原为 IPv4 再比较。
- 把公网候选与当前共识出口 IP（IPv4 / IPv6 都算）比对：全部匹配或没有公网候选 → 通过；出现不匹配的公网候选 → 标记高风险信号。若出口 IP 数据源尚未返回，不会贸然判定「一致」或「不一致」，而是显示「公网 IP 可见，无法比对」。

### 风险信号与评分

| 信号 | 级别 | 说明 |
| --- | --- | --- |
| 网络类型 `hosting` | 留意 | `ipwho.is` 的 `connection.type` 为托管 / 数据中心，常见于 VPN、代理、云主机 |
| Cloudflare WARP 开启 | 提示 | Trace 返回 `warp=on` / `plus`；`gateway=on` 另加提示 |
| 系统时区与 IP 时区不同 | 留意 | 按 IANA 名称与当前 UTC 偏移比较；名称不同但偏移相同会标为「时区偏移一致（名称不同）」并通过，同时在说明中提醒 |
| 浏览器语言与 IP 国家常见语言不同 | 提示 | 仅作参考，不计入分数；没有对照表的小国显示「无法比较」 |
| WebRTC 公网候选与出口不一致 | 高风险 | 计 2 分 |
| IPv4 / IPv6 归属国家或 ASN 不同 | 提示 | 不计入分数；可能是双栈分流、代理只接管一种协议或 GeoIP 差异 |
| DoH 解析器转发 ECS 子网 | 留意 | 解析器把客户端子网暴露给权威 DNS |
| 多源归属冲突 | 留意 | 同一出口 IP 的国家 / 地区、ASN 或时区在不同综合源之间不一致 |

计分：`score = 高风险 × 2 + 留意 × 1`。`0` → 低；`1` → 偏低；`2–4` → 中等；`≥5` → 较高。所有信号都会在页面上逐条展示，**这是启发式判断，不是断言**：企业网络、云桌面、跨境出行、隐私浏览器或 GeoIP 误差都可能触发提示。

### 浏览器指纹

- 所有字段均在浏览器本地通过标准 Web API 读取；Canvas 与 WebGL 仅在内存中绘制 / 查询，不发送到任何服务器。
- 指纹 ID 由 UA、平台、语言、系统时区、屏幕尺寸 / DPR、CPU 线程、设备内存、触控点、WebGL 厂商与渲染器、Canvas 哈希拼接后在本地哈希（cyrb53 变体，14 位十六进制）得到。
- 不同浏览器、隐私插件、字体或 GPU 驱动都会改变结果；它只用于让你了解自己的可识别面，不用于跨站追踪。

## 降级与容错

- **IP 源**：每个源独立 `AbortController` 超时（8 秒）；失败行保留在表格中，显示「超时」「限流 429」「拒绝访问 403」「网络 / CORS 受限」等状态，鼠标悬停可看具体错误。`icanhazip` 的 IPv6 / IPv4 失败会显示「无 IPv6 / IPv4 出口」。
- **第二轮校验 / 补充**：`iplocation.net` 失败只影响自己的行；`ipwho.is/<ip>` 补充查询失败会被静默忽略，不影响核心数据源。
- **全部 IP 源失败**：出口卡片显示说明性空状态，页面不会白屏；DNS、WebRTC、指纹和页脚仍正常渲染。
- **DNS**：任一解析器失败只影响自己的卡片；三个都失败时显示「DoH 检测不可用」，并明确说明这不等于 DNS 泄露。
- **WebRTC**：浏览器不支持、没有 STUN 响应、只拿到 mDNS 候选、只拿到私有地址分别有独立文案；不会卡住页面。
- **指纹**：WebGL 不可用、`deviceMemory` / `userAgentData` 缺失、`screen.width` 为 0（部分内嵌浏览器）均有兜底显示。
- **CSP**：页面通过 `<meta http-equiv="Content-Security-Policy">` 把 `connect-src` 限制在上述 API 域名，`script-src 'self'`，`font-src 'self'`，没有内联脚本、没有外部字体 / 图片 / 统计脚本。

## 隐私声明

- 没有后端、没有 Cookie、没有统计 / 广告 / 埋点脚本、没有外部字体与图片请求；Fraunces、Inter 与中文标题字体子集都由本站同源提供。
- 本站不使用 Cookie、`localStorage` 或其他浏览器端存储，不保存任何检测结果；页面刷新即重新检测。
- 所有 `fetch` 都使用 `credentials: 'omit'`、`referrerPolicy: 'no-referrer'`、`cache: 'no-store'`，不向第三方 API 发送 Cookie 或来源页面。
- 你的 IP 与浏览器请求头（如 User-Agent）对下列第三方服务可见，并受其隐私政策约束：`ipwho.is`、`api.ipapi.is`、`api.country.is`、`www.cloudflare.com`、`api64.ipify.org`、`ipv4.icanhazip.com`、`ipv6.icanhazip.com`、`api.iplocation.net`、`dns.alidns.com`、`cloudflare-dns.com`、`dns.google`，以及 STUN 服务器 `stun.cloudflare.com`、`stun.l.google.com`、`stun1.l.google.com`。
- 这些服务可能记录请求日志、按 IP 限流；如果你在代理 / VPN 后访问，它们看到的是对应出口 IP。
- 页面不保存任何检测结果；刷新即重新检测。

## 线上验证记录（2027-01-02 UTC，Guardian 风格重做 + 深蓝统一色调版）

- 线上地址：<https://eange1o.github.io/ipscope/>（仓库 `EAnge1o/ipscope`，public；GitHub Pages Source = GitHub Actions，部署成功）。
- **验证环境 A（直连，Claude 内置浏览器）**：直接访问线上页面，出口为上海联通 `223.166.205.195` / `2408:820c:...`；在 1280 × 900、1024 × 768、375 × 812 三种视口下检查文本、计算样式、控制台与溢出。
- **验证环境 B（代理，Playwright Chromium，用于截图）**：视口 1280 × 900 与 375 × 812，经代理出网，出口为新加坡数据中心 `208.115.197.171`（Limestone Networks，AS46475）；STUN 暴露的真实地址仍为上海联通，因此触发 WebRTC 不一致与「中等」风险。`screenshots/` 下 10 张截图均来自环境 B。两个环境结果不同，正好覆盖「正常直连」与「代理泄露」两种展示。
- **字体**：`document.fonts` 显示 `Fraunces`、`Inter`、`IPScope Serif SC` 全部 `loaded`，均从同源 `assets/fonts/` 加载，无第三方字体请求。

| 检测项 | 实测结果 |
| --- | --- |
| IP 数据源（直连） | 8 / 9 成功：`ipwho.is`、`Cloudflare Trace`、`country.is`、`ipify`、`icanhazip IPv4`、`icanhazip IPv6`、`iplocation.net` 的 IPv4 / IPv6 校验均成功；`ipapi.is` 超时（显示「超时」）；双栈出口 IPv4 `223.166.205.195`（共识 3/3）+ IPv6 `2408:820c:...`（共识 6/6） |
| 归属与风险（直连） | 中国 · 上海；China Unicom Shanghai City Network；AS17621；`Asia/Shanghai`；风险「低」；WebRTC 公网候选与出口一致；DNS 仅 AliDNS 可达（1/3，Cloudflare / Google 超时），未携带 ECS |
| IP 数据源（代理） | 6 / 8 成功：`ipwho.is`、`Cloudflare Trace`、`country.is`、`ipify`、`icanhazip IPv4`、`iplocation.net` 返回 `208.115.197.171`；`ipapi.is` 连接被重置（「网络 / CORS 受限」）；`icanhazip IPv6` 无 IPv6 出口（「无 IPv6 出口」） |
| 归属与风险（代理） | IPv4 共识 6/6；新加坡 · 中区；AS46475；`Asia/Singapore`（与系统时区偏移相同、名称不同，界面已说明）；风险「中等」（WebRTC 不一致 + 数据中心网络 + ECS 子网转发） |
| DNS / DoH（代理） | 3 / 3 可达；AliDNS 与 Cloudflare 未携带 ECS；Google 返回 `edns0-client-subnet 208.115.197.0/24`（与出口同子网）→ 正确标记「发现 ECS 子网转发」 |
| WebRTC（代理） | 收集到 mDNS 隐藏候选 + 公网 `srflx` 候选 `223.166.205.195`、`2408:820c:...`，与出口 `208.115.197.171` 不一致 → 正确标记「发现不一致」并计为高风险信号 |
| 版式（1280 / 1024 / 375） | 1280：12 栏网格，出口主卡 8 栏 + 风险 / 双栈 4 栏，IP 单行；1024：主卡占满 12 栏、风险与双栈并排、IP 单行、详情 4 列；375：顶部蓝条 44px 单行、报头 / 导航 / 简报 2×2、IP 30px 单行、详情 1 列，`scrollWidth === innerWidth === 375`，无横向溢出；≤820 数据源表转卡片、候选表隐藏端口 / 协议列 |
| 配色与主题 | 仅深色主题，统一深蓝色调：页面 `#0A111C`、容器 `#111A2B`、出口 IP 高亮块 / 指纹 ID 块 / 重新检测按钮为暗蓝 `#1B4B91` + 白字，顶条 `#081426`、页脚 `#071120`；无黄色、无浅色模式、无主题切换按钮，加载后 `localStorage` 为空，不写入任何浏览器端存储 |
| 浏览器指纹 | 正常生成指纹 ID、Canvas 哈希与 WebGL 渲染器；DPR 四舍五入显示（如 `1` / `1.25`）；内嵌浏览器 `screen.width = 0` 时回退为「未提供」；16 个字段完整铺满 3 列网格 |
| 控制台 | 无 JavaScript 异常；仅出现预期内的资源加载失败（`ipapi.is`、`ipv6.icanhazip.com`） |

截图文件（均为深色主题）：`screenshots/desktop-overview.jpg`、`desktop-sources.jpg`、`desktop-dns.jpg`、`desktop-webrtc.jpg`、`desktop-fingerprint.jpg`、`mobile-overview.jpg`、`mobile-sources.jpg`、`mobile-dns.jpg`、`mobile-webrtc.jpg`、`mobile-fingerprint.jpg`。

交互验证（线上）：点击「重新检测」后按钮进入加载态并重新完成一轮检测（更新于时间变化）；用真实鼠标点击「复制 IP」按钮，标签短暂变为「已复制」并加上 `is-done` 状态，随后恢复；页面加载与交互后 `localStorage.length === 0`，无主题切换入口。

## 项目结构

```text
ipscope/
├── index.html                  # 页面骨架、报头 / 导航 / 各板块标题、CSP
├── styles.css                  # Guardian 风格深色设计系统、响应式布局
├── app.js                      # 数据源、共识算法、DNS / WebRTC / 指纹 / 风险与渲染
├── favicon.svg                 # 深海军蓝底 + 蓝系雷达图标
├── assets/fonts/               # 自托管字体：Fraunces、Inter、Noto Serif SC 子集与许可
├── .nojekyll                   # 关闭 Jekyll 处理
├── .github/workflows/pages.yml # GitHub Pages 自动部署
├── screenshots/                # 线上实测截图（桌面 / 移动，深色主题）
├── LICENSE                     # MIT
└── README.md
```

## 自定义数据源

在 `app.js` 的 `SOURCE_DEFS` 中追加一项即可，最小形状：

```js
{
  id: 'my-source', name: 'My Source', host: 'api.example.com', badge: 'MS',
  color: '#334155', ink: '#fff',
  run: async () => {
    const { data, latency } = await fetchWithTimeout('https://api.example.com/ip', { timeout: SOURCE_TIMEOUT });
    // 返回归一化后的 data（至少包含 ip；可选 countryCode / region / city / lat / lon / timezone / isp / asn / connectionType）
    return { latency, data: normalizeIpOnly(data.ip) };
  },
}
```

同时把新域名加入 `index.html` 的 `connect-src`，并在 README 的数据源表中补充说明。如果要新增 DoH 解析器，在 `DNS_RESOLVERS` 中追加即可（需返回 Google / AliDNS 风格的 JSON，并支持 CORS）。

## 已知限制

- 数据来自第三方免费公共 API，**精度与可用性不作保证**；城市级定位可能只到区 / 城市，经纬度通常是运营商或城市中心而非真实住址。
- 免费公共 API 可能限流、临时不可用、变更字段或收紧 CORS；页面会显示失败并继续运行，但长期高流量使用建议自建后端或申请各服务的 Key。
- 纯前端无法做真正的 DNS 泄露测试（原因见上）；也无法可靠判定所有代理 / VPN，风险信号只是启发式提示。
- WebRTC 结果受浏览器版本、隐私设置、扩展、防火墙与 UDP 可达性影响；没有候选地址不等于绝对安全。
- 屏幕、设备内存、Client Hints 等字段在不同浏览器中可能缺失或被隐私保护屏蔽；内嵌浏览器可能报告 `screen.width = 0`。
- 样式使用 `color-mix()`、可变字体、`box-decoration-break` 等现代 CSS 特性；旧浏览器可能只丢失少量边框色，不影响功能。建议使用近两年的 Chrome / Edge / Firefox / Safari。
- 中文标题字体子集仅覆盖当前页面出现的汉字（约 650 个）；如果后续新增文案出现缺字，会回退到系统已安装的 Noto Serif SC / 宋体，不会显示方块。新增大量中文标题时建议重新生成子集（`pyftsubset`）。

## License

[MIT](LICENSE) © 2027 EAnge1o
