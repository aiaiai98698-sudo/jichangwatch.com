# 机场观察 · JichangWatch

> **套餐改了，影响谁？** — 面向全球中文用户的机场行业观察、品牌档案评测、套餐规则变化追踪与消费决策平台。

[![Astro 5](https://img.shields.io/badge/Astro-5.16-FF5D01?logo=astro&logoColor=white)](https://astro.build/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Static Pages](https://img.shields.io/badge/Static%20Pages-192-D71912)](https://jichangwatch.com/sitemap/)
[![Pagefind Search](https://img.shields.io/badge/Pagefind-189%20Pages%20%7C%2030%2C388%20Words-0B0B0B)](https://pagefind.app/)
[![Vitest](https://img.shields.io/badge/Vitest-31%2F31%20Passed-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Deploy Cloudflare Pages](https://img.shields.io/badge/Cloudflare%20Pages-Zero--Config-F38020?logo=cloudflare&logoColor=white)](https://pages.cloudflare.com/)

- **正式域名**：[jichangwatch.com](https://jichangwatch.com)
- **站长联系与纠错**：Telegram `@XXFF555333`（仅用于机场观察联系与纠错）
- **视觉体系**：红白黑瑞士编辑媒体风格（`#D71912` / `#FAF7F2` / `#0B0B0B`），原创红色观察光圈 SVG 标识

---

## 核心定位与差异化

机场观察聚焦回答四个真实消费问题：**改了什么、涉及哪档套餐、影响哪些用户（新购 / 续费 / 有效期内）、证据与生效时间在哪里**。

- **三层稳定实体模型**：`Brand`（品牌）→ `Plan`（套餐）→ `Offer`（报价分支），严格区分公告日期、观察日期与实际生效时间。
- **商业推广与客观核验物理隔离**：推广组（`JC-001`–`JC-034`）与中立档案组（`JC-035`–`JC-079`）数据结构严格分离；支持 `PROMO_ENABLED=false` 无推广构建，关闭全部推广后价格表、排行、研究与工具结果 `100%` 一致。
- **拒绝虚构指标**：单期基线不编造历史涨跌趋势，未获授权测速一律诚实标注为「未测试」，冲突数据（如卡片与详情额度矛盾）强制打标隔离。

---

## 站点规模与已验证质量指标

| 维度 | 统计 |
| --- | --- |
| 静态输出页面 | **192 页**（`sitemap.xml` 收录 **190** 条规范 URL，排除 `/404.html` 与 `/search/`） |
| 导航专题矩阵 | **3 行 × 8 项 = 24 个核心专题**（桌面全展开，移动分组折叠） |
| 已建档品牌 / 套餐 / 报价分支 | **79 家品牌**（34 推广组 + 45 中立组）· **560 档套餐** · **716 个报价分支** · **19 项冲突隔离** |
| 代理客户端与事件档案 | **28 款主流客户端**（独立差异要点）· **5 项证据化观察事件** |
| S++ 万字级核心支柱 | [`/changes/plans/`](https://jichangwatch.com/changes/plans/) — **24 章，12,149 去重可见汉字** |
| 全文检索索引（Pagefind v1.6.0） | **189 页 / 30,388 词**（混合检索：意图直达 + 实体库 + 本地全文） |
| 原创研究报告 | 付款分支复杂度（544/716/71）· 信息披露完整度（79×12）· 真实月付 vs 年付实证 · 长期影响追踪框架 |
| 本地交互工具 | **9 个纯浏览器离线工具**（变更查询、版本对比、续费核对、价格计算、流量倍率、设备规则、客户端核对、故障自查等） |
| 内链与结构化数据 | **15,871 条内链边**（`0` 断链 / `0` 孤页）· **135 条 `FAQPage` 零差异** · **399 条 `ANSWER-REGISTRY`** |
| 防重复与质量审计 | `unparsedBold: 0` · `dupH2Count: 0` · 精确段落重复 **`0`** · 中文 5-gram Jaccard ≥ `0.80` **`0` 对** |
| 自动化验证 | `astro check && tsc` **0 errors / 0 warnings / 0 hints** · Vitest **31/31** · Playwright **6 视口（360–1920px）** |

> 离线研究数据库、授权原始附件与 `121,440` 行候选关键词研究表（`private/`）以及压缩交付包（`private-release/`）均已在 `.gitignore` 中严格排除，**不会随源码进入公开仓库或 `dist/` 构建产物**。

---

## 目录结构

```text
.
├── .node-version          # 固定 Node 22（Cloudflare Pages 零配置自动识别）
├── astro.config.mjs       # Astro 5 静态输出配置（默认 INDEXABLE=true）
├── public/
│   ├── _headers           # 安全响应头与缓存策略（无 X-Robots-Tag: noindex）
│   ├── .htaccess          # Apache 静态托管兼容配置（404/WASM/压缩/缓存）
│   ├── brand/             # 原创红色光圈 SVG Logo
│   ├── favicon.svg
│   └── images/            # 独立摄影风 WebP 主视觉与 OG 分享图
├── src/
│   ├── components/        # 页头、三行导航、品牌横幅、筛选视图、FAQ 等
│   ├── content/
│   │   ├── pillars/       # 万字核心支柱分章 Markdown
│   │   └── topics-deep/   # 核心专题深度正文 Markdown
│   ├── data/approved/     # 经核实可公开构建的 JSON 数据集
│   ├── layouts/           # BaseLayout / ArticleLayout
│   ├── lib/               # 数据校验（Zod）、SEO/Schema、差异化文案映射
│   ├── pages/             # 192 个静态路由（含 sitemap.xml、robots.txt、rss.xml）
│   └── styles/            # 红白黑瑞士编辑设计系统（CSS Variables）
├── scripts/               # 校验、审计、复算、Pagefind、IndexNow(--dry-run)、E2E
└── tests/                 # Vitest 核心逻辑与 V4.2/V4.3 回归测试
```

---

## 本地开发与验证命令

环境要求：**Node.js >= 20**（推荐 Node 22，见 `.node-version`）。

```bash
# 安装依赖
npm install

# 本地开发服务器（默认仅监听 127.0.0.1:4321）
npm run dev

# 类型与 Astro 检查 + 单元测试
npm run check && npm test

# 生产构建（默认开启公网索引 INDEXABLE=true，并生成 Pagefind 索引）
npm run build:production

# 私有预览构建（INDEXABLE=false，全部页面注入 noindex）
npm run build:preview && npm run preview

# 无推广隔离构建 + 独立 Pagefind 索引 + 隐私审计
npm run build:no-promo && ASTRO_OUT_DIR=dist-nopromo PROMO_ENABLED=false npm run privacy:audit

# 全量发布前审计与多视口浏览器 E2E
npm run release:check
npm run v42:audit
npm run test:e2e

# IndexNow 离线校验（默认 dry-run，不发外部请求）
node scripts/indexnow.mjs --dry-run
```

---

## 部署说明（公网索引默认开启）

### Cloudflare Pages（推荐，零配置）

1. 在 Cloudflare Pages 中关联本 GitHub 仓库。
2. 构建参数：
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
   - **Node version**：自动读取仓库根目录 `.node-version`（`22`）
3. 默认构建即输出生产级索引配置：
   - `robots.txt`：`Allow: /` 并声明 `Sitemap: https://jichangwatch.com/sitemap.xml`
   - 公开页面：`<meta name="robots" content="index, follow">`（`/404.html` 与 `/search/` 保持 `noindex, nofollow`）
   - `_headers`：配置 `X-Frame-Options: SAMEORIGIN`、`nosniff`、`Permissions-Policy`、`/assets/*` 长期不可变缓存、`/sitemap.xml` 与 `/rss.xml` 实时 revalidate（**绝不设置 `X-Robots-Tag: noindex`**）。
4. 如需临时搭建内部测试环境，仅需在该环境变量中设置 `INDEXABLE=false`。

### Apache 静态托管

上传 `dist/` 全部内容至站点根目录即可；仓库内置 `public/.htaccess`（构建时自动复制至 `dist/.htaccess`），已涵盖目录首页、自定义 `404.html`、`application/wasm` MIME（供 Pagefind 使用）、压缩与缓存策略。正式上线前请在目标主机核验 HTTPS、单跳 301 与实际状态码。

---

## 独立性与免责声明

- 本站 **机场观察（JichangWatch / jichangwatch.com）** 为独立平台，与其他任何同名网站均无隶属或合作关系。
- 站内部分链接为已授权商业推广链接，通过相关链接注册可能为本站带来佣金，外链统一标注 `rel="nofollow sponsored noopener"` 并在邻近位置披露；推广展示不影响客观事实、价格排序与冲突标注。
- 所有品牌、套餐、价格与活动信息均源自授权基线记录，实际金额与适用资格请以官方实时结算页为准。
