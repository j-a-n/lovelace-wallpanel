const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../wallpanel-src.js"), "utf8");
const start = source.indexOf("function addPhoto(");
const end = source.indexOf("function countUsablePhotos(", start);
assert.ok(start >= 0 && end > start);
const makeSearch = new Function(
	"wp",
	`const config = {}, logger = { debug() {} }, pageSize = 100, apiUrl = "https://photos.test";
	const excludeRegExp = [], exclude_media_orientation = "portrait";
	${source.slice(start, end)}
	return findPhotos;`
);

async function sample(rounds) {
	let requests = 0;
	const findPhotos = makeSearch({
		async _photoprismFetch() {
			const data = rounds[Math.min(requests++, rounds.length - 1)];
			assert.ok(requests <= 10);
			return { data, headers: { get: () => "preview" } };
		}
	});
	const photos = new Map();
	await findPhotos("token", {}, "", photos, 1);
	return { requests, ids: [...photos.keys()] };
}

const a = { UID: "a", Portrait: true };
const b = { UID: "b", Portrait: true };

test("a repeated random sample can be followed by an eligible photo", async () => {
	const landscape = { UID: "c", Portrait: false };
	assert.deepEqual(await sample([[a], [a, b], [b, a], [landscape]]), { requests: 4, ids: ["c"] });
});

test("repeated excluded photos do not exceed the random retry budget", async () => {
	assert.deepEqual(await sample([[a]]), { requests: 10, ids: [] });
});
