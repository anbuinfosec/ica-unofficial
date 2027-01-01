"use strict";

const axios = require("axios");
const fs = require("fs");
const path = require("path");

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * Convert an Instagram shortcode (e.g. "DhqWAJaP_k0") into its numeric media ID.
 */
function shortcodeToMediaId(shortcode) {
  const clean = String(shortcode || "").trim();
  if (!clean) throw new Error("Shortcode is required");
  let id = 0n;
  for (const ch of clean) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid shortcode character: ${ch}`);
    id = id * 64n + BigInt(idx);
  }
  return id.toString();
}

/**
 * Resolve Instagram /share/... or instagr.am redirect URLs to their canonical URL.
 */
async function resolveInstagramUrl(input) {
  let current = String(input || "").trim();
  if (!current) return current;

  if (/instagram\.com\/share\//i.test(current) || /instagr\.am\//i.test(current)) {
    for (let hop = 0; hop < 5; hop++) {
      try {
        const res = await axios.get(current, {
          maxRedirects: 0,
          timeout: 15000,
          validateStatus: () => true,
          headers: {
            "User-Agent": "curl/8.0",
            "Accept": "*/*"
          }
        });
        const loc = res.headers?.location;
        if (loc && loc !== current) {
          current = loc.startsWith("http") ? loc : `https://www.instagram.com${loc}`;
          if (!/instagram\.com\/share\//i.test(current) && !/instagr\.am\//i.test(current)) {
            return current;
          }
          continue;
        }
        break;
      } catch {
        break;
      }
    }
  }
  return current;
}

/**
 * Parse any Instagram URL or identifier into a typed target object.
 */
function parseInstagramUrl(input) {
  const raw = String(input || "").trim();
  if (!raw) throw new Error("URL or identifier is required");

  // Highlight URL: /stories/highlights/<id>/
  const highlightMatch = raw.match(/instagram\.com\/stories\/highlights\/(\d+)/i);
  if (highlightMatch) {
    return { type: "highlight", highlightId: `highlight:${highlightMatch[1]}`, rawId: highlightMatch[1] };
  }

  // Story URL: /stories/<username>/<storyId?>/
  const storyMatch = raw.match(/instagram\.com\/stories\/([^/?#]+)(?:\/(\d+))?/i);
  if (storyMatch && storyMatch[1] !== "highlights") {
    return { type: "story", username: storyMatch[1], storyId: storyMatch[2] || null };
  }

  // Reel URL: /reel/<code>/ or /reels/<code>/ or /<user>/reel/<code>/ (exclude /share/reel/)
  const reelMatch = raw.match(/instagram\.com\/(?!share\/)(?:[^/?#]+\/)?reels?\/([A-Za-z0-9_-]+)/i);
  if (reelMatch) {
    return { type: "reel", shortcode: reelMatch[1], mediaId: shortcodeToMediaId(reelMatch[1]) };
  }

  // Post / TV URL: /p/<code>/ or /tv/<code>/ or /<user>/p/<code>/ (exclude /share/p/)
  const postMatch = raw.match(/instagram\.com\/(?!share\/)(?:[^/?#]+\/)?(?:p|tv)\/([A-Za-z0-9_-]+)/i);
  if (postMatch) {
    return { type: "post", shortcode: postMatch[1], mediaId: shortcodeToMediaId(postMatch[1]) };
  }

  // Profile URL: instagram.com/<username>/
  const profileMatch = raw.match(/instagram\.com\/([A-Za-z0-9._]+)\/?(?:\?.*)?$/i);
  if (profileMatch && !["explore", "direct", "accounts", "stories", "reels", "p", "share"].includes(profileMatch[1].toLowerCase())) {
    return { type: "profile", username: profileMatch[1] };
  }

  // Highlight ID directly
  if (raw.startsWith("highlight:")) {
    return { type: "highlight", highlightId: raw, rawId: raw.replace("highlight:", "") };
  }

  // Numeric media or user ID
  if (/^\d+$/.test(raw)) {
    return { type: "id", id: raw };
  }

  // Explicit @username
  if (raw.startsWith("@")) {
    return { type: "profile", username: raw.slice(1) };
  }

  // Bare shortcode (Instagram shortcodes contain uppercase letters; all-lowercase strings like "anbuinfosec" are usernames)
  if (/^[A-Za-z0-9_-]{8,15}$/.test(raw) && /[A-Z]/.test(raw)) {
    return { type: "shortcode", shortcode: raw, mediaId: shortcodeToMediaId(raw) };
  }

  // Default: username
  return { type: "profile", username: raw };
}

/**
 * Extract best-quality video/photo download URLs from an Instagram media item (supports carousels).
 */
function extractMediaAssets(item) {
  if (!item) return [];
  const assets = [];

  const pickBestVideo = (vlist) => {
    if (!Array.isArray(vlist) || vlist.length === 0) return null;
    const sorted = [...vlist].sort((a, b) => ((b.width || 0) * (b.height || 0)) - ((a.width || 0) * (a.height || 0)));
    return sorted[0]?.url || null;
  };

  const pickBestImage = (imgObj) => {
    const candidates = imgObj?.candidates || [];
    if (!Array.isArray(candidates) || candidates.length === 0) return null;
    const sorted = [...candidates].sort((a, b) => ((b.width || 0) * (b.height || 0)) - ((a.width || 0) * (a.height || 0)));
    return sorted[0]?.url || null;
  };

  // Carousel post
  if (Array.isArray(item.carousel_media) && item.carousel_media.length > 0) {
    item.carousel_media.forEach((slide, idx) => {
      const videoUrl = pickBestVideo(slide.video_versions);
      const imageUrl = pickBestImage(slide.image_versions2);
      assets.push({
        index: idx,
        id: String(slide.pk || slide.id || `${item.pk}_${idx}`),
        type: videoUrl ? "video" : "photo",
        ext: videoUrl ? "mp4" : "jpg",
        url: videoUrl || imageUrl,
        thumbnailUrl: imageUrl
      });
    });
    return assets.filter(a => a.url);
  }

  // Single video / reel / photo
  const videoUrl = pickBestVideo(item.video_versions);
  const imageUrl = pickBestImage(item.image_versions2);
  if (videoUrl || imageUrl) {
    assets.push({
      index: 0,
      id: String(item.pk || item.id || Date.now()),
      type: videoUrl ? "video" : "photo",
      ext: videoUrl ? "mp4" : "jpg",
      url: videoUrl || imageUrl,
      thumbnailUrl: imageUrl
    });
  }

  return assets;
}

/**
 * Download a media URL into a Buffer and optionally save to disk.
 */
async function downloadFile(url, outputPath = null) {
  if (!url) throw new Error("Download URL is required");

  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 60000,
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Referer": "https://www.instagram.com/"
    }
  });

  const buffer = Buffer.from(res.data);
  let savedPath = null;

  if (outputPath) {
    const absPath = path.resolve(outputPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, buffer);
    savedPath = absPath;
  }

  return {
    buffer,
    size: buffer.length,
    contentType: res.headers?.["content-type"] || "application/octet-stream",
    path: savedPath
  };
}

module.exports = {
  shortcodeToMediaId,
  resolveInstagramUrl,
  parseInstagramUrl,
  extractMediaAssets,
  downloadFile
};
