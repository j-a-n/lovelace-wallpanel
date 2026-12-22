const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../wallpanel-src.js"), "utf8");

function slice(startMarker, endMarker) {
	const start = source.indexOf(startMarker);
	const end = source.indexOf(endMarker, start);
	assert.ok(start >= 0 && end > start, `${startMarker} must be present`);
	return source.slice(start, end);
}

const defaults = slice("const defaultConfig = {", "const renamedConfigOptions = {");
const helpers = slice(
	'const unsplashMediaListStorageKey = "wallpanel-unsplash-media-list";',
	"// The message container lives in the document"
);
const unsplashMethod = slice("\t\tasync updateMediaListFromUnsplashAPI() {", "\t\tasync _immichFetch(");
const immichMethod = slice("\t\tasync _immichFetch(", "\t\tasync updateMediaListFromImmichAPI() {");
const makeWallpanel = new Function(
	"overrides",
	"logger",
	"addToMediaInfoCache",
	"localStorage",
	"fetch",
	"AbortSignal",
	`${defaults}\n${helpers}\nconst config = { ...defaultConfig, ...overrides };\nreturn ({${unsplashMethod},${immichMethod}});`
);

function setup(overrides = {}) {
	const requests = [];
	const wp = makeWallpanel(
		overrides,
		{ debug() {} },
		() => {},
		{ getItem: () => null, setItem() {} },
		async (url, options) => {
			requests.push(options);
			return { ok: true, json: async () => [{ urls: { raw: "https://images.unsplash.com/test?ixid=x" } }] };
		},
		{ timeout: (milliseconds) => ({ milliseconds }) }
	);
	return { wp, requests };
}

test("Immich API requests use the default timeout of 15 seconds", async () => {
	const { wp, requests } = setup();
	await wp._immichFetch("https://example.test/api/search/metadata", "key");
	assert.equal(requests[0].signal.milliseconds, 15000);
});

test("the Immich timeout setting applies only to Immich API requests", async () => {
	const { wp, requests } = setup({
		image_url: "https://api.unsplash.com/photos/random?client_id=KEY",
		immich_api_request_timeout: 60
	});
	await wp._immichFetch("https://example.test/api/search/metadata", "key");
	await wp.updateMediaListFromUnsplashAPI();
	assert.equal(requests[0].signal.milliseconds, 60000);
	assert.equal(requests[1].signal.milliseconds, 10000);
});
