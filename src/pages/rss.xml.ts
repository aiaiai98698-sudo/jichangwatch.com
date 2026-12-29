import type { APIRoute } from 'astro';
import { EVENTS, SITE, formatDate } from '@lib/data';

export const GET: APIRoute = () => {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const items = [
    {
      title: '机场套餐变更怎么看？价格、流量、设备限制、续费政策与老用户权益完整指南',
      link: `${SITE.siteUrl}/changes/plans/`,
      pubDate: SITE.lastBuildDate,
      desc: 'S++ 旗舰核心支柱：系统拆解 23 章核验框架与真实数据库案例。',
    },
    {
      title: '机场套餐付款分支复杂度研究（544 套餐 / 716 分支）',
      link: `${SITE.siteUrl}/research/billing-branches/`,
      pubDate: SITE.baselineDate,
      desc: '71/544（13.05%）套餐拥有 2 种及以上付款周期分支，涉及 20 个品牌。',
    },
    {
      title: '消费信息披露完整度研究（79 品牌 × 12 维度）',
      link: `${SITE.siteUrl}/research/disclosure/`,
      pubDate: SITE.baselineDate,
      desc: '统计 6,720 个字段检查单元的核验、待复核、未知与冲突状态。',
    },
    {
      title: '机场排行与排行榜核验基准（拒绝虚假综合评分）',
      link: `${SITE.siteUrl}/rankings/`,
      pubDate: SITE.lastBuildDate,
      desc: '按字段记载覆盖率、冲突数与真月付最低价客观筛选，不以商业置顶冒充第一。',
    },
    {
      title: '机场动态、公告与价格变化核验中心',
      link: `${SITE.siteUrl}/changes/announcements/`,
      pubDate: SITE.lastBuildDate,
      desc: '汇集 5 项证据化观察事件与 19 项冲突待复核清单。',
    },
    {
      title: '月付机场与年付机场怎么选？首次支出与锁钱风险分析',
      link: `${SITE.siteUrl}/articles/monthly-vs-annual/`,
      pubDate: SITE.lastBuildDate,
      desc: '以光速云真实套餐为例拆解真月付与年付折算月均的差异。',
    },
    ...EVENTS.map((ev) => ({
      title: ev.title,
      link: `${SITE.siteUrl}/events/${ev.slug}/`,
      pubDate: formatDate(ev.verifiedAt || ev.observedAt),
      desc: ev.summary,
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(SITE.brandNameZh)} ${esc(SITE.brandNameEn)}</title>
    <link>${SITE.siteUrl}/</link>
    <description>${esc(SITE.description)}</description>
    <language>zh-CN</language>
    <atom:link href="${SITE.siteUrl}/rss.xml" rel="self" type="application/rss+xml" />
${items.map((it) => `    <item>
      <title>${esc(it.title)}</title>
      <link>${esc(it.link)}</link>
      <guid isPermaLink="true">${esc(it.link)}</guid>
      <pubDate>${new Date(it.pubDate + 'T00:00:00Z').toUTCString()}</pubDate>
      <description>${esc(it.desc)}</description>
    </item>`).join('\n')}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
