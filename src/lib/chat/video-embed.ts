// Nhúng video trong tin nhắn nhóm (docs/DESIGN.md §59.5) — pure parser.
//
// Scope on purpose: YouTube + Vimeo only, and the embed src is built from a
// hardcoded template + an id we validated character-by-character. We never
// pass a user string through into an `<iframe src>` — that would let a message
// author frame any URL (phishing UI inside our own page).

export interface VideoEmbed {
  provider: "youtube" | "vimeo";
  /** Video id, already validated against a strict charset. */
  id: string;
  /** Ready-to-use `<iframe src>` — built from a fixed template, never from raw input. */
  embedSrc: string;
  /** Original URL, for the "open in new tab" fallback link. */
  url: string;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;
const VIMEO_ID = /^[0-9]{6,12}$/;

/**
 * Recognises: `youtube.com/watch?v=<id>`, `youtu.be/<id>`,
 * `youtube.com/shorts/<id>`, `youtube.com/embed/<id>`, `vimeo.com/<id>`
 * (incl. `player.vimeo.com/video/<id>`). Anything else -> `null`.
 */
export function parseVideoEmbed(rawUrl: string): VideoEmbed | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  // No `javascript:`/`data:` — and no plain `http:` either: an http iframe on
  // an https page is blocked as mixed content anyway, so it would render as a
  // silent blank box.
  if (url.protocol !== "https:") return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") {
    const id = segments[0];
    return id && YOUTUBE_ID.test(id) ? youtube(id, rawUrl) : null;
  }

  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    if (segments[0] === "watch") {
      const id = url.searchParams.get("v");
      return id && YOUTUBE_ID.test(id) ? youtube(id, rawUrl) : null;
    }
    if ((segments[0] === "shorts" || segments[0] === "embed" || segments[0] === "live") && segments[1]) {
      return YOUTUBE_ID.test(segments[1]) ? youtube(segments[1], rawUrl) : null;
    }
    return null;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    // `vimeo.com/123456789` and `player.vimeo.com/video/123456789`
    const id = segments[0] === "video" ? segments[1] : segments[0];
    return id && VIMEO_ID.test(id) ? vimeo(id, rawUrl) : null;
  }

  return null;
}

function youtube(id: string, url: string): VideoEmbed {
  // `youtube-nocookie.com` — no tracking cookie unless the learner actually
  // presses play.
  return { provider: "youtube", id, embedSrc: `https://www.youtube-nocookie.com/embed/${id}`, url };
}

function vimeo(id: string, url: string): VideoEmbed {
  return { provider: "vimeo", id, embedSrc: `https://player.vimeo.com/video/${id}`, url };
}

/** URLs found in a plain-text/markdown message body, in order of appearance. */
export function extractUrls(body: string): string[] {
  const matches = body.match(/https?:\/\/[^\s<>()[\]"']+/g);
  return matches ? matches.map((m) => m.replace(/[.,;:!?]+$/, "")) : [];
}

/**
 * The ONE video to embed for a message (§59.5): the first recognised video
 * link. Ten video links in one message would mean ten iframes and a dead page,
 * so the rest stay ordinary links.
 */
export function firstVideoEmbed(body: string): VideoEmbed | null {
  for (const url of extractUrls(body)) {
    const embed = parseVideoEmbed(url);
    if (embed) return embed;
  }
  return null;
}
