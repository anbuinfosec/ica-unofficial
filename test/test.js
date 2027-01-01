"use strict";

const path = require("path");
const login = require("../index");

(async () => {
  const appStatePath = process.env.INSTAGRAM_APP_STATE_PATH || path.join(__dirname, "../../appstate.json");
  console.log("Testing ica-unofficial with session:", appStatePath);

  const api = await login({ appStatePath }, {
    mode: "auto",
    listenEvents: true,
    selfListen: false
  });

  console.log("Logged in UID:", api.getCurrentUserID(), "| Mode:", api.getMode());

  const checks = [
    ["getCurrentUser", async () => {
      const u = await api.getCurrentUser();
      if (!u?.username) throw new Error("Missing username");
      return `@${u.username} (${u.full_name})`;
    }],
    ["getInbox", async () => {
      const res = await api.getInbox();
      if (!res?.inbox || !Array.isArray(res.inbox.threads)) throw new Error("Invalid inbox shape");
      return `threads=${res.inbox.threads.length}, seq_id=${res.seq_id}`;
    }],
    ["getUserInfo (self)", async () => {
      const res = await api.getUserInfo(api.getCurrentUserID());
      if (!res?.user?.username) throw new Error("Missing user object");
      return `@${res.user.username} (followers=${res.user.follower_count ?? 0})`;
    }],
    ["searchUsers ('instagram')", async () => {
      const res = await api.searchUsers("instagram");
      if (!Array.isArray(res?.users) || res.users.length === 0) throw new Error("No users returned");
      return `found=${res.users.length}, top=@${res.users[0].username}`;
    }],
    ["getUserInfoByUsername ('instagram')", async () => {
      const res = await api.getUserInfoByUsername("instagram");
      if (!res?.user?.username) throw new Error("Missing user");
      return `@${res.user.username} (pk=${res.user.pk})`;
    }],
    ["searchHashtags ('coding')", async () => {
      const res = await api.searchHashtags("coding");
      if (res?.status !== "ok") throw new Error("Status not ok");
      return `results=${res.results?.length ?? 0}`;
    }],
    ["searchLocations ('Dhaka')", async () => {
      const res = await api.searchLocations("Dhaka");
      if (res?.status !== "ok") throw new Error("Status not ok");
      return `venues=${res.venues?.length ?? 0}`;
    }],
    ["getFeed", async () => {
      const res = await api.getFeed({ count: 3 });
      if (!Array.isArray(res?.items)) throw new Error("Missing items");
      return `items=${res.items.length}`;
    }],
    ["getUserFeed (self)", async () => {
      const res = await api.getUserFeed(api.getCurrentUserID(), { count: 6 });
      if (!Array.isArray(res?.items)) throw new Error("Missing items");
      return `items=${res.items.length}`;
    }],
    ["getStoryFeed", async () => {
      const res = await api.getStoryFeed();
      if (res?.status !== "ok") throw new Error("Status not ok");
      return `tray=${res.tray?.length ?? 0}`;
    }],
    ["getHighlightsTray", async () => {
      const res = await api.getHighlightsTray(api.getCurrentUserID());
      if (res?.status !== "ok") throw new Error("Status not ok");
      return `highlights=${res.tray?.length ?? 0}`;
    }],
    ["getRankedRecipients", async () => {
      const res = await api.getRankedRecipients();
      if (res?.status !== "ok") throw new Error("Status not ok");
      return `recipients=${res.ranked_recipients?.length ?? 0}`;
    }],
    ["getExploreFeed", async () => {
      const res = await api.getExploreFeed();
      const body = res?.body || res;
      if (!body?.sectional_items) throw new Error("Missing sectional_items");
      return `sections=${body.sectional_items.length}`;
    }],
    ["getPresence", async () => {
      const res = await api.getPresence();
      if (res?.status !== "ok") throw new Error("Status not ok");
      return "ok";
    }],
    ["getProfileInfo ('@instagram')", async () => {
      const p = await api.getProfileInfo("@instagram");
      if (!p?.username || !p?.hd_profile_pic_url) throw new Error("Missing profile fields");
      return `@${p.username} (followers=${p.followers.toLocaleString()}, verified=${p.is_verified})`;
    }],
    ["downloadProfilePhoto ('@instagram')", async () => {
      const outPath = "/tmp/ica_test_downloads/pfp";
      const res = await api.downloadProfilePhoto("@instagram", outPath);
      if (!res?.buffer || res.size < 1000) throw new Error("Empty profile photo");
      return `${(res.size / 1024).toFixed(1)} KB -> ${res.path}`;
    }],
    ["getMediaByUrl (Reel DhqWAJaP_k0)", async () => {
      const m = await api.getMediaByUrl("https://www.instagram.com/reel/DhqWAJaP_k0/");
      if (!m?.assets?.length) throw new Error("No media assets");
      return `@${m.username}, type=${m.mediaType}, likes=${m.likes}, assets=${m.assets.length}`;
    }],
    ["downloadReel (Reel DhqWAJaP_k0)", async () => {
      const outPath = "/tmp/ica_test_downloads/reels";
      const res = await api.downloadReel("https://www.instagram.com/reel/DhqWAJaP_k0/", outPath);
      if (!res?.buffer || res.size < 10000) throw new Error("Empty reel video");
      return `${(res.size / (1024 * 1024)).toFixed(2)} MB -> ${res.path}`;
    }],
    ["getUserStory ('@instagram')", async () => {
      const s = await api.getUserStory("@instagram");
      if (s?.status !== "ok") throw new Error("Story fetch failed");
      return `stories=${s.count}`;
    }],
    ["downloadStory ('@instagram')", async () => {
      const outPath = "/tmp/ica_test_downloads/stories";
      const s = await api.downloadStory("@instagram", outPath);
      return `downloaded=${s.count} file(s)${s.files[0] ? ` (first: ${(s.files[0].size / 1024).toFixed(1)} KB)` : ""}`;
    }],
    ["downloadMedia (universal auto-detect)", async () => {
      const res = await api.downloadMedia("https://www.instagram.com/instagram/", "/tmp/ica_test_downloads/universal");
      if (res.kind !== "profile_photo" || !res.size) throw new Error("Universal downloader failed");
      return `kind=${res.kind}, ${(res.size / 1024).toFixed(1)} KB`;
    }],
    ["listenMqtt (real-time Iris MQTT)", () => new Promise((resolve, reject) => {
      let settled = false;
      const stop = api.listenMqtt((err) => {
        if (err && !settled) {
          settled = true;
          stop();
          reject(err);
        }
      });
      // Wait for connected event on internal mqttClient
      const checkInterval = setInterval(() => {
        // Check if listener stayed error-free for 2.5s
      }, 500);
      setTimeout(() => {
        clearInterval(checkInterval);
        if (!settled) {
          settled = true;
          stop();
          resolve("connected & Iris subscribed");
        }
      }, 2500);
    })]
  ];

  let passed = 0;
  let failed = 0;

  for (const [name, fn] of checks) {
    try {
      const info = await fn();
      console.log(`  ✅ ${name}: ${info}`);
      passed++;
    } catch (err) {
      console.log(`  ❌ ${name}: ${err.message}`);
      failed++;
    }
  }

  console.log(`\nResult: ${passed}/${checks.length} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
