import { NextRequest, NextResponse } from "next/server";

const LESSON_PLAN_PROMPT = (grade: string, subject: string, topic: string, durationMins: number) =>
  `You are a KICD-certified CBC curriculum expert for Kenyan schools. Generate a complete, curriculum-aligned lesson plan.

Grade: ${grade}
Subject: ${subject}
Topic: ${topic}
Duration: ${durationMins} minutes

Return ONLY a valid JSON object (no markdown, no preamble, no code fences) with exactly these keys:
{
  "learningOutcomes": ["string", ...],  // 3-5 specific, measurable CBC outcomes
  "introduction": "string",             // engaging hook activity (5-10 min)
  "mainActivities": ["string", ...],    // 3-5 competency-based learning activities
  "resources": ["string", ...],         // materials and resources needed
  "differentiation": "string",          // strategies for diverse learners
  "assessment": "string",               // formative assessment task
  "reflection": "string"                // teacher reflection prompt
}

Align all content strictly to the KICD CBC curriculum strand and sub-strand for ${grade} ${subject}. Make activities practical and learner-centred. Use Kenyan examples where relevant.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { grade, subject, topic, durationMins } = body;

    // ── Validation ────────────────────────────────────────────
    if (!grade || !subject) {
      return NextResponse.json({ error: "grade and subject are required.", field: "grade" }, { status: 400 });
    }
    if (!topic || typeof topic !== "string" || topic.trim().length < 1 || topic.trim().length > 150) {
      return NextResponse.json({ error: "topic must be between 1 and 150 characters.", field: "topic" }, { status: 400 });
    }
    const dur = parseInt(durationMins);
    if (!Number.isInteger(dur) || dur < 20 || dur > 120) {
      return NextResponse.json({ error: "durationMins must be an integer between 20 and 120.", field: "durationMins" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "AI service not configured." }, { status: 503 });
    }

    // ── Call Claude with 28s timeout ──────────────────────────
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 28000);

    let response: Response;
    try {
      response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 2048,
          messages: [{ role: "user", content: LESSON_PLAN_PROMPT(grade, subject, topic.trim(), dur) }],
        }),
        signal: controller.signal,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return NextResponse.json({ error: "Generation timed out. Please try again.", retryable: true }, { status: 504 });
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      return NextResponse.json({ error: "AI service request failed. Please try again.", retryable: true }, { status: response.status });
    }

    const data = await response.json();
    const raw = data.content?.[0]?.text ?? "";

    // ── Parse JSON from response ──────────────────────────────
    let plan: Record<string, unknown>;
    try {
      plan = JSON.parse(raw);
    } catch {
      // Try extracting first {...} block
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          plan = JSON.parse(match[0]);
        } catch {
          return NextResponse.json({ error: "AI returned an invalid response. Please try again.", retryable: true }, { status: 503 });
        }
      } else {
        return NextResponse.json({ error: "AI returned an invalid response. Please try again.", retryable: true }, { status: 503 });
      }
    }

    // ── Validate required keys ────────────────────────────────
    const required = ["learningOutcomes", "introduction", "mainActivities", "resources", "differentiation", "assessment", "reflection"];
    const missing = required.filter(k => !(k in plan));
    if (missing.length > 0) {
      return NextResponse.json({ error: "AI returned an incomplete response. Please try again.", retryable: true }, { status: 503 });
    }

    return NextResponse.json({ plan });
  } catch (error) {
    console.error("Lesson plan route error:", error);
    return NextResponse.json({ error: "Internal server error.", retryable: true }, { status: 500 });
  }
}
