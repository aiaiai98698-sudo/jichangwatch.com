#!/usr/bin/env python3
"""
JichangWatch (jichangwatch.com) Data Importer & Normalizer
Reads authorized source attachments from --source-dir or JW_SOURCE_DIR env var.
Never hardcodes machine-local absolute paths.
Outputs:
  - private/imports/manifest.json
  - private/databases/jichangwatch.sqlite
  - private/reports/*.json (registries & evidence)
  - src/data/approved/*.json (clean, build-safe frontend data; promo links isolated in promo.json)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sqlite3
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRIVATE_DIR = ROOT / "private"
APPROVED_DIR = ROOT / "src" / "data" / "approved"

BRAND_DB_FILE = "通用机场品牌数据库_V4.1.1_项目方核实通过版.txt"
CLIENT_KB_FILE = "通用机场代理客户端大全与SEO_GEO_AEO知识库_V4.1.txt"

EXPECTED_ATTACHMENTS = [
    ("brand_db", BRAND_DB_FILE, "品牌与套餐事实主源"),
    ("chart_spec", "机场品牌图表样式_V4.1.txt", "图表规范与统计口径"),
    ("client_kb", CLIENT_KB_FILE, "28款代理客户端实体档案"),
    ("content_matrix", "全站内容矩阵生产系统_V4.1.txt", "内容矩阵参考规范"),
    ("fusion_spec", "知识资料融合补充指令_V4.1.txt", "知识融合参考规范"),
    ("software_kb", "通用软件工具与实用教程大全及SEO_GEO_AEO知识库_V4.1.txt", "软件工具知识库"),
    ("ai_kb", "通用AI工具大全与SEO_GEO_AEO知识库_V4.1.txt", "AI工具知识库"),
    ("free_kb", "通用免费资源分享大全与SEO_GEO_AEO知识库_V4.1.txt", "免费资源知识库"),
    ("master_legacy", "博客总指令.txt", "通用总控参考（不覆盖当前项目）"),
]

MISSING_ATTACHMENTS = [
    ("keyword_engine", "独立SEO/GEO/AEO关键词词库引擎", "MISSING"),
    ("history_snapshots", "其他授权历史价格/公告/测试记录", "MISSING"),
    ("legacy_site_content", "授权旧站正文（用于跨站重复审计）", "MISSING"),
]

PERIOD_TO_MONTHS = {
    "月": 1.0,
    "季": 3.0,
    "半年": 6.0,
    "年": 12.0,
    "两年": 24.0,
    "三年": 36.0,
    "30天": 30.0 / 30.0,
    "31天": 31.0 / 30.0,
    "90天": 90.0 / 30.0,
    "92天": 92.0 / 30.0,
    "186天": 186.0 / 30.0,
    "372天": 372.0 / 30.0,
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def clean(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("\ufeff", "")).strip()


def parse_float(val: str):
    if not val:
        return None
    m = re.search(r"(\d+(?:\.\d+)?)", val.replace(",", ""))
    return float(m.group(1)) if m else None


def normalize_currency(unit: str) -> str:
    u = unit.strip()
    if u in ("元", "RMB", "CNY", "¥", "￥"):
        return "CNY"
    if u in ("美元", "USD", "$"):
        return "USD"
    if u in ("港币", "HKD"):
        return "HKD"
    return u or "UNKNOWN"


def extract_detail_sections(block: str) -> dict[str, str]:
    """Extract 〔section〕 -> text inside a brand block."""
    sections: dict[str, str] = {}
    parts = re.split(r"(?=^〔[^〕]+〕)", block, flags=re.M)
    for part in parts:
        m = re.match(r"^〔([^〕]+)〕\s*\n?", part)
        if m:
            sections[m.group(1).strip()] = part[m.end():].strip()
    return sections


def parse_brand_db(source_dir: Path) -> dict:
    db_path = source_dir / BRAND_DB_FILE
    text = db_path.read_text(encoding="utf-8", errors="replace")
    lines = text.splitlines()

    sec02 = next(i for i, l in enumerate(lines) if l.startswith("02｜"))
    sec03 = next(i for i, l in enumerate(lines) if l.startswith("03｜"))
    sec05 = next(i for i, l in enumerate(lines) if l.startswith("05｜"))
    sec06 = next(i for i, l in enumerate(lines) if l.startswith("06｜"))
    sec10 = next(i for i, l in enumerate(lines) if l.startswith("10｜"))
    sec11 = next(i for i, l in enumerate(lines) if l.startswith("11｜"))
    sec13 = next(i for i, l in enumerate(lines) if l.startswith("13｜"))

    # Section 02 index
    index_map = {}
    for order, l in enumerate(lines[sec02:sec03]):
        if re.match(r"^JC-\d{3}｜", l):
            parts = l.split("｜")
            jid = parts[0].strip()
            slug_path = parts[4].strip()
            slug = slug_path.strip("/").split("/")[-1]
            index_map[jid] = {
                "brandId": jid,
                "order": len(index_map) + 1,
                "indexName": parts[1].strip(),
                "commercialControl": parts[2].strip(),
                "rawRowCount": int(parts[3].strip()) if parts[3].strip().isdigit() else 0,
                "canonicalPath": slug_path,
                "slug": slug,
                "researchDirection": parts[5].strip() if len(parts) > 5 else "",
            }

    # Section 05A plans & 05B offers
    plans_05a = []
    offers_05b = []
    mode = None
    for l in lines[sec05:sec06]:
        s = l.strip()
        if s.startswith("05A｜"):
            mode = "A"
            continue
        if s.startswith("05B｜"):
            mode = "B"
            continue
        if s.startswith("JC-") and "｜" in s:
            cols = [c.strip() for c in s.split("｜")]
            if mode == "A":
                plans_05a.append({
                    "planId": cols[0],
                    "brandId": cols[0].split("-P")[0],
                    "rawName": cols[1],
                    "pricePeriodText": cols[2],
                    "quotaText": cols[3],
                    "verificationTag": cols[4],
                    "parsedOfferCount": int(cols[5]) if len(cols) > 5 and cols[5].isdigit() else 0,
                })
            elif mode == "B":
                oid = cols[0]
                pid = oid.split("-O")[0]
                amt = parse_float(cols[2])
                avg_str = cols[4]
                avg_val = parse_float(avg_str) if avg_str not in ("—", "-", "", "待核实") else None
                offers_05b.append({
                    "offerId": oid,
                    "planId": pid,
                    "brandId": pid.split("-P")[0],
                    "rawCurrency": cols[1],
                    "currency": normalize_currency(cols[1]),
                    "amount": amt,
                    "rawAmount": cols[2],
                    "billingPeriod": cols[3],
                    "avgMonthlyRaw": avg_str,
                    "avgMonthly": avg_val,
                    "verificationTag": cols[5] if len(cols) > 5 else "",
                })

    # Section 13 raw brand blocks
    raw_sec13 = "\n".join(lines[sec13:])
    raw_blocks = re.split(r"(?=^【JC-\d{3}】)", raw_sec13, flags=re.M)
    brands = []
    promo_map = {}
    brand_plan_details = defaultdict(dict)
    brand_faqs = {}
    evidence_list = []

    confirmed_on = "2026-12-27"
    db_sha = sha256_file(db_path)
    evidence_list.append({
        "evidenceId": "EV-SRC-BRAND-V411",
        "sourceType": "owner_authorized",
        "title": "通用机场品牌数据库 V4.1.1 项目方核实通过版",
        "fileName": BRAND_DB_FILE,
        "sha256": db_sha,
        "confirmedOn": confirmed_on,
        "scope": "79家品牌、560条套餐记录、716个报价分支、34家推广资料",
        "caveat": "记录项目方确认的资料基线，不代表实时在售状态或独立网络实测结果。",
        "permission": "approved_internal_with_clean_projection",
    })

    for b in raw_blocks:
        m = re.match(r"^【(JC-\d{3})】(.+)", b)
        if not m:
            continue
        jid = m.group(1)
        raw_name = m.group(2).strip()
        num = int(jid.split("-")[1])
        idx = index_map[jid]
        sections = extract_detail_sections(b)

        meta_text = sections.get("品牌资料", "")
        intro = clean(sections.get("品牌简介", ""))
        def field(pat):
            mm = re.search(pat, meta_text, flags=re.M)
            return mm.group(1).strip() if mm else None

        founding_year = field(r"^运营年份（资料记载）：(.+)$")
        if not founding_year:
            founding_year = field(r"^开业年份（资料记载）：(.+)$")
        promo_link = field(r"^推广注册链接(?:（候选）)?：(.+)$")
        promo_code = field(r"^优惠码或邀请码：(.+)$")
        if not promo_code:
            promo_code = field(r"^优惠码：(.+)$")
        backup_link = field(r"^备用(?:注册)?(?:链接|入口)：(.+)$")
        promo_disclosure = field(r"^推广披露：(.+)$")

        # Strict commercial boundary: JC-001..JC-034 only!
        is_promo_group = 1 <= num <= 34
        if is_promo_group and promo_link:
            promo_map[jid] = {
                "brandId": jid,
                "brandName": raw_name,
                "promoEnabled": True,
                "promoUrl": promo_link,  # Verbatim preserved!
                "promoCode": promo_code,
                "backupUrl": backup_link,
                "disclosure": promo_disclosure or "含推广链接，通过链接注册可能为本站带来佣金。",
                "isPrimaryFeatured": jid == "JC-001",
                "specialNote": (
                    "优惠码 AMM 不预填折扣；永久C套餐与轻量B版明确标注不支持优惠打折，实际以结算页为准。"
                    if jid == "JC-001"
                    else "优惠码与活动适用范围及有效期均以商家结算页为准。"
                ),
            }

        # Payment & coupon notes
        pay_text = sections.get("优惠与付款说明", "")
        if not pay_text:
            for k, v in sections.items():
                if "优惠" in k or "付款" in k or "说明" in k:
                    pay_text = v
                    break

        # Client & Node notes (split cleanly from 〔客户端与使用条件〕)
        raw_cu = sections.get("客户端与使用条件", "")
        node_text = ""
        client_text = ""
        if raw_cu:
            # Split at client/platform markers when present
            split_m = re.search(r"(?=^(?:AI、流媒体与客户端|客户端入口|客户端及支持|客户端说明|支持平台|平台支持))", raw_cu, flags=re.M)
            if split_m and split_m.start() > 0:
                node_text = raw_cu[:split_m.start()].strip()
                client_text = raw_cu[split_m.start():].strip()
            elif any(k in raw_cu for k in ("香港", "台湾", "日本", "新加坡", "常规地区", "节点")):
                node_text = raw_cu.strip()
            else:
                client_text = raw_cu.strip()
        if not client_text and "客户端" in raw_cu:
            client_text = raw_cu[raw_cu.index("客户端"):].strip()

        # Public activity & evidence (present on 45 neutral brands)
        pub_ev_text = sections.get("公开活动与证据", "")

        # SEO keywords from section
        seo_text = sections.get("SEO 与 GEO 品牌信息", "")
        kw_m = re.search(r"^关键词：(.+)$", seo_text, flags=re.M)
        brand_keywords = [k.strip() for k in re.split(r"[、，,；;]", kw_m.group(1)) if k.strip()] if kw_m else []

        # AEO Q&A
        faq_text = sections.get("常见问题（AEO）", "")
        faqs = []
        for qm in re.finditer(r"问：(.+?)\n答：(.+?)(?=\n\n问：|\Z)", faq_text, flags=re.S):
            faqs.append({"q": clean(qm.group(1)), "a": clean(qm.group(2))})
        brand_faqs[jid] = faqs

        # Detail plan paragraphs inside 〔套餐详细介绍〕
        detail_text = sections.get("套餐详细介绍", "")
        if detail_text:
            chunks = re.split(r"\n{2,}", detail_text.strip())
            for ch in chunks:
                ch_lines = [cl.strip() for cl in ch.splitlines() if cl.strip()]
                if len(ch_lines) >= 2 and "：" not in ch_lines[0]:
                    pname = ch_lines[0]
                    info = {}
                    for cl in ch_lines[1:]:
                        if "：" in cl:
                            k, v = cl.split("：", 1)
                            info[k.strip()] = v.strip()
                    brand_plan_details[jid][pname] = {
                        "rawBlock": "\n".join(ch_lines[1:]),
                        "fields": info,
                    }

        # Payment methods extraction
        pm_m = re.search(r"支付方式[：:]\s*(.+)", b)
        payment_methods = clean(pm_m.group(1)) if pm_m else None

        # Notice of historical-only JC-034
        historical_only = jid == "JC-034"

        brands.append({
            "brandId": jid,
            "order": idx["order"],
            "name": raw_name,
            "slug": idx["slug"],
            "canonicalPath": idx["canonicalPath"],
            "group": "promo" if is_promo_group else "neutral",
            "promoEnabled": is_promo_group and (jid in promo_map),
            "nonPromotional": not is_promo_group,
            "isPrimaryFeatured": jid == "JC-001",
            "verificationStatus": "approved",
            "verificationSource": "project_owner",
            "confirmedOn": confirmed_on,
            "historicalOnly": historical_only,
            "foundingYear": founding_year,
            "summary": intro or f"{raw_name}（{jid}）已按授权资料基线建立品牌观察档案。",
            "researchDirection": idx["researchDirection"],
            "rawPlanCount": idx["rawRowCount"],
            "paymentMethods": payment_methods,
            "clientSummary": clean(client_text)[:480] if client_text else None,
            "nodeSummary": clean(node_text)[:480] if node_text else None,
            "publicEvidenceNote": clean(pub_ev_text)[:480] if pub_ev_text else None,
            "paymentNotes": clean(pay_text)[:420] if pay_text else None,
            "keywords": brand_keywords[:16],
            "faqs": faqs[:6],
            "evidenceId": "EV-SRC-BRAND-V411",
            "performanceStatus": "untested",
            "liveSaleStatus": "historical_only" if historical_only else "pending_live_check",
            "contentHash": hashlib.sha256(b.encode("utf-8")).hexdigest()[:16],
        })

    # Attach detail fields & offers to plans
    offers_by_plan = defaultdict(list)
    for o in offers_05b:
        offers_by_plan[o["planId"]].append(o)

    plans = []
    conflicts = []

    for p in plans_05a:
        bid = p["brandId"]
        pid = p["planId"]
        p_offers = offers_by_plan.get(pid, [])
        detail_match = brand_plan_details[bid].get(p["rawName"])
        if not detail_match:
            # Fuzzy exact substring match
            for k, v in brand_plan_details[bid].items():
                if k in p["rawName"] or p["rawName"] in k:
                    detail_match = v
                    break

        fields = detail_match["fields"] if detail_match else {}
        combined_text = " ".join([p["pricePeriodText"], p["quotaText"], p["verificationTag"], json.dumps(fields, ensure_ascii=False)])

        # Classification
        is_conflict = "双值" in p["verificationTag"]
        is_eligibility = "资格资料" in p["verificationTag"]
        is_topup = "补差" in p["verificationTag"]
        is_custom = "定制" in p["verificationTag"] or "展示价" in p["pricePeriodText"]
        is_one_time = bool(
            re.search(r"(/次|不限时|永久|用完即止|共\s*\d+\s*(?:GB|TB)|总量)", p["pricePeriodText"] + " " + p["quotaText"])
            and not re.search(r"(/月|/年|每\s*30\s*天刷新|每月刷新)", p["quotaText"])
        )
        has_true_monthly = any(o["billingPeriod"] in ("月", "30天", "31天") for o in p_offers)
        has_annual = any(o["billingPeriod"] in ("年", "372天") for o in p_offers)

        # Device limit text
        device_text = fields.get("流量与设备") or fields.get("设备限制") or fields.get("设备") or None
        if not device_text:
            for k, v in fields.items():
                if "设备" in k:
                    device_text = v
                    break
        route_text = fields.get("线路与速度") or fields.get("线路") or None
        refresh_text = fields.get("计费与刷新") or fields.get("计费与有效期") or None
        discount_text = fields.get("优惠规则") or None
        positioning = fields.get("定位") or None
        refund_text = fields.get("退款") or fields.get("售后") or None

        # Best display figures (NEVER fabricate!)
        lowest_offer = None
        if p_offers:
            cny_offers = [o for o in p_offers if o["currency"] == "CNY" and o["amount"] is not None]
            if cny_offers:
                lowest_offer = min(cny_offers, key=lambda x: x["amount"])
            else:
                lowest_offer = p_offers[0]

        monthly_offer = next((o for o in p_offers if o["billingPeriod"] == "月" and o["currency"] == "CNY" and o["amount"] is not None), None)
        annual_offer = next((o for o in p_offers if o["billingPeriod"] == "年" and o["currency"] == "CNY" and o["amount"] is not None), None)
        valid_avg_offers = [o for o in p_offers if o["currency"] == "CNY" and o["avgMonthly"] is not None]
        lowest_avg_monthly = min((o["avgMonthly"] for o in valid_avg_offers), default=None)

        distinct_periods = sorted({o["billingPeriod"] for o in p_offers})
        plan_status = "CONFLICT" if is_conflict else ("UNKNOWN" if (is_eligibility or is_topup) else "FIRST_OBSERVATION")

        plan_rec = {
            "planId": pid,
            "brandId": bid,
            "rawName": p["rawName"],
            "pricePeriodText": p["pricePeriodText"],
            "quotaText": p["quotaText"],
            "verificationTag": p["verificationTag"],
            "parsedOfferCount": p["parsedOfferCount"],
            "distinctPeriodCount": len(distinct_periods),
            "distinctPeriods": distinct_periods,
            "isOneTime": is_one_time,
            "isConflict": is_conflict,
            "isEligibility": is_eligibility,
            "isTopup": is_topup,
            "isCustom": is_custom,
            "hasTrueMonthly": has_true_monthly,
            "hasAnnual": has_annual,
            "trueMonthlyPrice": monthly_offer["amount"] if monthly_offer else None,
            "annualPrice": annual_offer["amount"] if annual_offer else None,
            "lowestInitialAmount": lowest_offer["amount"] if lowest_offer else None,
            "lowestInitialCurrency": lowest_offer["currency"] if lowest_offer else None,
            "lowestInitialPeriod": lowest_offer["billingPeriod"] if lowest_offer else None,
            "lowestAvgMonthly": lowest_avg_monthly,
            "deviceText": device_text,
            "routeText": route_text,
            "refreshText": refresh_text,
            "discountText": discount_text,
            "refundText": refund_text,
            "positioning": positioning,
            "observationStatus": plan_status,
            "confirmedOn": confirmed_on,
            "evidenceId": "EV-SRC-BRAND-V411",
        }
        plans.append(plan_rec)

        if is_conflict:
            conflicts.append({
                "conflictId": f"CF-{pid}",
                "brandId": bid,
                "planId": pid,
                "planName": p["rawName"],
                "field": "quota_or_price",
                "rawPrice": p["pricePeriodText"],
                "rawQuota": p["quotaText"],
                "severity": "P0" if pid == "JC-030-P11" else "P1",
                "status": "CONFLICT",
                "summary": f"资料卡片与详情页数值不一致：{p['pricePeriodText']} / {p['quotaText']}",
                "resolution": "保留原始冲突证据，核实前暂停确定排序与单值结论。",
                "observedOn": confirmed_on,
                "evidenceId": "EV-SRC-BRAND-V411",
            })

    # Additional documented conflicts from Section 10
    extra_conflicts = [
        {
            "conflictId": "CF-JC-014-YEAR",
            "brandId": "JC-014",
            "planId": None,
            "planName": "品牌运营年份",
            "field": "foundingYear",
            "rawPrice": "—",
            "rawQuota": "2023年与2022年并存",
            "severity": "P0",
            "status": "CONFLICT",
            "summary": "资料中二猫云开业年份同时出现 2023 年与 2022 年两种记载。",
            "resolution": "核实前不将任一年份作为确定运营时长依据。",
            "observedOn": confirmed_on,
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "conflictId": "CF-JC-013-REFRESH",
            "brandId": "JC-013",
            "planId": None,
            "planName": "年付30GB刷新口径",
            "field": "trafficReset",
            "rawPrice": "年付档",
            "rawQuota": "30GB未明确是否按月刷新",
            "severity": "P0",
            "status": "PENDING",
            "summary": "年付 30GB 未说明刷新周期，严禁擅自乘以 12 估算为 360GB/年。",
            "resolution": "待向商家或结算页核实究竟为单月重置还是全年总量。",
            "observedOn": confirmed_on,
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "conflictId": "CF-JC-034-HISTORY",
            "brandId": "JC-034",
            "planId": None,
            "planName": "全品牌18条报价行",
            "field": "liveSaleStatus",
            "rawPrice": "18行历史报价",
            "rawQuota": "仅属历史记录",
            "severity": "P0",
            "status": "PENDING",
            "summary": "边缘节点（JC-034）18 条报价记录仅属历史资料，当前在售状态待核验。",
            "resolution": "展示时明确标注历史报价，不参与当前可购价格榜。",
            "observedOn": confirmed_on,
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "conflictId": "CF-JC-054-DEVICE",
            "brandId": "JC-054",
            "planId": None,
            "planName": "设备限制字段",
            "field": "deviceLimit",
            "rawPrice": "—",
            "rawQuota": "设备字段存在分歧",
            "severity": "P1",
            "status": "CONFLICT",
            "summary": "资料中设备限制字段存在分歧，不得直接标注为无限设备。",
            "resolution": "需核实设备绑定数与同时在线 IP 数。",
            "observedOn": confirmed_on,
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "conflictId": "CF-JC-055-ZERO",
            "brandId": "JC-055",
            "planId": None,
            "planName": "零元展示条目",
            "field": "price",
            "rawPrice": "0元展示",
            "rawQuota": "不可直接推为免费权益",
            "severity": "P1",
            "status": "PENDING",
            "summary": "零元展示行可能属于占位、资格或特殊活动，不可直接归类为通用免费套餐。",
            "resolution": "核实实际结算条件与适用资格。",
            "observedOn": confirmed_on,
            "evidenceId": "EV-SRC-BRAND-V411",
        },
    ]
    conflicts.extend(extra_conflicts)

    # Recalculate Research 1: Billing branch complexity
    period_set_by_plan = defaultdict(set)
    offers_count_by_plan = Counter()
    for o in offers_05b:
        period_set_by_plan[o["planId"]].add(o["billingPeriod"])
        offers_count_by_plan[o["planId"]] += 1

    dist_counter = Counter(len(s) for s in period_set_by_plan.values())
    multi_period_plans = sorted([pid for pid, s in period_set_by_plan.items() if len(s) >= 2])
    multi_period_brands = sorted({pid.split("-P")[0] for pid in multi_period_plans})
    period_totals = Counter(o["billingPeriod"] for o in offers_05b)

    brand_name_map = {b["brandId"]: b["name"] for b in brands}
    brand_multi_breakdown = Counter(pid.split("-P")[0] for pid in multi_period_plans)
    top_multi_brands = [
        {
            "brandId": bid,
            "brandName": brand_name_map.get(bid, bid),
            "multiPeriodPlanCount": cnt,
            "maxDistinctPeriods": max(len(period_set_by_plan[pid]) for pid in multi_period_plans if pid.startswith(bid + "-")),
        }
        for bid, cnt in sorted(brand_multi_breakdown.items(), key=lambda x: (-x[1], x[0]))
    ]

    billing_research = {
        "researchId": "RES-BILLING-BRANCHES-V1",
        "title": "机场套餐付款分支复杂度研究",
        "asOfDate": confirmed_on,
        "evidenceId": "EV-SRC-BRAND-V411",
        "sampleSummary": {
            "totalBrands": len(brands),
            "promoBrands": sum(1 for b in brands if b["group"] == "promo"),
            "neutralBrands": sum(1 for b in brands if b["group"] == "neutral"),
            "totalPlans": len(plans),
            "plansWithBranches": len(period_set_by_plan),
            "plansWithoutBranches": len(plans) - len(period_set_by_plan),
            "totalOfferBranches": len(offers_05b),
            "multiPeriodPlanCount": len(multi_period_plans),
            "multiPeriodShare": round(len(multi_period_plans) / len(period_set_by_plan), 6),
            "multiPeriodSharePct": round(len(multi_period_plans) / len(period_set_by_plan) * 100, 2),
            "multiPeriodBrandCount": len(multi_period_brands),
            "planningBaselineDelta": {
                "planningRawRows": 574,
                "actualV411PlanRows": len(plans),
                "difference": len(plans) - 574,
                "explanation": "V4.1.1 主源 05A 表与第13区原始价格表均为 560 个唯一套餐 ID；策划阶段提及的 574 条较本版多 14 条，与 14 条双值冲突行数量一致。本报告按实际文件复算，不改写原始资料。",
            },
        },
        "distribution": [
            {"distinctPeriods": k, "planCount": dist_counter[k], "sharePct": round(dist_counter[k] / len(period_set_by_plan) * 100, 2)}
            for k in sorted(dist_counter.keys())
        ],
        "periodTotals": [
            {"period": k, "offerCount": v}
            for k, v in period_totals.most_common()
        ],
        "multiPeriodBrands": top_multi_brands,
        "zeroBranchBreakdown": {
            "dualValueConflicts": sum(1 for p in plans if p["parsedOfferCount"] == 0 and p["isConflict"]),
            "eligibilityFree": sum(1 for p in plans if p["parsedOfferCount"] == 0 and p["isEligibility"]),
            "priceDiffTopup": sum(1 for p in plans if p["parsedOfferCount"] == 0 and p["isTopup"]),
        },
        "limitations": [
            "付款分支数量仅反映资料中同一套餐 ID 下可解析的不同付款周期标签数量，不代表品牌优劣、涨价趋势或市场占有率。",
            "16 条未拆出报价分支的记录（14 条双值冲突、1 条资格免费、1 条补差链接）单列核查，不强行补入周期分布。",
            "本版仅包含单期核实基线，不包含多期连续快照，不能据此推断历史分支增减。",
        ],
    }

    # Recalculate Research 2: Disclosure completeness (12 dimensions)
    # Categories: verified / stated_pending / unknown / conflict / not_applicable
    dimensions = [
        ("initial_price", "首付金额"),
        ("eligibility", "付款资格"),
        ("renewal", "续费价格"),
        ("discount", "优惠条件"),
        ("quota", "流量额度"),
        ("multiplier", "流量倍率"),
        ("reset", "重置周期"),
        ("device_limit", "设备限制"),
        ("online_ip", "在线IP限制"),
        ("refund", "退款规则"),
        ("client", "客户端支持"),
        ("review_date", "复核日期"),
    ]
    dim_counts = {k: Counter() for k, _ in dimensions}
    brand_disc = []
    for b in brands:
        bplans = [p for p in plans if p["brandId"] == b["brandId"]]
        b_verified = 0
        b_pending = 0
        b_unknown = 0
        b_conflict = 0
        b_na = 0
        for p in bplans:
            statuses = {}
            # initial_price
            if p["isConflict"] and ("卡片" in p["pricePeriodText"] and "详情" in p["pricePeriodText"]):
                statuses["initial_price"] = "conflict"
            elif p["lowestInitialAmount"] is not None:
                statuses["initial_price"] = "verified"
            else:
                statuses["initial_price"] = "unknown"
            # eligibility
            statuses["eligibility"] = "stated_pending" if (p["isEligibility"] or p["isCustom"]) else ("unknown")
            # renewal
            statuses["renewal"] = "not_applicable" if p["isOneTime"] else "unknown"
            # discount
            statuses["discount"] = "stated_pending" if p["discountText"] else ("stated_pending" if b["promoEnabled"] else "not_applicable")
            # quota
            if p["isConflict"] and re.search(r"GB|TB", p["quotaText"]):
                statuses["quota"] = "conflict"
            elif p["quotaText"] and p["quotaText"] != "—":
                statuses["quota"] = "verified"
            else:
                statuses["quota"] = "unknown"
            # multiplier
            full_t = " ".join([p["deviceText"] or "", p["routeText"] or "", p["quotaText"] or ""])
            statuses["multiplier"] = "stated_pending" if ("倍率" in full_t or "1 倍" in full_t or "1倍" in full_t) else "unknown"
            # reset
            if p["isOneTime"]:
                statuses["reset"] = "not_applicable"
            elif p["refreshText"] or ("每30天" in p["quotaText"] or "每月" in p["quotaText"] or "刷新" in p["quotaText"]):
                statuses["reset"] = "stated_pending"
            else:
                statuses["reset"] = "unknown"
            # device_limit
            statuses["device_limit"] = "conflict" if b["brandId"] == "JC-054" else ("stated_pending" if p["deviceText"] else "unknown")
            # online_ip
            statuses["online_ip"] = "stated_pending" if (p["deviceText"] and "IP" in p["deviceText"].upper()) else "unknown"
            # refund
            statuses["refund"] = "stated_pending" if p["refundText"] else "unknown"
            # client
            statuses["client"] = "stated_pending" if b["clientSummary"] else "unknown"
            # review_date
            statuses["review_date"] = "verified" if p["confirmedOn"] else "unknown"

            for dk, st in statuses.items():
                dim_counts[dk][st] += 1
                if st == "verified": b_verified += 1
                elif st == "stated_pending": b_pending += 1
                elif st == "unknown": b_unknown += 1
                elif st == "conflict": b_conflict += 1
                else: b_na += 1

        total_cells = max(1, len(bplans) * len(dimensions))
        brand_disc.append({
            "brandId": b["brandId"],
            "brandName": b["name"],
            "slug": b["slug"],
            "planCount": len(bplans),
            "verified": b_verified,
            "statedPending": b_pending,
            "unknown": b_unknown,
            "conflict": b_conflict,
            "notApplicable": b_na,
            "coveragePct": round((b_verified + b_pending) / total_cells * 100, 1),
        })

    disclosure_research = {
        "researchId": "RES-DISCLOSURE-V1",
        "title": "消费信息披露完整度研究",
        "asOfDate": confirmed_on,
        "evidenceId": "EV-SRC-BRAND-V411",
        "totalBrands": len(brands),
        "totalPlans": len(plans),
        "dimensionCount": len(dimensions),
        "dimensions": [
            {
                "key": k,
                "label": lbl,
                "verified": dim_counts[k]["verified"],
                "statedPending": dim_counts[k]["stated_pending"],
                "unknown": dim_counts[k]["unknown"],
                "conflict": dim_counts[k]["conflict"],
                "notApplicable": dim_counts[k]["not_applicable"],
            }
            for k, lbl in dimensions
        ],
        "brands": brand_disc,
        "disclaimer": "信息披露完整度仅统计授权资料中各字段的记载状态，绝不代表安全性、稳定性、速度表现或可靠性评分。",
    }

    # Honest baseline events (ONLY real evidence-backed items: baseline & real conflicts!)
    events = [
        {
            "eventId": "EVT-JC001-BASELINE",
            "slug": "guangsuyun-v411-baseline",
            "brandId": "JC-001",
            "brandName": "光速云",
            "planId": "JC-001-P01",
            "planName": "致敬斯诺克147永久C套餐 / 轻量B版 / 极速A版等7档",
            "title": "光速云 V4.1.1 品牌与7档套餐首次观察基线",
            "changeType": "首次观察",
            "status": "VERIFIED",
            "announcedAt": None,
            "observedAt": confirmed_on,
            "effectiveAt": None,
            "verifiedAt": confirmed_on,
            "reviewDueAt": "2027-01-27",
            "affectedAudience": ["NEW_PURCHASE", "UNKNOWN"],
            "summary": "记录光速云 7 档套餐的授权基线快照，含永久C套餐（147元/次·共247GB）、轻量B版（99元/年·69GB/月）与极速A版（25元/月·168GB/月）。暂无前序快照，不能据此判定涨价或降价。",
            "whatHappened": "完成光速云授权资料 V4.1.1 首次结构化建档，未发现与前序快照冲突。",
            "affectedPlans": ["JC-001-P01", "JC-001-P02", "JC-001-P03", "JC-001-P04", "JC-001-P05", "JC-001-P06", "JC-001-P07"],
            "fields": [
                {"field": "永久C套餐价格/额度", "oldValue": "无前序快照", "newValue": "147 元/次 · 共 247 GB（不参与折扣）", "comparison": "FIRST_OBSERVATION"},
                {"field": "轻量B版价格/额度", "oldValue": "无前序快照", "newValue": "99 元/年 · 69 GB/月（折算 8.25 元/月，无月付分支，不参与折扣）", "comparison": "FIRST_OBSERVATION"},
                {"field": "极速A版价格/额度", "oldValue": "无前序快照", "newValue": "25 元/月 · 168 GB/月（真实月付）", "comparison": "FIRST_OBSERVATION"},
            ],
            "uncertainties": ["当前实时在售状态待人工复核", "老用户续费价格锁定政策未见独立公告", "实测延迟/吞吐/晚高峰数据尚未采集"],
            "nextAction": "如需购买或续费，请以商家实时结算页展示金额、折扣适用性及刷新周期为准。",
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "eventId": "EVT-JC030-P11-CONFLICT",
            "slug": "huanqiuti-p11-quota-conflict",
            "brandId": "JC-030",
            "brandName": "环球梯",
            "planId": "JC-030-P11",
            "planName": "环球专线独享包",
            "title": "环球梯 JC-030-P11 流量额度冲突（650GB vs 1000GB）",
            "changeType": "流量额度冲突",
            "status": "CONFLICT",
            "announcedAt": None,
            "observedAt": confirmed_on,
            "effectiveAt": None,
            "verifiedAt": confirmed_on,
            "reviewDueAt": "2027-01-10",
            "affectedAudience": ["NEW_PURCHASE", "UNKNOWN"],
            "summary": "同一套餐（458元/次，不限时用完即止）在卡片摘要标注 650GB 总量，而在详情说明中标注 1000GB 总量，差额达 350GB。",
            "whatHappened": "数据核验发现同一套餐 ID 在两处授权文案中存在 650GB 与 1000GB 两种冲突值，已按 CONFLICT 状态隔离。",
            "affectedPlans": ["JC-030-P11"],
            "fields": [
                {"field": "一次性总量额度", "oldValue": "650 GB（卡片标注）", "newValue": "1000 GB（详情标注）", "comparison": "CONFLICT"},
                {"field": "列示价格", "oldValue": "458 元/次", "newValue": "458 元/次", "comparison": "UNCHANGED"},
            ],
            "uncertainties": ["尚不清楚哪一数值对应当前真实结算到账额度", "是否因历史改版遗留文案未同步更新待确认"],
            "nextAction": "在冲突消除前，本站暂停该套餐的单位 GB 成本排序；下单前请截图保留商家结算说明并向客服确认。",
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "eventId": "EVT-JC007-DUAL-VALUES",
            "slug": "jilianyun-card-detail-conflict",
            "brandId": "JC-007",
            "brandName": "极连云",
            "planId": "JC-007-P02",
            "planName": "极连云 5 档卡片与详情冲突套餐",
            "title": "极连云 5 档套餐卡片与详情标价/额度存在双值差异",
            "changeType": "资料口径冲突",
            "status": "CONFLICT",
            "announcedAt": None,
            "observedAt": confirmed_on,
            "effectiveAt": None,
            "verifiedAt": confirmed_on,
            "reviewDueAt": "2027-01-10",
            "affectedAudience": ["NEW_PURCHASE", "RENEWAL", "UNKNOWN"],
            "summary": "极连云 P02/P03/P04/P05/P07 五个套餐在卡片与详情之间存在售价或月额度不一致，已暂停确定排序。",
            "whatHappened": "导入复核时发现极连云 5 档套餐出现双值记录，如基础套餐卡片 120GB/月 vs 详情 100GB/月。",
            "affectedPlans": ["JC-007-P02", "JC-007-P03", "JC-007-P04", "JC-007-P05", "JC-007-P07"],
            "fields": [
                {"field": "JC-007-P02 售价", "oldValue": "168 元/次（卡片）", "newValue": "680 元（详情）", "comparison": "CONFLICT"},
                {"field": "JC-007-P03 流量", "oldValue": "120 GB/月（卡片）", "newValue": "100 GB/月（详情）", "comparison": "CONFLICT"},
                {"field": "JC-007-P04 流量", "oldValue": "300 GB/月（卡片）", "newValue": "200 GB/月（详情）", "comparison": "CONFLICT"},
                {"field": "JC-007-P05 流量", "oldValue": "600 GB/月（卡片）", "newValue": "500 GB/月（详情）", "comparison": "CONFLICT"},
                {"field": "JC-007-P07 售价", "oldValue": "399 元/次（卡片）", "newValue": "680 元（详情）", "comparison": "CONFLICT"},
            ],
            "uncertainties": ["尚无官方变更公告说明是新版覆盖旧版还是页面文案错配", "重置费用规则需向商家复核"],
            "nextAction": "购买前逐项核对结算页实付金额与到账流量；已购用户请对照后台流量重置记录。",
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "eventId": "EVT-JC034-HISTORICAL",
            "slug": "edgenova-historical-quotes",
            "brandId": "JC-034",
            "brandName": "边缘节点",
            "planId": None,
            "planName": "全部 18 条历史报价记录",
            "title": "边缘节点（JC-034）18 条报价标记为历史资料",
            "changeType": "在售状态待核验",
            "status": "PENDING",
            "announcedAt": None,
            "observedAt": confirmed_on,
            "effectiveAt": None,
            "verifiedAt": confirmed_on,
            "reviewDueAt": "2027-01-27",
            "affectedAudience": ["NEW_PURCHASE", "ACTIVE_SUBSCRIBER"],
            "summary": "边缘节点档案下的 18 行套餐报价仅属历史留档资料，不得作为当前可购清单或实时价格排序依据。",
            "whatHappened": "依据数据库 V4.1.1 第 10 区规则，JC-034 全部 18 行报价标注为仅属历史。",
            "affectedPlans": [p["planId"] for p in plans if p["brandId"] == "JC-034"],
            "fields": [
                {"field": "在售状态", "oldValue": "历史留档", "newValue": "待核验（不得推断停售或跑路）", "comparison": "UNKNOWN"},
            ],
            "uncertainties": ["最新官网可售套餐列表尚无授权同步", "现有订阅用户的续费入口与价格待核验"],
            "nextAction": "暂不将历史价格作为当前购买决策依据，后续如获新快照将做字段级对照。",
            "evidenceId": "EV-SRC-BRAND-V411",
        },
        {
            "eventId": "EVT-JC014-FOUNDING-CONFLICT",
            "slug": "ermaoyun-founding-year-conflict",
            "brandId": "JC-014",
            "brandName": "二猫云",
            "planId": None,
            "planName": "品牌基础信息",
            "title": "二猫云运营年份出现 2022 与 2023 双重记载",
            "changeType": "品牌事实冲突",
            "status": "CONFLICT",
            "announcedAt": None,
            "observedAt": confirmed_on,
            "effectiveAt": None,
            "verifiedAt": confirmed_on,
            "reviewDueAt": "2027-01-27",
            "affectedAudience": ["NEW_PURCHASE"],
            "summary": "授权资料中二猫云的开业年份同时出现 2023 年与 2022 年，本站保留双方记载而不擅自取舍。",
            "whatHappened": "交叉核对品牌档案时发现运营起始年份存在 1 年差异。",
            "affectedPlans": [],
            "fields": [
                {"field": "运营年份", "oldValue": "2022 年", "newValue": "2023 年", "comparison": "CONFLICT"},
            ],
            "uncertainties": ["是否因品牌更名、重组或不同来源口径导致差异待核实"],
            "nextAction": "评价老牌程度时应结合真实长期运行记录与多方验证，而非单一自述年份。",
            "evidenceId": "EV-SRC-BRAND-V411",
        },
    ]

    return {
        "brands": brands,
        "promo": list(promo_map.values()),
        "plans": plans,
        "offers": offers_05b,
        "conflicts": conflicts,
        "events": events,
        "evidence": evidence_list,
        "billing_research": billing_research,
        "disclosure_research": disclosure_research,
    }


def parse_clients_kb(source_dir: Path) -> list[dict]:
    path = source_dir / CLIENT_KB_FILE
    text = path.read_text(encoding="utf-8", errors="replace")
    m_start = re.search(r"^04｜独立客户端SEO/GEO/AEO档案", text, flags=re.M)
    m_end = re.search(r"^05｜跨平台原创研究与知识矩阵", text, flags=re.M)
    if not m_start or not m_end:
        raise RuntimeError("Could not locate section 04 in client KB")
    sec = text[m_start.start():m_end.start()]
    blocks = re.split(r"(?=^04\.\d{2}｜)", sec, flags=re.M)
    clients = []
    for b in blocks:
        hm = re.match(r"^04\.(\d{2})｜(.+)", b)
        if not hm:
            continue
        def f(label):
            mm = re.search(rf"^{re.escape(label)}：(.+)$", b, flags=re.M)
            return clean(mm.group(1)) if mm else ""

        cid = f("客户端ID")
        name = f("名称/别名") or hm.group(2).strip()
        platforms_raw = f("平台范围")
        official_url = f("官方项目/产品入口")
        checked_note = f("资料检查")
        features = f("功能事实与更新")
        research_topic = f("独立研究方向")
        answer_first = f("Answer-First介绍")
        seo_title = f("SEO Title")
        h1 = f("H1")
        meta_desc = f("Meta Description")
        kws_raw = f("搜索关键词（12组候选）")
        keywords = [k.strip() for k in kws_raw.split("；") if k.strip()] if kws_raw else []
        intent = f("搜索意图")
        geo_rel = f("GEO实体关系")

        faqs = []
        for idx_zh in ["一", "二", "三", "四"]:
            qm = re.search(rf"^AEO问答{idx_zh}：(.+?)\n答：(.+?)(?=\n(?:AEO问答|原创教程|图片Alt|内部链接)|\Z)", b, flags=re.M | re.S)
            if qm:
                faqs.append({"q": clean(qm.group(1)), "a": clean(qm.group(2))})

        # Normalized platform tags
        plat_tags = []
        for tag in ["Windows", "macOS", "Android", "iOS", "Linux", "OpenWrt"]:
            if tag.lower() in platforms_raw.lower():
                plat_tags.append(tag)

        # Extract date
        dm = re.search(r"(\d{4}-\d{2}-\d{2})", checked_note)
        checked_on = dm.group(1) if dm else "2026-12-09"

        clients.append({
            "clientId": cid,
            "order": int(hm.group(1)),
            "name": name,
            "slug": cid,
            "canonicalPath": f"/clients/{cid}/",
            "platformsRaw": platforms_raw,
            "platforms": plat_tags,
            "officialUrl": official_url if official_url.startswith("http") else None,
            "checkedOn": checked_on,
            "checkedNote": checked_note,
            "features": features,
            "researchTopic": research_topic,
            "answerFirst": answer_first,
            "seoTitle": seo_title or f"{name} 客户端档案与兼容核对",
            "h1": h1 or f"{name} 客户端详解",
            "metaDescription": meta_desc,
            "keywords": keywords,
            "intent": intent,
            "geoRelations": geo_rel,
            "faqs": faqs,
            "evidenceId": "EV-SRC-CLIENTS-V41",
        })
    return clients


def init_sqlite(db_path: Path, data: dict, clients: list[dict], manifest: dict):
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()
    conn = sqlite3.connect(str(db_path))
    cur = conn.cursor()

    cur.executescript("""
    CREATE TABLE brands (
      brand_id TEXT PRIMARY KEY,
      sort_order INTEGER,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      canonical_path TEXT NOT NULL,
      brand_group TEXT NOT NULL,
      promo_enabled INTEGER NOT NULL,
      non_promotional INTEGER NOT NULL,
      founding_year TEXT,
      historical_only INTEGER NOT NULL,
      confirmed_on TEXT,
      evidence_id TEXT,
      content_hash TEXT
    );
    CREATE TABLE plans (
      plan_id TEXT PRIMARY KEY,
      brand_id TEXT NOT NULL,
      raw_name TEXT NOT NULL,
      price_period_text TEXT,
      quota_text TEXT,
      verification_tag TEXT,
      parsed_offer_count INTEGER,
      distinct_period_count INTEGER,
      is_one_time INTEGER,
      is_conflict INTEGER,
      has_true_monthly INTEGER,
      lowest_initial_amount REAL,
      lowest_avg_monthly REAL,
      observation_status TEXT,
      confirmed_on TEXT,
      FOREIGN KEY (brand_id) REFERENCES brands(brand_id)
    );
    CREATE TABLE offers (
      offer_id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL,
      brand_id TEXT NOT NULL,
      currency TEXT,
      raw_currency TEXT,
      amount REAL,
      billing_period TEXT,
      avg_monthly REAL,
      verification_tag TEXT,
      FOREIGN KEY (plan_id) REFERENCES plans(plan_id)
    );
    CREATE TABLE conflicts (
      conflict_id TEXT PRIMARY KEY,
      brand_id TEXT,
      plan_id TEXT,
      field TEXT,
      severity TEXT,
      status TEXT,
      summary TEXT,
      observed_on TEXT,
      evidence_id TEXT
    );
    CREATE TABLE change_events (
      event_id TEXT PRIMARY KEY,
      slug TEXT UNIQUE,
      brand_id TEXT,
      plan_id TEXT,
      title TEXT,
      change_type TEXT,
      status TEXT,
      announced_at TEXT,
      observed_at TEXT,
      effective_at TEXT,
      verified_at TEXT,
      review_due_at TEXT,
      evidence_id TEXT
    );
    CREATE TABLE clients (
      client_id TEXT PRIMARY KEY,
      sort_order INTEGER,
      name TEXT NOT NULL,
      canonical_path TEXT NOT NULL,
      platforms_raw TEXT,
      official_url TEXT,
      checked_on TEXT,
      research_topic TEXT,
      evidence_id TEXT
    );
    CREATE TABLE evidence (
      evidence_id TEXT PRIMARY KEY,
      source_type TEXT,
      title TEXT,
      file_name TEXT,
      sha256 TEXT,
      confirmed_on TEXT,
      permission TEXT
    );
    CREATE TABLE facts (
      fact_id TEXT PRIMARY KEY,
      entity_id TEXT,
      field_name TEXT,
      raw_value TEXT,
      normalized_value TEXT,
      unit TEXT,
      source_type TEXT,
      evidence_id TEXT,
      observed_at TEXT,
      verification_status TEXT
    );
    CREATE TABLE keywords (
      keyword_id TEXT PRIMARY KEY,
      raw_keyword TEXT,
      normalized_keyword TEXT,
      cluster_id TEXT,
      primary_url TEXT,
      intent TEXT,
      market TEXT,
      language TEXT,
      search_volume REAL
    );
    CREATE TABLE serp_snapshots (
      snapshot_id TEXT PRIMARY KEY,
      query TEXT,
      engine TEXT,
      requested_market TEXT,
      observed_market TEXT,
      language TEXT,
      device TEXT,
      observed_at TEXT,
      completeness TEXT,
      failure_reason TEXT
    );
    CREATE TABLE imports_log (
      import_id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT,
      sha256 TEXT,
      size_bytes INTEGER,
      imported_at TEXT,
      status TEXT
    );
    """)

    for b in data["brands"]:
        cur.execute(
            "INSERT INTO brands VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                b["brandId"], b["order"], b["name"], b["slug"], b["canonicalPath"],
                b["group"], 1 if b["promoEnabled"] else 0, 1 if b["nonPromotional"] else 0,
                b["foundingYear"], 1 if b["historicalOnly"] else 0, b["confirmedOn"],
                b["evidenceId"], b["contentHash"],
            ),
        )
    for p in data["plans"]:
        cur.execute(
            "INSERT INTO plans VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                p["planId"], p["brandId"], p["rawName"], p["pricePeriodText"], p["quotaText"],
                p["verificationTag"], p["parsedOfferCount"], p["distinctPeriodCount"],
                1 if p["isOneTime"] else 0, 1 if p["isConflict"] else 0,
                1 if p["hasTrueMonthly"] else 0, p["lowestInitialAmount"], p["lowestAvgMonthly"],
                p["observationStatus"], p["confirmedOn"],
            ),
        )
    for o in data["offers"]:
        cur.execute(
            "INSERT INTO offers VALUES (?,?,?,?,?,?,?,?,?)",
            (
                o["offerId"], o["planId"], o["brandId"], o["currency"], o["rawCurrency"],
                o["amount"], o["billingPeriod"], o["avgMonthly"], o["verificationTag"],
            ),
        )
    for c in data["conflicts"]:
        cur.execute(
            "INSERT INTO conflicts VALUES (?,?,?,?,?,?,?,?,?)",
            (
                c["conflictId"], c["brandId"], c["planId"], c["field"], c["severity"],
                c["status"], c["summary"], c["observedOn"], c["evidenceId"],
            ),
        )
    for ev in data["events"]:
        cur.execute(
            "INSERT INTO change_events VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                ev["eventId"], ev["slug"], ev["brandId"], ev["planId"], ev["title"],
                ev["changeType"], ev["status"], ev["announcedAt"], ev["observedAt"],
                ev["effectiveAt"], ev["verifiedAt"], ev["reviewDueAt"], ev["evidenceId"],
            ),
        )
    for cl in clients:
        cur.execute(
            "INSERT INTO clients VALUES (?,?,?,?,?,?,?,?,?)",
            (
                cl["clientId"], cl["order"], cl["name"], cl["canonicalPath"],
                cl["platformsRaw"], cl["officialUrl"], cl["checkedOn"],
                cl["researchTopic"], cl["evidenceId"],
            ),
        )
    for e in data["evidence"]:
        cur.execute(
            "INSERT INTO evidence VALUES (?,?,?,?,?,?,?)",
            (e["evidenceId"], e["sourceType"], e["title"], e["fileName"], e["sha256"], e["confirmedOn"], e["permission"]),
        )
    # Seed initial facts (first observations)
    for p in data["plans"]:
        cur.execute(
            "INSERT INTO facts VALUES (?,?,?,?,?,?,?,?,?,?)",
            (
                f"FACT-{p['planId']}-PRICE", p["planId"], "price_period",
                p["pricePeriodText"], str(p["lowestInitialAmount"]) if p["lowestInitialAmount"] is not None else None,
                p["lowestInitialCurrency"] or "UNKNOWN", "owner_authorized", p["evidenceId"],
                p["confirmedOn"], "conflict" if p["isConflict"] else "approved",
            ),
        )
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for f in manifest["files"]:
        if f["status"] == "PRESENT":
            cur.execute(
                "INSERT INTO imports_log (file_name, sha256, size_bytes, imported_at, status) VALUES (?,?,?,?,?)",
                (f["fileName"], f["sha256"], f["sizeBytes"], now, f["status"]),
            )
    conn.commit()
    conn.close()


def write_json(path: Path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-dir", default=os.environ.get("JW_SOURCE_DIR", ""))
    args = parser.parse_args()
    if not args.source_dir:
        print("Error: pass --source-dir <authorized-dir> or set JW_SOURCE_DIR env var.", file=sys.stderr)
        sys.exit(2)

    source_dir = Path(args.source_dir).expanduser().resolve()
    if not source_dir.exists():
        print(f"Error: source directory not found: {source_dir.name}", file=sys.stderr)
        sys.exit(2)

    now = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    manifest_files = []
    for role, fname, desc in EXPECTED_ATTACHMENTS:
        fp = source_dir / fname
        if fp.exists():
            stat = fp.stat()
            mtime = datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d")
            manifest_files.append({
                "role": role,
                "fileName": fname,
                "description": desc,
                "status": "PRESENT",
                "sizeBytes": stat.st_size,
                "updatedAt": mtime,
                "sha256": sha256_file(fp),
                "authorization": "user_provided_authorized",
            })
        else:
            manifest_files.append({
                "role": role,
                "fileName": fname,
                "description": desc,
                "status": "MISSING",
                "sizeBytes": 0,
                "updatedAt": None,
                "sha256": None,
                "authorization": "none",
            })
    for role, desc, st in MISSING_ATTACHMENTS:
        manifest_files.append({
            "role": role,
            "fileName": None,
            "description": desc,
            "status": st,
            "sizeBytes": 0,
            "updatedAt": None,
            "sha256": None,
            "authorization": "none",
        })

    manifest = {
        "project": "jichangwatch.com",
        "importedOn": now,
        "files": manifest_files,
    }

    data = parse_brand_db(source_dir)
    clients = parse_clients_kb(source_dir)
    client_sha = sha256_file(source_dir / CLIENT_KB_FILE)
    data["evidence"].append({
        "evidenceId": "EV-SRC-CLIENTS-V41",
        "sourceType": "owner_authorized",
        "title": "通用机场代理客户端大全与 SEO/GEO/AEO 知识库 V4.1",
        "fileName": CLIENT_KB_FILE,
        "sha256": client_sha,
        "confirmedOn": "2026-12-09",
        "scope": "28款六大平台代理客户端实体档案",
        "caveat": "软件功能与官方入口核对日为 2026-12-09，具体版本安装包与签名待发布前复核。",
        "permission": "approved_internal_with_clean_projection",
    })

    # Write private outputs
    write_json(PRIVATE_DIR / "imports" / "manifest.json", manifest)
    write_json(PRIVATE_DIR / "reports" / "BRAND-REGISTRY.json", data["brands"])
    write_json(PRIVATE_DIR / "reports" / "PLAN-REGISTRY.json", data["plans"])
    write_json(PRIVATE_DIR / "reports" / "OFFER-REGISTRY.json", data["offers"])
    write_json(PRIVATE_DIR / "reports" / "FACT-CONFLICTS.json", data["conflicts"])
    write_json(PRIVATE_DIR / "reports" / "CHANGE-EVENTS.json", data["events"])
    write_json(PRIVATE_DIR / "reports" / "EVIDENCE-REGISTRY.json", data["evidence"])
    write_json(PRIVATE_DIR / "reports" / "PRICE-SNAPSHOTS.json", [
        {
            "snapshotId": f"SNP-20261227-{o['offerId']}",
            "offerId": o["offerId"],
            "planId": o["planId"],
            "brandId": o["brandId"],
            "observedAt": "2026-12-27",
            "currency": o["currency"],
            "amount": o["amount"],
            "billingPeriod": o["billingPeriod"],
            "avgMonthly": o["avgMonthly"],
            "source": "EV-SRC-BRAND-V411",
        }
        for o in data["offers"]
    ])
    write_json(PRIVATE_DIR / "reports" / "PLAN-VERSIONS.json", [
        {
            "versionId": f"PV-1-{p['planId']}",
            "planId": p["planId"],
            "versionNumber": 1,
            "observedAt": "2026-12-27",
            "comparisonState": p["observationStatus"],
            "pricePeriodText": p["pricePeriodText"],
            "quotaText": p["quotaText"],
            "evidenceId": p["evidenceId"],
        }
        for p in data["plans"]
    ])
    write_json(PRIVATE_DIR / "reports" / "CHANGE-FIELDS.json", [
        {
            "eventId": e["eventId"],
            "brandId": e["brandId"],
            "planId": e["planId"],
            **f,
        }
        for e in data["events"]
        for f in e["fields"]
    ])
    write_json(PRIVATE_DIR / "reports" / "AFFECTED-AUDIENCE.json", [
        {
            "eventId": e["eventId"],
            "audiences": e["affectedAudience"],
            "note": "未取得官方公告时，不得将新购价格变化自动推断为适用于老用户。",
        }
        for e in data["events"]
    ])
    write_json(PRIVATE_DIR / "reports" / "STATUS-OBSERVATIONS.json", [
        {
            "observationId": "OBS-BASELINE-20261227",
            "brandId": "ALL",
            "observedAt": "2026-12-27",
            "status": "UNKNOWN",
            "note": "本轮未获授权执行外部连通性探测或网络性能测试，79 家品牌实时运营状态统一标记为待核验。",
        }
    ])
    write_json(PRIVATE_DIR / "reports" / "CORRECTIONS.json", [])

    init_sqlite(PRIVATE_DIR / "databases" / "jichangwatch.sqlite", data, clients, manifest)

    # Write clean approved build-safe data
    write_json(APPROVED_DIR / "brands.json", data["brands"])
    write_json(APPROVED_DIR / "promo.json", data["promo"])
    write_json(APPROVED_DIR / "plans.json", data["plans"])
    write_json(APPROVED_DIR / "offers.json", data["offers"])
    write_json(APPROVED_DIR / "conflicts.json", data["conflicts"])
    write_json(APPROVED_DIR / "events.json", data["events"])
    write_json(APPROVED_DIR / "clients.json", clients)
    write_json(APPROVED_DIR / "evidence.json", data["evidence"])
    write_json(APPROVED_DIR / "billing-research.json", data["billing_research"])
    write_json(APPROVED_DIR / "disclosure-research.json", data["disclosure_research"])

    print(json.dumps({
        "status": "OK",
        "brands": len(data["brands"]),
        "promoBrands": len(data["promo"]),
        "neutralBrands": sum(1 for b in data["brands"] if b["nonPromotional"]),
        "plans": len(data["plans"]),
        "offers": len(data["offers"]),
        "plansWithBranches": data["billing_research"]["sampleSummary"]["plansWithBranches"],
        "plansWithoutBranches": data["billing_research"]["sampleSummary"]["plansWithoutBranches"],
        "multiPeriodPlans": data["billing_research"]["sampleSummary"]["multiPeriodPlanCount"],
        "multiPeriodBrands": data["billing_research"]["sampleSummary"]["multiPeriodBrandCount"],
        "conflicts": len(data["conflicts"]),
        "events": len(data["events"]),
        "clients": len(clients),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
