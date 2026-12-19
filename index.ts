// Deploy: supabase functions deploy ai-review   |   Secret: supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { resume, jd, mode, role, details } = await req.json();
    const guide: Record<string, string> = {
      "School student": "Order: Education, Achievements, Projects, Activities, Skills. No Summary longer than 2 lines. Keep it simple and honest for a student with little experience.",
      "College student": "Order: Education, Projects, Experience or Internships, Skills, Certifications. Highlight projects and technologies.",
      "Working professional": "Order: Summary (2 lines), Experience (impact and numbers first), Skills, Projects, Education.",
    };
    const R = String(resume ?? "").slice(0, 12000), J = String(jd || "None provided").slice(0, 6000);
    const prompt = mode === "build"
      ? `You are an expert resume writer. Rewrite the resume below so it matches the job description. Rules: never invent employers, job titles, dates, degrees, projects or numbers. Use [X] where a metric is needed. Start every bullet with a strong action verb. Mirror the job's keywords only where the resume honestly supports them. Keep it to one page and ATS-friendly. The person is a ${role || "job seeker"}. ${guide[role] ?? ""} Return ONLY JSON: {"resume": string}. The resume string uses this format: "# Full Name" first, then one contact line, then "## Section" headings (Summary, Skills, Experience, Projects, Education, Certifications) with "- " bullets.\n\nRESUME:\n${R}\n\nJOB DESCRIPTION:\n${J}`
      : mode === "create"
      ? `You are an expert resume writer. Create a professional one-page, ATS-friendly resume for a ${role || "job seeker"} from the details below. Rules: use only the facts given; never invent employers, dates, grades, skills, projects or numbers; use [X] where a number would strengthen a bullet; start every bullet with a strong action verb; if a job description is given, tailor the wording to it without adding facts. ${guide[role] ?? ""} Return ONLY JSON: {"resume": string}. The resume string uses this format: "# Full Name" first, then one contact line, then "## Section" headings with "- " bullets (Education and Skills can be plain lines).\n\nDETAILS:\n${String(details ?? "").slice(0, 8000)}\n\nJOB DESCRIPTION:\n${J}`
      : `You are a strict but kind resume coach. Return ONLY JSON: {"summary": string, "strengths": [string], "rewrites": [{"original": string, "improved": string}]}. Give 3-5 rewrites of the weakest bullets using an action verb and impact. Never invent facts; use [X] placeholders for unknown numbers.\n\nRESUME:\n${R}\n\nJOB DESCRIPTION:\n${J}`;
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5", max_tokens: mode === "build" || mode === "create" ? 3000 : 1500, messages: [{ role: "user", content: prompt }] }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message ?? "Anthropic API error");
    const t: string = j.content[0].text;
    return json(JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)));
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
