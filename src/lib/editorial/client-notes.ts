export interface ClientTechNote {
  focus: string;
  watchpoint: string;
}

export const CLIENT_TECH_NOTES: Record<string, ClientTechNote> = {
  'clash-verge-rev': {
    focus: '基于 Tauri 桌面外壳封装 Mihomo 内核，面向偏好图形界面与规则集管理的 Windows、macOS 与 Linux 用户，提供系统代理、TUN 开关、配置覆写与脚本扩展。',
    watchpoint: '桌面升级时重点留意 Mihomo 内核大版本差异以及 TUN 权限服务状态；若同时安装过其他 Clash 派生软件，先检查端口与系统代理残留。',
  },
  v2rayn: {
    focus: '老牌跨平台桌面图形客户端，在 Windows 环境拥有极高存量基础，近年同时扩展支持 Linux 与 macOS，可切换 Xray 与 sing-box 等多种底层核心。',
    watchpoint: '因为允许多核心并存，导入 VLESS Reality 或 Hysteria 2 订阅报错时，首要排查所选协议对应的核心文件是否同步更新。',
  },
  flclash: {
    focus: '采用 Flutter 跨端框架构建的轻量多平台代理工具，统一覆盖桌面与 Android 端，界面直观、资源占用控制较好，兼容常见 Clash YAML 订阅结构。',
    watchpoint: '在低配手机与桌面间同步同一份规则文件时，留意不同平台下的 TUN 虚拟网卡权限授予与局域网绕过策略差异。',
  },
  'clash-nyanpasu': {
    focus: '主打多内核切换、配置增强与开发友好体验的桌面客户端，在规则编排、链式代理与多配置文件管理方面提供较细粒度界面。',
    watchpoint: '自定义 Merge 或脚本覆写逻辑较为强大，排障时建议先关闭增强脚本、用原始订阅验证连通性，以快速缩小问题范围。',
  },
  hiddify: {
    focus: '以 sing-box 生态为基础的一体化跨平台开源应用，强调简洁上手体验，适合希望在五端保持相近操作逻辑的普通用户。',
    watchpoint: '该软件对订阅响应头与原生 sing-box JSON 格式较为友好；若机场仅提供旧版 Clash YAML，需确认解析兼容程度。',
  },
  karing: {
    focus: '兼顾新手易用性与规则自定义的多端跨平台客户端，界面提供分流预设与快速测速分组，适合不想手动编写复杂配置表的跨设备人群。',
    watchpoint: '在 iOS 与桌面切换使用前，先留意官方商店上架地区与测试版分发通道变动，以及旧配置导入后的 DNS 分流行为。',
  },
  'clash-mi': {
    focus: '面向移动与桌面全平台的 Mihomo 生态轻量客户端，注重跨系统统一配置逻辑与直接订阅管理，方便已在桌面熟悉 Clash 语法的用户迁移。',
    watchpoint: '由于覆盖平台较广，安装前应仔细核对不同操作系统的正式发行包来源、签名信息与最低系统版本门槛。',
  },
  'clash-party': {
    focus: '原名 Mihomo Party、现亦常称 Clash Party 的桌面客户端，围绕 Mihomo 内核提供内置规则管理、覆写模板与可视化流量监控视图。',
    watchpoint: '更名过渡期间搜索下载最易遭遇旧仓库或仿冒站，务必确认项目当前活跃官方仓库地址与安装包发布时间。',
  },
  v2rayng: {
    focus: 'Android 端历史悠久且用户基数庞大的开源客户端，围绕 Xray/V2Ray 生态提供轻量节点导入、路由规则编辑与基础按应用分流能力。',
    watchpoint: '导入 Clash YAML 整包订阅并非其原生强项，更适合标准 URI 节点链接或兼容订阅格式；国内手机系统需放行后台保活避免锁屏断开。',
  },
  'clash-meta-for-android': {
    focus: '即 CMFA，专为 Android 平台维护的 Mihomo/Meta 内核图形工具，适合需要在手机上复用桌面端复杂 YAML 分流策略与策略组的用户。',
    watchpoint: '部分国产定制系统对 VPN 后台进程与省电管控较严，如出现熄屏断流或定时刷新失败，优先排查电池优化白名单与分应用绕过。',
  },
  'nekobox-android': {
    focus: '面向 Android 的多协议开源工具箱，支持较为丰富的代理协议组合与自定义链式转发，受到进阶调试与多协议混用用户青睐。',
    watchpoint: '因功能开关密度偏高，误改 MTU、DNS 劫持或路由策略更容易导致全节点超时；更新大版本前务必先导出备份当前配置。',
  },
  'sing-box-android': {
    focus: 'SFA 是 sing-box 项目官方维护的 Android 图形客户端，紧跟 sing-box 核心协议演进，原生支持标准 JSON 配置与最新传输特性。',
    watchpoint: '它并非直接解析旧式 Clash YAML 的工具，若机场未下发 sing-box 原生订阅，导入前需先核对服务端是否支持对应格式。',
  },
  shadowrocket: {
    focus: 'iOS 生态普及度极高的轻量通用代理工具（俗称小火箭），启动快、协议支持面广，并内置基础规则分流与节点测速界面。',
    watchpoint: '属付费应用商店分发软件，需通过正规非国区 Apple ID 购买；请警惕网传免费共享账号与二次签名安装风险。',
  },
  stash: {
    focus: '深度适配 Clash 语法体系的 iOS 原生图形客户端，界面现代且对规则集、脚本重写与策略组展示优化出色，适合桌面 Clash 用户的移动端搭档。',
    watchpoint: '在 iPhone 上加载超大规模外部规则集可能拉高内存占用，出现被系统杀后台时可适当精简冗余规则列表。',
  },
  'quantumult-x': {
    focus: '俗称圈 X，iOS 端偏重自定义分流、请求重写、脚本任务与精细 UI 定制的高阶工具，在进阶用户群体中拥有成熟规则社区。',
    watchpoint: '其配置文件语法与其他 Clash/sing-box 客户端互不通用，使用前需确认目标机场是否直接提供专用格式订阅链接。',
  },
  'surge-ios': {
    focus: '面向专业网络调试与高可靠性需求的 Apple 生态付费工具，提供详尽的 HTTP/TLS 请求诊断、策略组控制与模块重写机制。',
    watchpoint: '购买与续费授权成本显著高于一般轻量工具，且配置写法自成体系，建议先确认自身是否确实需要深度抓包调试功能。',
  },
  'sing-box-ios': {
    focus: 'SFI 是 sing-box 官方在 iOS/iPadOS/tvOS 体系下推出的原生图形端，主打紧贴核心协议更新与无第三方壳子的原生运行体验。',
    watchpoint: 'Apple 平台官方包名与商店可用区随审核政策偶有调整，下载时应严格以 sing-box 官方 Apple 平台文档所指入口为准。',
  },
  streisand: {
    focus: 'iOS 平台上主打简洁免费入手、兼容常见新式代理协议的轻量工具，常被作为新用户临时导入 VLESS 或 Hysteria 2 节点的替代选项。',
    watchpoint: '界面选项相对精简，在复杂分流策略与多订阅编排方面不及高阶付费工具；导入后留意核对系统 DNS 与路由绕过默认项。',
  },
  potatso: {
    focus: '早期在 iOS 上即具备知名度的轻量代理工具，定位偏向入门基础连接与简单节点管理，适合只需要极少配置步骤的轻度场景。',
    watchpoint: '面对近年快速演进的 Reality、Hysteria 2、TUIC 等较新协议时，务必先核查当前商店版本是否明确列入协议支持清单。',
  },
  oneclick: {
    focus: '主打极简点击连接体验的 iOS 轻量免费工具，降低初次导入节点与开关 VPN 开关的上手门槛，适合基础临时查阅用途。',
    watchpoint: '高级规则分流与复杂自定义配置能力有限；若长期遇到新协议不兼容或订阅刷新异常，可结合客户端核对工具评估替换方案。',
  },
  'surge-mac': {
    focus: 'macOS 桌面端旗舰级网络工具与代理调试环境，支持增强模式网关、本地 DHCP 接管、抓包分析与复杂企业办公分流场景。',
    watchpoint: '授权采用版本买断与按期更新订阅机制，开启增强模式接管局域网流量前应先确认没有与公司内网 VPN 产生网段冲突。',
  },
  'sing-box-macos': {
    focus: 'SFM 属于 sing-box 官方 Apple 桌面端方案，可直接加载原生 JSON 配置并协同利用 Apple 系统网络扩展机制完成透明分流。',
    watchpoint: 'macOS 上存在商店版与独立打包版等不同分发形态，以及 Apple Silicon 与 Intel 架构差异，更新前先确认旧配置权限连续性。',
  },
  v2raya: {
    focus: '采用浏览器 Web 管理界面的跨平台代理客户端，在 Linux 服务器、 headless 软终端与部分桌面透明代理场景下部署极为灵活。',
    watchpoint: '由于控制台通过本地 HTTP 端口访问，部署于局域网设备时务必设置访问密码并限制外部暴露，防止被他人未授权读取配置。',
  },
  'sing-box-desktop': {
    focus: '官方面向 Windows 与 Linux 桌面用户提供的图形化客户端入口，旨在让桌面端直接享用 sing-box 核心而无需纯命令行启动。',
    watchpoint: '与命令行核心二进制程序不同，图形端发行包名称与更新节奏随平台区分，排查问题时请确认系统权限与核心日志输出。',
  },
  openclash: {
    focus: 'OpenWrt 生态应用极为广泛的图形插件，依托 Clash/Mihomo 内核实现全屋设备透明代理、Fake-IP DNS 与精细分流策略控制。',
    watchpoint: '插件界面更新与底层内核包更新相互独立，升级时需特别留意防火墙 nftables/iptables 后端兼容与路由器内存占用余量。',
  },
  passwall2: {
    focus: '基于 LuCI 的 OpenWrt 多协议透明代理插件，围绕 sing-box/Xray 节点分流逻辑设计，结构相对清晰，适合熟悉分流规则列表的家庭网关用户。',
    watchpoint: '在较小闪存或旧版 OpenWrt 固件上安装依赖包时易出现空间不足或版本冲突，切换透明代理前务必保留恢复备份。',
  },
  nikki: {
    focus: '新一代面向 OpenWrt 的轻量 Mihomo 插件（luci-app-nikki），相比早期大型整合插件更注重贴合现代 Mihomo 配置原语与简化维护路径。',
    watchpoint: '与旧版 OpenClash 或 PassWall2 切勿同时开启透明代理接管，迁移时先彻底停用旧插件并清理防火墙残留规则。',
  },
  homeproxy: {
    focus: '与现代 ImmortalWrt/OpenWrt 及 sing-box 核心紧密契合的官方路线透明代理工具，界面干净、依赖精简，适合追求低冗余网关部署的用户。',
    watchpoint: '高度依赖新版固件内核与 firewall4/nftables 环境，旧版 LEDE/iptables 分支固件无法直接套用相同安装步骤。',
  },
};
