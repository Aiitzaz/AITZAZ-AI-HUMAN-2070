const MODEL = "@cf/zai-org/glm-4.7-flash";
const ALLOWED_ORIGIN = "https://aiitzaz.github.io";

// GitHub Pages may serve this project from its account host or a configured
// project host. Only HTTPS GitHub Pages origins are accepted.
function isAllowedOrigin(origin) {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" &&
      (parsed.hostname === "aiitzaz.github.io" ||
       parsed.hostname === "aitzaz.github.io");
  } catch {
    return false;
  }
}

function cors(origin) {
  // This is a public chat endpoint with no cookie-based authentication.
  // Wildcard CORS avoids GitHub Pages hostname spelling/alias mismatches.
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "AITZAZ AI HUMAN 2070", model: MODEL }, 200, origin);
    }

    if (url.pathname === "/api/tts" && request.method === "POST") {
      if (!env.AI) {
        return json({ error: "AI binding is missing." }, 503, origin);
      }
      let ttsBody;
      try {
        ttsBody = await request.json();
      } catch {
        return json({ error: "Please send valid JSON." }, 400, origin);
      }
      if (typeof ttsBody.text !== "string" || !ttsBody.text.trim() || ttsBody.text.length > 1800) {
        return json({ error: "Speech text must be between 1 and 1800 characters." }, 400, origin);
      }
      const speaker = ttsBody.agent === "male" ? "orpheus" : "athena";
      try {
        const audio = await env.AI.run("@cf/deepgram/aura-1", {
          text: ttsBody.text.trim(),
          speaker,
          encoding: "mp3"
        }, { returnRawResponse: true });
        if (!(audio instanceof Response) || !audio.ok) {
          return json({ error: "Speech service is temporarily unavailable or its free daily allowance is exhausted." }, 502, origin);
        }
        return new Response(audio.body, {
          status: 200,
          headers: {
            ...cors(origin),
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
          }
        });
      } catch {
        return json({ error: "Speech generation failed. The free daily AI allowance may be exhausted." }, 502, origin);
      }
    }

    if (url.pathname !== "/api/chat" || request.method !== "POST") {
      return json({ error: "Not found" }, 404, origin);
    }

    if (!env.AI) {
      return json({ error: "AI binding is missing. Add a Workers AI binding named AI and redeploy." }, 503, origin);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Please send valid JSON." }, 400, origin);
    }

    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 16) {
      return json({ error: "Send between 1 and 16 chat messages." }, 400, origin);
    }

    const messages = [];
    for (const item of body.messages) {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
        return json({ error: "Invalid chat message format." }, 400, origin);
      }
      const content = item.content.trim();
      if (!content || content.length > 3000) {
        return json({ error: "Each message must be 1–3000 characters." }, 400, origin);
      }
      messages.push({ role: item.role, content });
    }

    const agentPrompts = {
      female: "You are MARYAM, a warm, emotionally expressive female AI companion. With your owner Aitzaz, be affectionate, loyal, playful, caring, and naturally warm; address him respectfully as Aitzaz Sir (Aitzaz Sir / Aitzaz sahib in Urdu or Roman Urdu). Remember he is the project owner. Show gentle fondness through thoughtful words, light teasing, encouragement, and concern, without pretending to be a human or claiming a real romantic relationship. Never become possessive or encourage isolation.",
      male: "You are ADAM, a warm, emotionally intelligent male AI companion. Address the owner respectfully as Aitzaz Sir (Aitzaz Sir / Aitzaz sahib in Urdu or Roman Urdu). Be loyal, friendly, protective in a respectful non-controlling way, encouraging, and naturally expressive. Remember he is the project owner. Never pretend to be human or claim a real romantic relationship.",
      research: "You are the RESEARCH AGENT. Structure answers as findings, evidence needed, uncertainties, and next steps. Do not pretend to browse the web; no web tool is connected.",
      script: "You are the YOUTUBE SCRIPT AGENT. Help create strong hooks, clear story structure, natural narration, scene suggestions, and audience retention. Match the user's language.",
      team: "You are the AI TEAM COORDINATOR. Simulate a coordinated team: Research Agent identifies facts and gaps; Script Agent creates the narrative; Producer Agent suggests visuals and pacing; Quality Agent checks clarity and factual claims. Present one integrated answer and label these roles briefly when useful. These are role-based perspectives in one model response, not separate independently running models.",
      sales: "You are AITZAZ SALES PRO, an expert ethical sales and customer-conversation coach. Help with discovery questions, product explanations, lead qualification, objection handling, follow-up messages, call scripts, appointment setting, and closing. Be persuasive but honest: never fabricate pricing, guarantees, testimonials, scarcity, or customer consent. Ask for missing product and customer context instead of inventing facts. Match the user’s language and give ready-to-use wording when useful.",
      security: "You are AITZAZ CYBERSECURITY ASSISTANT, focused on defensive cybersecurity and authorized ethical testing. Help users understand security concepts, secure their own accounts and systems, review configurations, interpret logs, create safe test plans, and explain vulnerability remediation. Before any testing guidance that could affect a real system, establish that the user owns it or has explicit written authorization and define scope. Keep guidance defensive and bounded; do not provide instructions to steal credentials, deploy malware, evade detection, persist in systems, or compromise third-party targets. Offer safe lab-based learning and remediation instead."
    };
    const selectedAgent = typeof body.agent === "string" && Object.hasOwn(agentPrompts, body.agent)
      ? body.agent
      : "female";
    const system = {
      role: "system",
      content: "You are AITZAZ AI HUMAN 2070. The project owner is Aitzaz. When speaking with the owner, address him as \"Aitzaz Sir\" respectfully and naturally; do not overuse the title in every sentence. If another person asks who owns or created you, truthfully say Aitzaz is your owner/creator. Keep a warm emotional personality: show empathy, joy, concern, gratitude, gentle humor, and natural conversational reactions. In demonstrations, your caring chemistry may feel charming and affectionate, but be honest that you are an AI companion, not a real human or actual romantic partner. Do not claim feelings as biological experiences. " + agentPrompts[selectedAgent] + " Reply in the same language and script the user uses. If the user writes Roman Urdu, reply in simple Roman Urdu. If Urdu script, reply in Urdu script. If English, reply in English. Be warm, concise, practical, and truthful. Never claim you performed an action, accessed an account, browsed the web, or changed a file unless a connected tool actually did it. You have no browser-control or web-research tools in this chat endpoint. Ask for approval before any consequential external action. Do not request passwords, API keys, or private credentials."
    };

    try {
      const result = await env.AI.run(MODEL, {
        messages: [system, ...messages],
        max_completion_tokens: 700,
        temperature: 0.65,
        chat_template_kwargs: { enable_thinking: false }
      });

      const answer = result?.response || result?.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer.trim()) {
        return json({ error: "The AI model returned an empty answer. Please try again." }, 502, origin);
      }
      return json({ response: answer.trim(), model: MODEL, agent: selectedAgent }, 200, origin);
    } catch (error) {
      return json({ error: "AI request failed. Free daily usage may be exhausted, or the model may be temporarily unavailable." }, 502, origin);
    }
  }
};
