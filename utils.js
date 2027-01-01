/**
 * Utility functions for @anbuinfosec/ica-unofficial
 * Modeled after fb-chat-api-temp-master utils pattern
 */

"use strict";

const log = require("npmlog");

function getType(obj) {
	return Object.prototype.toString.call(obj).slice(8, -1);
}

function arrToForm(form) {
	return ({
		_idx: form
	});
}

function delay(ms) {
	return new Promise(resolve => setTimeout(resolve, ms));
}

function generateThreadingID() {
	return Date.now().toString() + Math.floor(Math.random() * 4294967295).toString();
}

function parseThreadID(threadID) {
	if (!threadID) return null;
	return threadID.toString().replace(/[^0-9]/g, '');
}

function formatDate(date = new Date()) {
	return date.toISOString();
}

function generateUUID() {
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
		const r = Math.random() * 16 | 0;
		const v = c === 'x' ? r : (r & 0x3 | 0x8);
		return v.toString(16);
	});
}

function generateOfflineThreadingID() {
	return Date.now().toString() + Math.random().toString(36).substring(2, 9);
}

function makeDefaults(html, state, request) {
	return {
		get: function get(url, jar, qs) {
			return request.send({
				url: url,
				method: 'GET',
				qs: qs || {}
			}).then(res => res.body);
		},
		post: function post(url, jar, form, qs) {
			return request.send({
				url: url,
				method: 'POST',
				form: form || {},
				qs: qs || {}
			}).then(res => res.body);
		},
		postFormData: function postFormData(url, jar, form) {
			return request.send({
				url: url,
				method: 'POST',
				form: form
			}).then(res => res.body);
		},
		httpGet: function httpGet(url, jar, qs, options) {
			return request.send({
				url: url,
				method: 'GET',
				qs: qs || {},
				...options
			}).then(res => res.body);
		},
		httpPost: function httpPost(url, jar, form, options) {
			return request.send({
				url: url,
				method: 'POST',
				form: form || {},
				...options
			}).then(res => res.body);
		}
	};
}

function parseAndCheckLogin(ctx, defaultFuncs) {
	return function(data) {
		if (data && data.status === 'fail') {
			throw new Error(data.message || 'Request failed');
		}
		return data;
	};
}


function isReadableStream(obj) {
	return obj !== null &&
		typeof obj === 'object' &&
		typeof obj.pipe === 'function' &&
		typeof obj.on === 'function';
}


module.exports = {
	getType,
	arrToForm,
	delay,
	generateThreadingID,
	generateOfflineThreadingID,
	generateUUID,
	parseThreadID,
	formatDate,
	makeDefaults,
	parseAndCheckLogin,
	isReadableStream,
	log
};