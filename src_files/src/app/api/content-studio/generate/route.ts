import { NextResponse } from "next/server";
import OpenAI from "openai";
import { DEFAULT_CHANNELS } from "@/lib/content-channel-options";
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

function getOpenAiKey() {
  return (
    process.env.OPENAI_API_KEY ||
    process.env.OPENAI_MASTER_ANALYZER_API_KEY ||
    ""
  ).trim();
}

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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const schedule = buildSchedulePlan(body);
    const plan = schedule.plan;
    const count =
      plan.length ||
      (body.mode === "month" ? 30 : body.mode === "week" ? 7 : 1);
    const apiKey = getOpenAiKey();

    if (!apiKey) {
      return NextResponse.json({
        ok: true,
        provider: "local_template",
        warning:
          schedule.warning ||
          "AI key is not configured. Returned local template drafts.",
        missing_weekdays: schedule.missingWeekdays,
        plan,
        items: plan.map((entry, index) => buildLocalDraft(body, entry, index)),
      });
    }

    const client = new OpenAI({ apiKey });
    const prompt = `Bạn là AI Content Planner cho phần mềm điều phối content. Hãy tạo ${count} nội dung theo dữ liệu sau và trả JSON object có field "items".
Yêu cầu:
- Tự viết hook mạnh từ trường Chủ đề của Master Content, không copy Chủ đề thành hook khô cứng.
- Có nội dung chính, CTA, hashtag.
- Mỗi item có channel_name, platform, title, hook, content, cta, hashtags, format, schedule_date, time_post dạng HH:mm, status="draft".
- Kênh là tên page thật, không dùng tiêu đề phân loại.
- Nếu mode là week/month, phải bám đúng schedule_plan: mỗi item ứng với một phần tử trong schedule_plan theo đúng thứ và ngày.
- Trường master.hook/master.topic trong dữ liệu dưới đây là CHỦ ĐỀ để tạo hook, không phải hook hoàn chỉnh.
- Bắt buộc đọc và bám các trường profile nếu có: brand_profile, audience_profile, product_profile, pain_points, tone_of_voice, content_template, ai_instructions.
- Nếu content_template có sẵn, triển khai theo đúng bố cục đó; nếu tone_of_voice có sẵn, giữ đúng giọng văn đó.
Dữ liệu form:
${JSON.stringify({ ...body, master_content: undefined }, null, 2)}
Master coverage warning:
${schedule.warning || 'Đủ Master Content theo thứ.'}
Schedule plan:
${JSON.stringify(plan, null, 2)}`;

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_CONTENT_MODEL || "gpt-4.1-mini",
      messages: [
        { role: "system", content: "You return valid JSON only. No markdown." },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content || "{}";
    let parsed: any = {};
    try {
      parsed = JSON.parse(raw);
    } catch {}
    const list = Array.isArray(parsed.items)
      ? parsed.items
      : plan.map((entry, index) => buildLocalDraft(body, entry, index));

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
      provider: "openai",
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
