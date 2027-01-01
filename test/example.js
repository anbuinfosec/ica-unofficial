/**
 * ICA-Unofficial Example Usage
 * Demonstrates all major features like fca-unofficial
 */

const login = require("../index");
const fs = require("fs");

// Configuration
const CONFIG = {
    USERNAME: process.env.IG_USERNAME || "your_username",
    PASSWORD: process.env.IG_PASSWORD || "your_password",
    SESSION_FILE: "appstate.json"
};

/**
 * Example 1: Basic Login with Username & Password
 */
async function example1_BasicLogin() {
    console.log("\n=== Example 1: Basic Login ===");
    
    const api = await login({
        username: CONFIG.USERNAME,
        password: CONFIG.PASSWORD
    });
    
    console.log("✓ Logged in as:", api.getCurrentUserID());
    
    // Save session for future use
    fs.writeFileSync(CONFIG.SESSION_FILE, JSON.stringify(api.getAppState()));
    console.log("✓ Session saved to", CONFIG.SESSION_FILE);
    
    return api;
}

/**
 * Example 2: Login with Saved Session (Recommended)
 */
async function example2_SessionLogin() {
    console.log("\n=== Example 2: Session Login ===");
    
    if (!fs.existsSync(CONFIG.SESSION_FILE)) {
        throw new Error("Session file not found. Run example1 first.");
    }
    
    const appState = JSON.parse(fs.readFileSync(CONFIG.SESSION_FILE, 'utf8'));
    
    const api = await login({
        appState: appState
    });
    
    console.log("✓ Logged in from saved session");
    console.log("✓ User ID:", api.getCurrentUserID());
    
    return api;
}

/**
 * Example 3: Send Messages
 */
async function example3_SendMessages(api) {
    console.log("\n=== Example 3: Send Messages ===");
    
    const threadID = "THREAD_ID_HERE"; // Replace with actual thread ID
    
    // Simple text message
    await api.sendMessage("Hello from ICA-Unofficial! 👋", threadID);
    console.log("✓ Sent text message");
    
    // Message with object
    await api.sendMessage({
        body: "This is a test message",
    }, threadID);
    console.log("✓ Sent message object");
    
    // Using callback style
    api.sendMessage("Callback style message", threadID, (err, info) => {
        if (err) return console.error(err);
        console.log("✓ Sent via callback, message ID:", info.messageID);
    });
}

/**
 * Example 4: Listen for Messages (fb-chat-api style)
 */
async function example4_ListenMessages(api) {
    console.log("\n=== Example 4: Listen for Messages ===");
    console.log("Listening for incoming messages...");
    
    const stopListening = api.listen((err, event) => {
        if (err) return console.error(err);
        
        console.log("\n📨 New message!");
        console.log("From:", event.senderID);
        console.log("Thread:", event.threadID);
        console.log("Message:", event.body);
        console.log("Type:", event.type);
        
        // Echo messages back
        if (event.body && event.body !== "stop") {
            api.sendMessage(`You said: ${event.body}`, event.threadID);
        }
        
        // Stop listening on "stop" command
        if (event.body === "stop") {
            stopListening();
            console.log("✓ Stopped listening");
        }
    });
    
    // Auto-stop after 60 seconds for demo
    setTimeout(() => {
        stopListening();
        console.log("✓ Auto-stopped after 60 seconds");
    }, 60000);
}

/**
 * Example 5: Get Inbox & Thread Info
 */
async function example5_GetInbox(api) {
    console.log("\n=== Example 5: Get Inbox ===");
    
    const inbox = await api.getInbox();
    
    console.log("✓ You have", inbox.inbox.threads.length, "conversations");
    
    // Show first 5 threads
    inbox.inbox.threads.slice(0, 5).forEach((thread, i) => {
        console.log(`\n${i + 1}. Thread ID: ${thread.thread_id}`);
        console.log(`   Title: ${thread.thread_title || "No title"}`);
        console.log(`   Type: ${thread.thread_type}`);
        console.log(`   Last message: ${thread.items[0]?.text || "No text"}`);
    });
}

/**
 * Example 6: Send Typing Indicator
 */
async function example6_TypingIndicator(api) {
    console.log("\n=== Example 6: Typing Indicator ===");
    
    const threadID = "THREAD_ID_HERE";
    
    // Show typing
    await api.sendTypingIndicator(threadID);
    console.log("✓ Typing indicator shown");
    
    // Wait 2 seconds
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Send message
    await api.sendMessage("Done typing!", threadID);
    console.log("✓ Message sent");
}

/**
 * Example 7: Mark as Read
 */
async function example7_MarkAsRead(api) {
    console.log("\n=== Example 7: Mark as Read ===");
    
    const threadID = "THREAD_ID_HERE";
    
    await api.markAsRead(threadID);
    console.log("✓ Thread marked as read");
}

/**
 * Example 8: Get User Info
 */
async function example8_GetUserInfo(api) {
    console.log("\n=== Example 8: Get User Info ===");
    
    const userInfo = await api.getUserInfo("instagram");
    
    console.log("✓ User Info:");
    console.log("   Username:", userInfo.username);
    console.log("   Full Name:", userInfo.full_name);
    console.log("   Biography:", userInfo.biography);
    console.log("   Followers:", userInfo.follower_count);
    console.log("   Following:", userInfo.following_count);
    console.log("   Posts:", userInfo.media_count);
}

/**
 * Example 9: Follow/Unfollow User
 */
async function example9_FollowUser(api) {
    console.log("\n=== Example 9: Follow/Unfollow User ===");
    
    const username = "instagram";
    
    // Follow
    await api.followUser(username);
    console.log("✓ Followed @" + username);
    
    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Unfollow
    await api.unfollowUser(username);
    console.log("✓ Unfollowed @" + username);
}

/**
 * Example 10: Search Users
 */
async function example10_SearchUsers(api) {
    console.log("\n=== Example 10: Search Users ===");
    
    const results = await api.searchUsers("instagram");
    
    console.log("✓ Search results:");
    results.users.slice(0, 5).forEach((user, i) => {
        console.log(`   ${i + 1}. @${user.username} - ${user.full_name}`);
    });
}

/**
 * Example 11: Create Group Thread
 */
async function example11_CreateGroup(api) {
    console.log("\n=== Example 11: Create Group Thread ===");
    
    const userIDs = ["USER_ID_1", "USER_ID_2"]; // Replace with actual IDs
    
    const thread = await api.createGroupThread(userIDs);
    console.log("✓ Group created, thread ID:", thread.thread_id);
    
    // Send welcome message
    await api.sendMessage("Welcome to the group! 🎉", thread.thread_id);
    console.log("✓ Welcome message sent");
}

/**
 * Example 12: Upload Photo (Story)
 */
async function example12_UploadStory(api) {
    console.log("\n=== Example 12: Upload Story ===");
    
    const photoPath = "./test-photo.jpg"; // Replace with actual photo
    
    if (!fs.existsSync(photoPath)) {
        console.log("⚠️  Photo not found, skipping");
        return;
    }
    
    const result = await api.uploadStory({
        photo: fs.createReadStream(photoPath)
    });
    
    console.log("✓ Story uploaded!");
    console.log("   Media ID:", result.media.id);
}

/**
 * Example 13: Like Media
 */
async function example13_LikeMedia(api) {
    console.log("\n=== Example 13: Like Media ===");
    
    const mediaID = "MEDIA_ID_HERE"; // Replace with actual media ID
    
    await api.likeMedia(mediaID);
    console.log("✓ Media liked");
    
    // Unlike
    await api.unlikeMedia(mediaID);
    console.log("✓ Media unliked");
}

/**
 * Example 14: Comment on Media
 */
async function example14_CommentMedia(api) {
    console.log("\n=== Example 14: Comment on Media ===");
    
    const mediaID = "MEDIA_ID_HERE";
    const comment = "Great post! 👍";
    
    await api.commentOnMedia(mediaID, comment);
    console.log("✓ Comment posted");
}

/**
 * Example 15: Get User Feed
 */
async function example15_GetUserFeed(api) {
    console.log("\n=== Example 15: Get User Feed ===");
    
    const feed = await api.getUserFeed("instagram");
    
    console.log("✓ Recent posts:");
    feed.items.slice(0, 3).forEach((post, i) => {
        console.log(`   ${i + 1}. ${post.caption?.text?.substring(0, 50) || "No caption"}`);
        console.log(`      Likes: ${post.like_count}, Comments: ${post.comment_count}`);
    });
}

/**
 * Example 16: Bot with Commands
 */
async function example16_BotWithCommands(api) {
    console.log("\n=== Example 16: Command Bot ===");
    console.log("Bot running with commands: /help, /info, /echo");
    
    api.listen((err, event) => {
        if (err) return console.error(err);
        
        const msg = event.body?.toLowerCase() || "";
        
        // /help command
        if (msg === "/help") {
            api.sendMessage(
                "🤖 Available Commands:\n" +
                "/help - Show this message\n" +
                "/info - Get your user info\n" +
                "/echo [text] - Echo back text\n" +
                "/time - Get current time",
                event.threadID
            );
        }
        // /info command
        else if (msg === "/info") {
            api.getUserInfo(event.senderID).then(user => {
                api.sendMessage(
                    `👤 User Info:\n` +
                    `Username: @${user.username}\n` +
                    `Name: ${user.full_name}\n` +
                    `Followers: ${user.follower_count}\n` +
                    `Following: ${user.following_count}`,
                    event.threadID
                );
            });
        }
        // /echo command
        else if (msg.startsWith("/echo ")) {
            const text = event.body.substring(6);
            api.sendMessage(`🔊 ${text}`, event.threadID);
        }
        // /time command
        else if (msg === "/time") {
            api.sendMessage(`🕐 ${new Date().toLocaleString()}`, event.threadID);
        }
    });
}

/**
 * Main Demo Function
 */
async function main() {
    console.log("╔════════════════════════════════════════╗");
    console.log("║   ICA-Unofficial Example Usage        ║");
    console.log("║   Instagram Chat API Demo              ║");
    console.log("╚════════════════════════════════════════╝");
    
    try {
        // Login (use session if available, otherwise password)
        let api;
        if (fs.existsSync(CONFIG.SESSION_FILE)) {
            api = await example2_SessionLogin();
        } else {
            api = await example1_BasicLogin();
        }
        
        // Run examples (uncomment to test)
        // await example3_SendMessages(api);
        // await example4_ListenMessages(api);
        // await example5_GetInbox(api);
        // await example6_TypingIndicator(api);
        // await example7_MarkAsRead(api);
        await example8_GetUserInfo(api);
        await example10_SearchUsers(api);
        // await example11_CreateGroup(api);
        // await example12_UploadStory(api);
        // await example13_LikeMedia(api);
        // await example14_CommentMedia(api);
        // await example15_GetUserFeed(api);
        
        // Uncomment to run bot
        // await example16_BotWithCommands(api);
        
        console.log("\n✓ All examples completed!");
        
    } catch (error) {
        console.error("\n❌ Error:", error.message);
        if (error.response) {
            console.error("Response:", error.response.data);
        }
    }
}

// Run if executed directly
if (require.main === module) {
    main().catch(console.error);
}

module.exports = {
    example1_BasicLogin,
    example2_SessionLogin,
    example3_SendMessages,
    example4_ListenMessages,
    example5_GetInbox,
    example6_TypingIndicator,
    example7_MarkAsRead,
    example8_GetUserInfo,
    example9_FollowUser,
    example10_SearchUsers,
    example11_CreateGroup,
    example12_UploadStory,
    example13_LikeMedia,
    example14_CommentMedia,
    example15_GetUserFeed,
    example16_BotWithCommands
};
