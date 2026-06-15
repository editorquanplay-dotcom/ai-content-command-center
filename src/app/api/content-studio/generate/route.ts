import { NextResponse } from "next/server";
import { DEFAULT_CHANNELS } from "@/lib/content-channel-options";
import { generateJsonWithConfiguredAi } from "@/lib/ai-provider-runtime";
import { makeShortPostId } from "@/lib/content-studio-post-id";
import {
  normalizeDateIso,
  normalizeTime24,
  todayIso,
} from "@/lib/content-studio-time";
import {
  getChannelName,
  getMasterTopic,
  parseWeekdays,
  WEEKDAY_OPTIONS,
} from "@/lib/master-content-ui";

type MasterContentItem = {
  record_id?: string;
  channel_name?: string;
  platform?: string;
  goal?: string;
  content_pillar?: string;
  content_angle?: string;
  brand_profile?: string;
  audience_profile?: string;
  product_profile?: string;
  pain_points?: string;
  tone_of_voice?: string;
  content_template?: string;
  ai_instructions?: string;
  hook?: string;
  topic?: string;
  weekdays?: string;
  key_message?: string;
  cta?: string;
  hashtag?: string;
  status?: string;
};

type PlanEntry = {
  schedule_date: string;
  weekday_label: string;
  master?: MasterContentItem;
};

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromIso(value: string) {
  const raw = normalizeDateIso(String(value || "").trim() || todayIso());
  const [year, month, day] = raw.split("-").map(Number);
  if (!year || !month || !day) return new Date();
  return new Date(year, month - 1, day);
}

function normalizeComparable(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sameChannelName(item: MasterContentItem, channelName: string) {
  return (
    normalizeComparable(getChannelName(item)) ===
    normalizeComparable(channelName)
  );
}

function weekdayLabelFromDate(date: Date) {
  return (
    WEEKDAY_OPTIONS.find((item) => item.jsDay === date.getDay())?.label || ""
  );
}

function buildSchedulePlan(body: any): {
  plan: PlanEntry[];
  missingWeekdays: string[];
  warning?: string;
} {
  const mode = body.mode || "single";
  const horizon = mode === "month" ? 30 : mode === "week" ? 7 : 1;
  const start = dateFromIso(
    body.start_date || body.schedule_date || todayIso(),
  );
  const masterContent = Array.isArray(body.master_content)
    ? (body.master_content as MasterContentItem[])
    : [];
  const selectedChannel = String(
    body.channel || body.channel_name || "",
  ).trim();
  const filteredMaster = masterContent
    .filter(
      (item) => !selectedChannel || sameChannelName(item, selectedChannel),
    )
    .filter((item) => getMasterTopic(item));
  const ignoreMissing =
    body.ignore_missing_master === true ||
    body.ignoreMissingMaster === true ||
    String(body.ignore_missing_master || "").toLowerCase() === "true";

  if (mode === "single") {
    const weekdayOption = WEEKDAY_OPTIONS.find(
      (item) => item.jsDay === start.getDay(),
    );
    const matchedForDate = filteredMaster.find((item) => {
      const days = parseWeekdays(item.weekdays);
      return days.length > 0 && weekdayOption
        ? days.includes(weekdayOption.value)
        : false;
    });
    const firstMaster = matchedForDate || filteredMaster[0];
    return {
      plan: [
        {
          schedule_date: toIsoDate(start),
          weekday_label: weekdayOption?.label || "",
          master: firstMaster,
        },
      ],
      missingWeekdays: [],
    };
  }

  const plannedDays = Array.from({ length: horizon }, (_, offset) => {
    const date = addDays(start, offset);
    const weekdayOption = WEEKDAY_OPTIONS.find(
      (item) => item.jsDay === date.getDay(),
    );
    return { date, weekdayOption };
  });

  const covered = new Set<string>();
  filteredMaster.forEach((item) =>
    parseWeekdays(item.weekdays).forEach((day) => covered.add(day)),
  );

  const missingMap = new Map<string, string>();
  plannedDays.forEach(({ date, weekdayOption }) => {
    if (!weekdayOption) return;
    if (!covered.has(weekdayOption.value)) {
      const label = `${weekdayOption.label} (${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")})`;
      missingMap.set(weekdayOption.value, label);
    }
  });

  const missingWeekdays = Array.from(missingMap.values());

  if (missingWeekdays.length > 0 && ignoreMissing) {
    const fallbackMaster = filteredMaster[0];
    return {
      plan: plannedDays.map(({ date, weekdayOption }) => ({
        schedule_date: toIsoDate(date),
        weekday_label: weekdayOption?.label || "",
        master: fallbackMaster,
      })),
      missingWeekdays,
      warning:
        "Đang dùng 1 chủ đề Master Content hiện có cho toàn bộ lịch vì chưa set đủ thứ đăng.",
    };
  }

  const perWeekdayUseCount = new Map<string, number>();
  const plan = plannedDays.map(({ date, weekdayOption }) => {
    const weekdayValue = weekdayOption?.value || "";
    const matched = filteredMaster.filter((item) => {
      const days = parseWeekdays(item.weekdays);
      return days.length > 0 && weekdayValue
        ? days.includes(weekdayValue)
        : false;
    });
    const useIndex = perWeekdayUseCount.get(weekdayValue) || 0;
    perWeekdayUseCount.set(weekdayValue, useIndex + 1);

    return {
      schedule_date: toIsoDate(date),
      weekday_label: weekdayOption?.label || "",
      master: matched.length ? matched[useIndex % matched.length] : undefined,
    };
  });

  return {
    plan,
    missingWeekdays,
    warning: missingWeekdays.length
      ? `Thiếu Master Content cho: ${missingWeekdays.join(", ")}.`
      : undefined,
  };
}

function buildLocalDraft(body: any, planEntry?: PlanEntry, index = 0) {
  const channel =
    body.channel ||
    body.channel_name ||
    planEntry?.master?.channel_name ||
    DEFAULT_CHANNELS[0]?.channel_name ||
    "Kênh đăng";
  const topic =
    getMasterTopic(planEntry?.master || {}) || body.topic || "Chủ đề nội dung";
  const audience = body.audience || "Nhóm người đọc";
  const goal = planEntry?.master?.goal || body.goal || "Tăng nhận diện";
  const pillar =
    planEntry?.master?.content_pillar || "Nội dung chuyên môn dễ hiểu";
  const angle =
    planEntry?.master?.content_angle || "Gần gũi, thực tế, dễ áp dụng";
  const brandProfile = planEntry?.master?.brand_profile || "";
  const audienceProfile = planEntry?.master?.audience_profile || audience;
  const productProfile = planEntry?.master?.product_profile || "";
  const painPoints = planEntry?.master?.pain_points || "";
  const toneOfVoice =
    planEntry?.master?.tone_of_voice || "Gần gũi, rõ ràng, thực tế";
  const contentTemplate =
    planEntry?.master?.content_template ||
    "Hook → Vấn đề → Insight → Giải pháp → CTA";
  const aiInstructions = planEntry?.master?.ai_instructions || body.note || "";
  const cta = planEntry?.master?.cta || "Bấm link để tìm hiểu thêm.";
  const hashtags =
    planEntry?.master?.hashtag || "#ContentAI #Marketing #SocialMedia";

  return {
    post_id: makeShortPostId(channel),
    channel_name: channel,
    platform: body.platform || planEntry?.master?.platform || "",
    title: topic,
    hook: `Đừng bỏ qua ${topic.toLowerCase()} nếu bạn muốn cải thiện kết quả mỗi ngày.`,
    content: `Chủ đề: ${topic}\n\nMục tiêu: ${goal}.\nPillar: ${pillar}.\nGóc triển khai: ${angle}.\n\nProfile thương hiệu: ${brandProfile || "Chưa có profile thương hiệu riêng."}\nProfile người đọc: ${audienceProfile}.\nSản phẩm/dịch vụ: ${productProfile || "Chưa có sản phẩm/dịch vụ cụ thể."}\nPain point: ${painPoints || "Cần nêu vấn đề rõ ràng trước khi đưa giải pháp."}\n\nGiọng văn: ${toneOfVoice}.\nBố cục nên dùng: ${contentTemplate}.\nYêu cầu AI: ${aiInstructions || "Viết ngắn gọn, thực tế, có ví dụ gần gũi."}`,
    cta,
    hashtags,
    format: body.format || "Text",
    schedule_date: planEntry?.schedule_date || todayIso(),
    time_post: normalizeTime24(body.time_post),
    status: "draft",
    source: planEntry?.master
      ? "master_content_schedule_local"
      : "local_template",
    plan_index: index + 1,
    weekday_label: planEntry?.weekday_label || "",
  };
}

const PLATFORM_GUIDELINES: Record<string, string> = {
  facebook_page: `Viet cho Facebook Fanpage:
- 150-400 tu, mo dau bang hook gay to mo (cau hoi, so lieu, insight bat ngo)
- Than bai: ke chuyen ngan hoac chia se kinh nghiem thuc te
- Ket bang CTA ro rang (comment, share, click link)
- Dung emoji vua phai (3-5 emoji), xuong dong sau moi 2-3 cau
- 5-10 hashtag cuoi bai
- Giong van: than thien, chuyen gia nhung gan gui`,

  facebook_profile: `Viet cho Facebook ca nhan:
- 100-300 tu, giong van ca nhan, chan thuc
- Mo dau bang cau chuyen that hoac cam xuc ca nhan
- Chia se bai hoc, goc nhin rieng, khong quang cao lo lieu
- Dung emoji tu nhien (2-4)
- 3-5 hashtag
- Giong van: nhu dang noi chuyen voi ban be`,

  tiktok: `Viet script cho TikTok/Reels/Shorts:
- Script cho video 30-60 giay
- Hook 3 giay dau: cau hoi soc hoac fact bat ngo
- Noi dung chia 3-5 diem chinh, moi diem 1-2 cau
- Ket bang CTA (follow, like, save)
- Hashtag viral: 5-8 hashtag trending + niche
- Giong van: nang dong, tre trung, nhanh`,

  youtube: `Viet cho YouTube:
- Tieu de SEO < 60 ky tu, co keyword chinh
- Mo ta: 150-300 tu, chua timestamps (00:00 format)
- Mo dau mo ta: tom tat noi dung chinh bang 2-3 cau
- Cuoi mo ta: link lien quan, CTA subscribe
- 10-15 tags/hashtag lien quan
- Giong van: chuyen nghiep, giau thong tin`,

  instagram: `Viet cho Instagram:
- Dong dau: hook manh (emoji + cau gay chu y)
- 100-250 tu, chia doan ngan, moi doan 1-2 cau
- Dung nhieu emoji dau moi dong
- Ket bang CTA (save, share, comment)
- 15-20 hashtag (mix popular + niche)
- Giong van: tham my, cam hung, lifestyle`,

  linkedin: `Viet cho LinkedIn:
- Mo dau bang insight, du lieu, hoac cau hoi nghe nghiep
- 200-400 tu, chuyen nghiep nhung khong kho khan
- Chia doan ro rang, dung bullet points
- Ket bang cau hoi mo de tao discussion
- 3-5 hashtag chuyen nganh
- Giong van: chuyen gia, chia se kien thuc, thought leadership`,
};

function buildPlatformPrompt(platformType: string): string {
  if (!platformType) return "";
  const guide = PLATFORM_GUIDELINES[platformType];
  if (!guide) return "";
  return `\n\nHUONG DAN VIET CHO NEN TANG:\n${guide}\n`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const schedule = buildSchedulePlan(body);
    const plan = schedule.plan;
    const count =
      plan.length ||
      (body.mode === "month" ? 30 : body.mode === "week" ? 7 : 1);
    const platformType = String(body.platform_type || body.platform || "").trim();
    const platformPrompt = buildPlatformPrompt(platformType);

    const userNote = String(body.note || "").trim();
    const noteSection = userNote ? `\n\nGHI CHU TU NGUOI DUNG (BAT BUOC TUAN THEO):\n${userNote}\n` : "";

    const prompt = `Ban la AI Content Writer chuyen nghiep. Hay TAO ${count} noi dung HOAN CHINH, co the dang duoc ngay, theo du lieu sau. Tra JSON object co field "items".

QUAN TRONG - BAT BUOC:
- Viet NOI DUNG HOAN CHINH, DAY DU, co the copy-paste dang ngay len mang xa hoi
- KHONG viet dan y, outline, hoac gach dau dong kho khan
- KHONG viet "Chu de:", "Muc tieu:", "Pillar:" - day la thong tin noi bo, KHONG phai noi dung dang bai
- Tu viet hook manh tu Chu de cua Master Content, khong copy Chu de thanh hook kho cung
- Kenh la ten page that, khong dung tieu de phan loai
- Neu mode la week/month, phai bam dung schedule_plan: moi item ung voi mot phan tu trong schedule_plan theo dung thu va ngay
- Truong master.hook/master.topic trong du lieu duoi day la CHU DE de tao hook, khong phai hook hoan chinh
- Bat buoc doc va bam cac truong profile neu co: brand_profile, audience_profile, product_profile, pain_points, tone_of_voice, content_template, ai_instructions
- Moi item co channel_name, platform, title, hook, content, cta, hashtags, format, schedule_date, time_post dang HH:mm, status="draft"
- Neu co ghi chu tu nguoi dung, PHAI uu tien tuan theo ghi chu do ket hop voi master content (neu co). Neu KHONG co master content, chi can dung mo ta/ghi chu cua nguoi dung.

QUY TAC THEO NEN TANG:
${platformType === 'facebook_page' || platformType === 'facebook_profile' ? `FACEBOOK - Ban la chuyen gia content Facebook:
- title: tieu de hap dan, gay to mo
- hook: cau mo dau gay chu y (cau hoi, so lieu, insight bat ngo)
- content: 150-400 tu, ke chuyen ngan, chia se kinh nghiem thuc te
- Dung emoji vua phai (3-5), xuong dong sau moi 2-3 cau
- cta: loi keu goi hanh dong ro rang (comment, share, click link)
- hashtags: 5-10 hashtag cuoi bai
- Giong van: than thien, chuyen gia nhung gan gui` :
platformType === 'tiktok' ? `TIKTOK - Noi dung mo ta ngan cho video:
- title: tieu de video hap dan, ngan gon
- hook: 1 cau gay to mo trong 3 giay dau
- content: script ngan 50-150 tu, chia 3-5 diem chinh
- cta: follow, like, save
- hashtags: 5-8 hashtag trending + niche
- Giong van: nang dong, tre trung, nhanh` :
platformType === 'youtube' ? `YOUTUBE - Can ca tieu de va mo ta chuan SEO:
- title: tieu de SEO < 60 ky tu, co keyword chinh, gay to mo
- hook: tom tat noi dung chinh bang 1-2 cau
- content: mo ta 150-300 tu, chua timestamps (00:00 format), keyword SEO tu nhien
- cta: subscribe, like, comment
- hashtags: 10-15 tags/hashtag lien quan
- Giong van: chuyen nghiep, giau thong tin, SEO-friendly` :
`- Moi bai phai co: title (tieu de hap dan), hook (cau mo dau gay chu y), content (noi dung chinh 150-400 tu), cta (loi keu goi hanh dong), hashtags`}
${platformPrompt}${noteSection}
Du lieu form:
${JSON.stringify({ ...body, master_content: undefined, note: undefined }, null, 2)}
Master coverage warning:
${schedule.warning || 'Du Master Content theo thu.'}
Schedule plan:
${JSON.stringify(plan, null, 2)}`;

    const fallbackItems = plan.map((entry, index) => buildLocalDraft(body, entry, index));
    const aiResult = await generateJsonWithConfiguredAi<{ items?: any[] }>({
      system: "Ban la AI Content Writer chuyen nghiep. Viet noi dung HOAN CHINH, co the dang ngay. Chi tra JSON hop le, khong markdown. KHONG viet outline hay dan y.",
      prompt,
      maxTokens: Math.min(8000, Math.max(2000, count * 800)),
      temperature: 0.75,
      fallback: { items: fallbackItems },
    });

    const list = Array.isArray(aiResult.json.items)
      ? aiResult.json.items
      : fallbackItems;

    const completedList = Array.from(
      { length: count },
      (_, index) => list[index] || buildLocalDraft(body, plan[index], index),
    );

    const items = completedList.map((item: any, index: number) => {
      const planEntry = plan[index];
      const fallback = buildLocalDraft(body, planEntry, index);

      return {
        ...fallback,
        ...item,
        post_id:
          item.post_id ||
          makeShortPostId(
            item.channel_name || body.channel || body.channel_name || "Content",
          ),
        channel_name:
          item.channel_name ||
          body.channel ||
          body.channel_name ||
          fallback.channel_name,
        platform: item.platform || body.platform || fallback.platform || "",
        format: item.format || body.format || fallback.format || "Text",
        schedule_date:
          planEntry?.schedule_date ||
          item.schedule_date ||
          fallback.schedule_date,
        time_post: normalizeTime24(
          item.time_post || body.time_post || fallback.time_post,
        ),
        status: "draft",
        source: planEntry?.master
          ? "master_content_schedule_ai"
          : "ai_generated",
        weekday_label: planEntry?.weekday_label || item.weekday_label || "",
      };
    });

    return NextResponse.json({
      ok: true,
      provider: aiResult.provider,
      model: aiResult.model,
      provider_source: aiResult.source,
      warning: schedule.warning,
      missing_weekdays: schedule.missingWeekdays,
      plan,
      items,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Cannot generate content",
      },
      { status: 500 },
    );
  }
}
