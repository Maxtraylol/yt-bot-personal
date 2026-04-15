const YOUTUBE_SEARCH_ENDPOINT = "https://www.googleapis.com/youtube/v3/search";
const YOUTUBE_VIDEO_BASE_URL = "https://www.youtube.com/watch?v=";

function pickThumbnail(thumbnails = {}) {
  return (
    thumbnails.high?.url ||
    thumbnails.medium?.url ||
    thumbnails.default?.url ||
    null
  );
}

async function searchYouTube(query, maxResults = 10) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    throw new Error("YOUTUBE_API_KEY is not configured.");
  }

  const url = new URL(YOUTUBE_SEARCH_ENDPOINT);
  url.searchParams.set("part", "snippet");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", String(maxResults));
  url.searchParams.set("key", apiKey);
  url.searchParams.set("safeSearch", "moderate");

  const response = await fetch(url.toString());
  const payload = await response.json();

  if (!response.ok) {
    const reason = payload?.error?.errors?.[0]?.reason;
    const message =
      payload?.error?.message || "YouTube API request failed unexpectedly.";

    if (reason === "keyInvalid" || reason === "accessNotConfigured") {
      throw new Error(
        "YouTube API key is invalid or YouTube Data API v3 is not enabled.",
      );
    }
    throw new Error(`YouTube API error: ${message}`);
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    return [];
  }

  return payload.items
    .map((item) => {
      const videoId = item?.id?.videoId;
      if (!videoId) return null;

      return {
        title: item?.snippet?.title || "Untitled video",
        channelName: item?.snippet?.channelTitle || "Unknown channel",
        url: `${YOUTUBE_VIDEO_BASE_URL}${videoId}`,
        thumbnail: pickThumbnail(item?.snippet?.thumbnails),
      };
    })
    .filter(Boolean);
}

module.exports = {
  searchYouTube,
};
