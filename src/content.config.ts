// 內容集合定義（Astro 7 content layer，glob() loader）。
//
// 資料夾（下一輪 agent 於此新增 .md 項目檔；本輪只建骨架，不建項目）：
//   src/content/events/*.md         ← 對照 .source/21~24-event-*.md（4 篇既有子頁）
//   src/content/courses/*.md        ← 對照 .source/31~32-course-*.md（2 篇既有子頁）
//   src/content/announcements/*.md  ← /news/ 手動公告區（無對應 .source 子頁，協會日後自行增修）
//
// 欄位設計依 .source/_ia-plan.md § 2.1／2.2 建議 schema 為準，並逐篇比對
// 21-24/31-32 六個既有子頁的實際欄位後定案（見各欄位註解出處）。
// 原則：只忠實對應 .source 已出現過的欄位，缺的留 optional，不發明欄位；
// 議程表／講師陣容／費用方案等重內容一律留在 body（Markdown 正文），不硬拆成 schema。
//
// /news/ 混合式（見交辦說明）：featured:true 的 events/courses 項目 + announcements
// 集合，依 date 合併排序。`date` 為排序用的機器可讀日期（由建立項目檔的 agent
// 依 dateLabel 換算，如 21-event-ai-highschool.md 的「115年 07/25(六)」換算為
// 2026-07-25），非原站新增文案；`dateLabel` 才是原樣保留的展示文字。
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: z.object({
    title: z.string(), // 標題，如 21-event-ai-highschool.md:4
    subtitle: z.string().optional(), // 梯次/副標，如 21:12
    dateLabel: z.string(), // 日期文字，原樣保留，如 21:26「115年 07/25(六) - 07/26(日)」
    date: z.coerce.date().optional(), // 排序用機器日期（見檔頭說明），非原站文案
    location: z.string().optional(), // 地點，如 21:27
    status: z.string().optional(), // 狀態徽章文字，原樣保留，如 10-news.md:26「🚀 熱烈招募中」、23:26「[已結束]」
    category: z.string().optional(), // 分類標籤，僅 10-news.md 出現過（10-news.md:22,32,42,52,62）
    summary: z.string(), // 摘要文字，供列表卡片與 /news/ 混合列表用
    registrationLink: z.string().url().optional(), // 報名連結，如 21-event-ai-highschool.md:14
    registrationNote: z.string().optional(), // 無 registrationLink 時的說明文字（如僅限院內同仁報名之官方說法，見 A7）
    contactName: z.string().optional(),
    contactPhone: z.string().optional(),
    contactEmail: z.string().optional(),
    image: z.string().optional(), // 首圖/海報
    featured: z.boolean().default(false), // true 才會被 /news/ 混合列表撈出
    sourceSlug: z.string(), // 對照 .source 檔名，供追溯，如 "21-event-ai-highschool"

    // ── 以下欄位 2026-08-09 新增（協會回饋：QR 沒呈現、排版抓不到重點）───────────────
    // 成因：.source/*.md 是原站的「結構描述」而非原文，建站時把描述逐字轉錄成正文，
    // 於是原站的按鈕/QR/卡片變成「**報名區塊**：」「按鈕「X」→ URL」這類字句印在頁面上。
    // 這批欄位對應原站內嵌 HTML 真正存在的區塊（2026-08-09 重新抓 sites.google.com
    // 還原原始 Tailwind 標記後逐一比對），不是新發明的資訊。
    heroBadge: z.string().optional(), // 原站 hero 上方的膠囊標籤文字
    announcement: z.string().optional(), // 原站 hero 的「強打公告」橫幅（如延期通知）
    // 場次卡：原站把多場次做成並排卡片（如首部曲已結束／二部曲報名中）。
    // 單場次活動不需要此欄位，沿用 dateLabel/location/registrationLink 即可。
    sessions: z
      .array(
        z.object({
          phaseLabel: z.string().optional(), // 如「首部曲 Phase 1」
          title: z.string().optional(), // 如「06/06 產業交流會暨實務研討會」
          dateLabel: z.string().optional(), // 如「06 月 06 日 (六)」
          statusLabel: z.string().optional(), // 如「[已結束]」「[二部曲]」
          venue: z.string().optional(), // 場地名
          address: z.string().optional(), // 地址（原站與場地名分兩行）
          registrationLink: z.string().url().optional(),
          registrationText: z.string().optional(), // 按鈕文字，如「報名 8/22 二部曲」
          disabledText: z.string().optional(), // 已結束場次的停用按鈕文字
          deadline: z.string().optional(), // 如「報名截止：08/17 (一)」
          qrImage: z.string().optional(), // 自製 QR（見 scripts/gen-qr.mjs）
          qrAlt: z.string().optional(),
        }),
      )
      .optional(),
    registerHeading: z.string().optional(), // 報名區標題，如「立即預留 8/22 二部曲席次」
    registerLede: z.string().optional(), // 報名區說明句
    // 主辦／協辦單位：原站以 logo 列呈現，logo 一律自託管於 public/img/
    partnersHeading: z.string().optional(),
    organizers: z.array(z.object({ name: z.string(), logo: z.string().optional() })).optional(),
    coOrganizers: z.array(z.object({ name: z.string(), logo: z.string().optional() })).optional(),
  }),
});

const courses = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/courses' }),
  schema: z.object({
    title: z.string(),
    dateLabel: z.string(), // 含時間，如 31-course-0418.md:41「115年04月18日 (六) 晚上 19:00-20:00」
    date: z.coerce.date().optional(), // 排序用機器日期，非原站文案
    format: z.string().optional(), // 如 31:42「線上遠距教學」
    fee: z.string().optional(), // 如 31:43「TTPA會員及高效工作坊校友完全免費」
    instructorName: z.string().optional(),
    instructorTitle: z.string().optional(),
    instructorPhoto: z.string().optional(),
    registrationLink: z.string().url().optional(),
    capacityLimit: z.string().optional(), // 如 31:49「限額 40 人」
    status: z.string().optional(), // 狀態徽章文字（沿用活動頁慣例，供已結束課程標記）
    summary: z.string().optional(), // 摘要文字，供列表卡片與 /news/ 混合列表用
    image: z.string().optional(),
    featured: z.boolean().default(false), // true 才會被 /news/ 混合列表撈出
    sourceSlug: z.string(), // 對照 .source 檔名，供追溯，如 "31-course-0418"
  }),
});

const announcements = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/announcements' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(), // 公告為協會日後手動新增，需有明確日期供排序
    summary: z.string(),
    link: z.string().url().optional(), // 對外或站內公告連結
    status: z.string().optional(), // 狀態徽章文字（沿用原站慣例）
  }),
});

export const collections = { events, courses, announcements };
