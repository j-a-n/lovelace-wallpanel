const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../wallpanel-src.js"), "utf8");
function slice(from, to) {
	const start = source.indexOf(from);
	const end = source.indexOf(to, start + from.length);
	assert.ok(start >= 0 && end > start, `${from} must be present`);
	return source.slice(start, end);
}

// Exercise the real playlist loader, refresh guard, and screensaver tick with a controlled clock.
const makePanel = new Function(
	"config",
	"Date",
	"logger",
	`const addToMediaInfoCache = () => {};
	${slice("function mediaSourceType(", "function getHaPanelLovelace(")}
	return new (class {
		${slice("\t\tclearMediaListRetry(", "\t\tresetMediaPathLists(")}
		${slice("\t\tasync updateMediaListFromImmichAPI(", "\t\tfillPlaceholders(")}
		${slice("\t\tupdateScreensaver(", "\t\tswitchMediaDirection(")}
	})();`
);

const photo = (id, captured = "2020-12-01T12:00:00Z") => ({
	id,
	type: "IMAGE",
	originalFileName: `${id}.jpg`,
	width: 1000,
	height: 1000,
	isEdited: false,
	fileCreatedAt: captured,
	exifInfo: {}
});
const memory = (day, assets = [photo(day)]) => ({
	showAt: `${day}T00:00:00.000Z`,
	hideAt: `${day}T23:59:59.999Z`,
	assets
});

function harness(instant, memories, overrides = {}) {
	let now = Date.parse(instant);
	class Clock extends Date {
		constructor(...args) {
			super(...(args.length ? args : [now]));
		}
		static now() {
			return now;
		}
	}
	const config = {
		image_url: "immich+https://example.test/api",
		immich_api_keys: ["key"],
		immich_memories: true,
		media_order: "sorted",
		media_list_max_size: 100,
		media_list_update_interval: 3600,
		show_images: true,
		...overrides
	};
	const panel = makePanel(config, Clock, {
		debug() {},
		info() {},
		error(message) {
			throw new Error(message);
		}
	});
	let requests = 0;
	Object.assign(panel, {
		mediaList: [],
		screensaverContainer: { clientWidth: 1920, clientHeight: 1080 },
		screenWakeLock: { enabled: false },
		imageOne: { style: {} },
		imageTwo: { style: {} },
		imageOneContainer: { style: {} },
		imageTwoContainer: { style: {} },
		isPaused: true,
		getDisplayTime: () => 15,
		async _immichFetch(url) {
			assert.equal(new URL(url).pathname, "/api/memories");
			assert.equal(new URL(url).searchParams.get("type"), "on_this_day");
			requests++;
			return structuredClone(memories);
		}
	});
	return {
		panel,
		config,
		setTime: (instant) => (now = Date.parse(instant)),
		requests: () => requests,
		ids: () => panel.mediaList.map((url) => url.match(/\/assets\/([^/]+)\//)[1])
	};
}

async function inTimezone(timezone, run) {
	const original = process.env.TZ;
	process.env.TZ = timezone;
	try {
		await run();
	} finally {
		if (original === undefined) delete process.env.TZ;
		else process.env.TZ = original;
	}
}

for (const [timezone, instant, expected] of [
	["America/Chicago", "2026-12-01T00:00:00Z", "2026-11-30"],
	["America/Chicago", "2026-07-01T00:00:00Z", "2026-06-30"],
	["Europe/Berlin", "2026-11-30T23:30:00Z", "2026-12-01"],
	["Asia/Kolkata", "2026-11-30T20:00:00Z", "2026-12-01"],
	["Pacific/Kiritimati", "2026-12-31T10:00:00Z", "2027-01-01"],
	["UTC", "2026-12-01T00:00:00Z", "2026-12-01"],
	["UTC", "2026-12-01T23:59:59.999Z", "2026-12-01"]
]) {
	test(`selects the local calendar day in ${timezone} at ${instant}`, async () => {
		await inTimezone(timezone, async () => {
			const utcDay = instant.slice(0, 10);
			const memories = [...new Set(["2026-11-29", utcDay, expected, "2027-01-02"])].map((day) => memory(day));
			const { panel, ids } = harness(instant, memories);
			await panel.updateMediaList();
			assert.deepEqual(ids(), [expected]);
		});
	});
}

test("date windows are inclusive, invalid dates are skipped, and capture-date bounds still apply", async () => {
	await inTimezone("America/Chicago", async () => {
		const memories = [
			{
				...memory("2026-11-30", [photo("keep"), photo("old", "2010-12-01T12:00:00Z")]),
				hideAt: "2026-12-02T23:59:59.999Z"
			},
			{ ...memory("2026-12-01", [photo("invalid-show")]), showAt: "invalid" },
			{ ...memory("2026-12-01", [photo("invalid-hide")]), hideAt: "invalid" },
			{ ...memory("2026-11-30", [photo("excluded-year")]), data: { year: 2010 } }
		];
		const { panel, ids } = harness("2026-12-01T00:00:00Z", memories, {
			immich_taken_after: "2020-01-01T00:00:00Z",
			immich_taken_before: "2020-12-31T23:59:59Z"
		});
		await panel.updateMediaList();
		assert.deepEqual(ids(), ["keep"]);
	});
});

for (const [timezone, before, midnight, yesterday, today] of [
	["America/Chicago", "2026-12-01T05:59:59Z", "2026-12-01T06:00:00Z", "2026-11-30", "2026-12-01"],
	["Europe/Berlin", "2026-11-30T22:59:59Z", "2026-11-30T23:00:00Z", "2026-11-30", "2026-12-01"],
	["America/Chicago", "2027-01-01T05:59:59Z", "2027-01-01T06:00:00Z", "2026-12-31", "2027-01-01"]
]) {
	test(`screensaver refreshes once at local midnight in ${timezone} on ${today}`, async () => {
		await inTimezone(timezone, async () => {
			const { panel, ids, requests, setTime } = harness(before, [memory(yesterday), memory(today)]);
			await panel.updateMediaList();
			assert.deepEqual(ids(), [yesterday]);
			panel.updateScreensaver();
			assert.equal(requests(), 1);
			setTime(midnight);
			panel.updateScreensaver();
			await panel.updatingMediaListPromise;
			assert.deepEqual(ids(), [today]);
			assert.equal(requests(), 2);
			panel.updateScreensaver();
			assert.equal(requests(), 2, "the date change must not cause repeated requests");
		});
	});
}

test("a restored memories list bypasses the interval after the local date changes", async () => {
	await inTimezone("America/Chicago", async () => {
		const { panel, ids, requests } = harness("2026-12-01T06:00:00Z", [memory("2026-12-01")]);
		panel.mediaList = ["https://example.test/api/assets/yesterday/original"];
		panel.lastMediaListUpdate = Date.parse("2026-12-01T05:59:59Z");
		await panel.updateMediaList();
		assert.deepEqual(ids(), ["2026-12-01"]);
		assert.equal(requests(), 1);
	});
});

test("other media sources and person searches retain interval-based refreshes", async () => {
	await inTimezone("America/Chicago", async () => {
		for (const overrides of [
			{ immich_memories: false },
			{ image_url: "https://example.test/photo.jpg" },
			{ immich_persons: ["Alice"] }
		]) {
			const { panel, setTime } = harness("2026-12-01T06:00:00Z", [], overrides);
			panel.lastMediaListUpdate = Date.parse("2026-12-01T05:59:59Z");
			assert.equal(panel.isMediaListUpdateDue(), false);
			setTime("2026-12-01T06:59:59Z");
			assert.equal(panel.isMediaListUpdateDue(), true);
		}
	});
});

test("midnight refreshes respect an existing API retry delay", async () => {
	await inTimezone("America/Chicago", async () => {
		const { panel, requests, setTime } = harness("2026-12-01T06:00:00Z", [memory("2026-12-01")]);
		panel.lastMediaListUpdate = Date.parse("2026-12-01T05:59:59Z");
		panel.mediaListRetryAt = Date.parse("2026-12-01T06:00:30Z");
		await panel.updateMediaList();
		assert.equal(requests(), 0);
		setTime("2026-12-01T06:00:30Z");
		await panel.updateMediaList();
		assert.equal(requests(), 1);
	});
});
