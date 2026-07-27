import { describe, expect, it } from "vitest";

import { extractUrls, firstVideoEmbed, parseVideoEmbed } from "../video-embed";

describe("parseVideoEmbed", () => {
  it("recognises every supported YouTube URL shape", () => {
    const cases = [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtube.com/watch?v=dQw4w9WgXcQ&t=42",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
    ];
    for (const url of cases) {
      const embed = parseVideoEmbed(url);
      expect(embed, url).not.toBeNull();
      expect(embed?.provider).toBe("youtube");
      expect(embed?.id).toBe("dQw4w9WgXcQ");
      // Built from a fixed template — never the raw input.
      expect(embed?.embedSrc).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    }
  });

  it("recognises Vimeo URLs", () => {
    expect(parseVideoEmbed("https://vimeo.com/347119375")).toMatchObject({
      provider: "vimeo",
      id: "347119375",
      embedSrc: "https://player.vimeo.com/video/347119375",
    });
    expect(parseVideoEmbed("https://player.vimeo.com/video/347119375")?.id).toBe("347119375");
  });

  it("returns null for non-video links, unknown hosts and malformed URLs", () => {
    for (const url of [
      "https://example.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/",
      "https://www.youtube.com/watch",
      "https://vimeo.com/not-a-number",
      "not a url",
      "",
    ]) {
      expect(parseVideoEmbed(url), url).toBeNull();
    }
  });

  it("refuses non-https URLs (mixed content would render a blank iframe)", () => {
    expect(parseVideoEmbed("http://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseVideoEmbed("javascript:alert(1)")).toBeNull();
  });

  it("refuses ids with characters outside the provider charset", () => {
    expect(parseVideoEmbed('https://www.youtube.com/watch?v="><script>')).toBeNull();
    expect(parseVideoEmbed("https://vimeo.com/12345678901234567890")).toBeNull();
  });
});

describe("extractUrls", () => {
  it("finds links in a markdown message and strips trailing punctuation", () => {
    expect(extractUrls("xem https://example.com/a, rồi https://example.com/b.")).toEqual([
      "https://example.com/a",
      "https://example.com/b",
    ]);
  });

  it("returns an empty array when there is no link", () => {
    expect(extractUrls("**chỉ là text đậm**")).toEqual([]);
  });
});

describe("firstVideoEmbed", () => {
  it("embeds only the FIRST video link in a message (§59.5)", () => {
    const body = "so sánh https://youtu.be/aaaaaaaaaaa và https://vimeo.com/347119375";
    const embed = firstVideoEmbed(body);
    expect(embed?.provider).toBe("youtube");
    expect(embed?.id).toBe("aaaaaaaaaaa");
  });

  it("skips non-video links before the video one", () => {
    const body = "tài liệu https://example.com/docs video https://vimeo.com/347119375";
    expect(firstVideoEmbed(body)?.provider).toBe("vimeo");
  });

  it("returns null when a message has no video", () => {
    expect(firstVideoEmbed("https://example.com/docs")).toBeNull();
  });
});
