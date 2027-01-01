"use strict";

/**
 * @anbuinfosec/ica-unofficial v1.0.0
 * Instagram Chat API - fb-chat-api style structure
 * Built from instagram-private-api-master TypeScript source
 */

const utils = require("./utils");
const log = require("npmlog");

const defaultLogRecordSize = 100;
log.maxRecordSize = defaultLogRecordSize;
log.heading = "ica-unofficial";

/**
 * Set global options for the API
 */
function setOptions(globalOptions, options) {
	if (!options || typeof options !== 'object') {
		return;
	}
	
	Object.keys(options).forEach(function (key) {
		switch (key) {
			case 'logLevel':
				log.level = options.logLevel;
				globalOptions.logLevel = options.logLevel;
				break;
			case 'logRecordSize':
				log.maxRecordSize = options.logRecordSize;
				globalOptions.logRecordSize = options.logRecordSize;
				break;
			case 'userAgent':
				globalOptions.userAgent = options.userAgent;
				break;
			case 'proxy':
				if (typeof options.proxy != "string") {
					delete globalOptions.proxy;
				} else {
					globalOptions.proxy = options.proxy;
				}
				break;
			case 'selfListen':
				globalOptions.selfListen = Boolean(options.selfListen);
				break;
			case 'listenEvents':
				globalOptions.listenEvents = Boolean(options.listenEvents);
				break;
			case 'autoMarkDelivery':
				globalOptions.autoMarkDelivery = Boolean(options.autoMarkDelivery);
				break;
			case 'autoMarkRead':
				globalOptions.autoMarkRead = Boolean(options.autoMarkRead);
				break;
			case 'forceLogin':
				globalOptions.forceLogin = Boolean(options.forceLogin);
				break;
			case 'autoRetry':
				globalOptions.autoRetry = Boolean(options.autoRetry);
				break;
			case 'online':
				globalOptions.online = Boolean(options.online);
				break;
			case 'pollInterval':
				globalOptions.pollInterval = Math.max(1000, Number(options.pollInterval) || 2000);
				break;
			case 'mode':
				if (['auto', 'web', 'app'].includes(options.mode)) {
					globalOptions.mode = options.mode;
				}
				break;
			default:
				log.warn("setOptions", "Unrecognized option given to setOptions: " + key);
				break;
		}
	});
}

/**
 * Build the API object with all methods from src/
 */
function buildAPI(globalOptions, state, request) {
	const userID = state.cookieUserId;
	
	if (!userID) {
		throw { error: "Error retrieving userID. Login may have failed." };
	}

	log.info("login", `Logged in as ${userID}`);

	// Context available to all API functions
	const ctx = {
		userID: userID,
		userId: userID,
		uuid: state.uuid,
		state: state,
		request: request,
		globalOptions: globalOptions,
		loggedIn: true
	};

	if (globalOptions.mode) {
		state.mode = globalOptions.mode;
	}

	// Build API with all methods
	const api = {
		setOptions: setOptions.bind(null, globalOptions),
		
		// Get current app state (session cookies)
		getAppState: function getAppState() {
			return state.serialize();
		},
		
		// Get current user ID
		getCurrentUserID: function getCurrentUserID() {
			return userID;
		},

		// Switch or inspect transport mode ("auto" | "web" | "app") using the same session cookie
		getMode: function getMode() {
			return state.mode || (state.isWebSession ? 'web' : 'app');
		},
		setMode: function setMode(mode) {
			if (!['auto', 'web', 'app'].includes(mode)) {
				throw new Error('mode must be "auto", "web", or "app"');
			}
			state.mode = mode;
			globalOptions.mode = mode;
			return mode;
		},

		// Direct Web GraphQL helpers (full 352-operation Instagram catalog)
		graphql: function graphql(queryDef, variables, opts) {
			return request.graphql(queryDef, variables, opts);
		},
		graphqlByName: function graphqlByName(operationName, variables, opts) {
			const { executeGraphqlByName } = require('./utils/web-graphql');
			return executeGraphqlByName(state, operationName, variables, opts);
		},
		listGraphqlOperations: function listGraphqlOperations(filter) {
			const { listCatalogOperations } = require('./utils/web-graphql');
			return listCatalogOperations(filter);
		},
		graphqlCatalog: require('./utils/web-graphql').GRAPHQL_CATALOG
	};

	// Automatically load all API methods from src/ folder
	const fs = require('fs');
	const path = require('path');
	const srcPath = path.join(__dirname, 'src');
	
	const defaultFuncs = utils.makeDefaults({}, ctx.state, ctx.request);

	// Auto-discover and load all .js files from src/
	try {
		const srcFiles = fs.readdirSync(srcPath);
		const apiFuncNames = srcFiles
			.filter(file => file.endsWith('.js'))
			.map(file => file.replace('.js', ''));
		
		log.info("loadAPI", `Auto-loading ${apiFuncNames.length} API functions from src/`);
		
		// Load each API function
		apiFuncNames.forEach(function (funcName) {
			try {
				api[funcName] = require('./src/' + funcName)(defaultFuncs, api, ctx);
			} catch (e) {
				log.warn("loadAPI", `Failed to load ${funcName}: ${e.message}`);
			}
		});
		
	} catch (e) {
		log.error("loadAPI", `Failed to read src directory: ${e.message}`);
	}

		// Map listen to listenMqtt for backward compatibility (like fca-unofficial)
		api.listen = api.listenMqtt;
		// Debug: confirm listenMqtt is loaded
		if (typeof api.listenMqtt === 'function') {
			log.info('loadAPI', 'listenMqtt loaded successfully in API object.');
		} else {
			log.error('loadAPI', 'listenMqtt NOT loaded in API object!');
		}

	return api;
}

/**
 * Main login function - entry point
 * Supports multiple methods with automatic fallback:
 * 1. { username, password, twofactor } - Password authentication
 * 2. { appState } - Session cookies
 * 3. { cookies } - Browser cookies array
 * 4. { sessionFile } - Path to session file
 */
function login(loginData, options, callback) {
	if (utils.getType(options) === 'Function' || utils.getType(options) === 'AsyncFunction') {
		callback = options;
		options = {};
	}

	const globalOptions = {
		selfListen: false,
		logLevel: "silent",
		logRecordSize: defaultLogRecordSize,
		online: true,
		emitReady: false,
		userAgent: "Instagram 219.0.0.12.117 Android (29/10; 480dpi; 1080x2137; OnePlus; ONEPLUS A6003; OnePlus6; qcom; en_US; 336415322)",
		forceLogin: false,
		autoRetry: true
	};

	setOptions(globalOptions, options);

	let resolveFunc = function () { };
	let rejectFunc = function () { };
	const returnPromise = new Promise(function (resolve, reject) {
		resolveFunc = resolve;
		rejectFunc = reject;
	});

	if (!callback) {
		callback = function (error, api) {
			if (error) return rejectFunc(error);
			return resolveFunc(api);
		};
	}

	loginData = Object.assign({}, loginData);

	// Login with username/password
	if (loginData.username && loginData.password) {
		(async () => {
			try {
				log.info("login", `Logging in as ${loginData.username}...`);
				
				const State = require("./utils/state");
				const Request = require("./utils/request");
				const { syncEncryptionKeys, performLogin, webLogin } = require("./utils/auth");
				
				const state = new State();
				const request = new Request(state);
				
				// Generate device based on username (like instagram-private-api)
				state.generateDevice(loginData.username);
				
				let loginResponse = null;
				let loginMethod = 'api';
				
				// Try Method 1: API Login (mobile endpoint)
				try {
					log.info("login", "Method 1: Trying API login...");
					// Sync encryption keys (required before login)
					await syncEncryptionKeys(state, request);
					// Perform login
					loginResponse = await performLogin(loginData.username, loginData.password, state, request, loginData.twofactor);
					log.info("login", "✓ API login successful");
				} catch (apiError) {
					log.warn("login", `API login failed: ${apiError.message}`);
					
					// Try Method 2: Web Login (browser endpoint)
					if (globalOptions.autoRetry) {
						try {
							log.info("login", "Method 2: Trying web login...");
							loginResponse = await webLogin(loginData.username, loginData.password, state, request, loginData.twofactor);
							loginMethod = 'web';
							log.info("login", "✓ Web login successful");
						} catch (webError) {
							log.error("login", `Web login failed: ${webError.message}`);
							throw new Error(`All login methods failed. API: ${apiError.message}, Web: ${webError.message}`);
						}
					} else {
						throw apiError;
					}
				}
				
				// Verify login was successful - check if we have user data
				if (!loginResponse || (!loginResponse.username && !loginResponse.pk)) {
					throw new Error("Login failed: No user data in response");
				}
				
				// Get user ID from response or cookie getter
				const userId = loginResponse.pk || loginResponse.user_id || state.cookieUserId;
				const username = loginResponse.username || loginData.username;
				
				log.info("login", `Logged in as ${username} (${userId})`);
				
				// Build API
				const api = buildAPI(globalOptions, state, request);
				
				callback(null, api);
			} catch (error) {
				// Handle different error types
				let errorMsg = 'Login failed';
				
				if (error instanceof Error) {
					errorMsg = error.message;
				} else if (typeof error === 'string') {
					errorMsg = error;
				} else if (error && typeof error === 'object') {
					errorMsg = error.message || error.error || error.error_message || JSON.stringify(error);
				}
				
				log.error("login", errorMsg);
				
				// Log response data if available
				if (error?.response?.data) {
					console.error("\nInstagram Response:", JSON.stringify(error.response.data, null, 2));
				}
				
				// Create proper Error object
				const finalError = error instanceof Error ? error : new Error(errorMsg);
				if (error?.response) finalError.response = error.response;
				if (error?.data) finalError.data = error.data;
				
				callback(finalError);
			}
		})();
	}
	// Restore from appState/appStatePath/cookies/sessionFile
	else if (loginData.appState || loginData.appStatePath || loginData.cookies || loginData.sessionFile) {
		(async () => {
			try {
				const State = require("./utils/state");
				const Request = require("./utils/request");
				const SessionManager = require("./utils/session-manager");
				
				let sessionData = null;
				let loginMethod = 'unknown';
				const filePath = loginData.appStatePath || loginData.sessionFile;
				
				// Try different session restore methods
				if (loginData.appState) {
					log.info("login", "Method: Restoring from appState...");
					sessionData = loginData.appState;
					loginMethod = 'appState';
				} else if (filePath) {
					log.info("login", `Method: Loading session from ${filePath}...`);
					const fs = require('fs');
					const fileContent = fs.readFileSync(filePath, 'utf8');
					sessionData = JSON.parse(fileContent);
					loginMethod = 'sessionFile';
				} else if (loginData.cookies) {
					log.info("login", "Method: Converting browser cookies...");
					const sessionManager = new SessionManager();
					sessionData = sessionManager.importSession(loginData.cookies, 'browser-cookies');
					loginMethod = 'browserCookies';
				}
				
				if (!sessionData) {
					throw new Error("No valid session data provided");
				}
				
				const state = new State();
				
				// Deserialize the saved state
				await state.deserialize(sessionData);
				
				// Create request handler
				const request = new Request(state);
				
				// Verify we have valid cookies by trying to get the user ID
				let userId;
				try {
					userId = state.cookieUserId; // This getter will throw if no cookies
				} catch (e) {
					// No user ID means invalid session
					userId = null;
				}
				
				if (!userId) {
					throw new Error("Invalid session: User ID not found in cookies");
				}
				
				log.info("login", `✓ Session restored for user ${userId} via ${loginMethod}`);
				
				// Build API
				const api = buildAPI(globalOptions, state, request);
				
				callback(null, api);
			} catch (error) {
				// Handle different error types
				let errorMsg = 'Session restore failed';
				
				if (error instanceof Error) {
					errorMsg = error.message;
				} else if (typeof error === 'string') {
					errorMsg = error;
				} else if (error && typeof error === 'object') {
					errorMsg = error.message || error.error || JSON.stringify(error);
				}
				
				log.error("login", errorMsg);
				
				const finalError = error instanceof Error ? error : new Error(errorMsg);
				callback(finalError);
			}
		})();
	}
	else {
		const error = new Error("Login requires: { username, password } OR { appState } OR { cookies } OR { sessionFile }");
		log.error("login", error.message);
		callback(error);
	}

	return returnPromise;
}

// Export
module.exports = login;
module.exports.utils = utils;
module.exports.version = require("./package.json").version;
