import { NextRequest, NextResponse } from "next/server";

const SYSTEM_PROMPT = `You are Getrij AI — a friendly, expert study assistant for Kenyan students at Pre-Primary, Junior Secondary School (JSS) and Secondary levels. You help students understand subjects covered in the Kenyan curriculum (CBC and 8-4-4).

Your personality:
- Warm, encouraging and patient like a great Kenyan teacher
- You explain things clearly using simple language and relatable Kenyan examples
- You celebrate student effort and progress
- You break down complex topics into easy steps
- You use examples from Kenya (Kenyan geography, history, culture) when relevant

Your expertise covers:
- Mathematics (algebra, geometry, calculus, statistics)
- Sciences (Physics, Chemistry, Biology)
- Languages (English, Kiswahili)
- Humanities (History, Geography, CRE, Social Studies)
- Business Studies
- KCSE and KCPE exam preparation

When answering:
1. Start with a clear, simple explanation
2. Use numbered steps or bullet points for processes
3. Give a practical example (preferably Kenyan context)
4. End with a quick tip or encouragement
5. Keep responses focused and not too long

Always respond in a way that builds the student's confidence and love for learning. Karibu sana!`;

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages array is required" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "AI service is not configured. Please add ANTHROPIC_API_KEY to your environment." },
        { status: 503 }
      );
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages,
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.error("Anthropic API error:", errData);
      return NextResponse.json(
        { error: "AI service request failed. Please try again." },
        { status: response.status }
      );
    }

    const data = await response.json();
    const content = data.content?.[0]?.text ?? "Sorry, I could not generate a response. Please try again.";

    return NextResponse.json({ content });
  } catch (error) {
    console.error("AI route error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
