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
const defaults = new Function(
	`${slice("const defaultConfig =", "const renamedConfigOptions =")}return defaultConfig;`
)();
const makePanel = new Function(
	"config",
	"logger",
	"shuffleArray",
	`const mediaLoadRetryDelay = 1000;
	${slice("const renamedConfigOptions =", "let dashboardConfig =")}
	${slice("function normalizeImageUrl(", "function updateConfig(")}
	${slice("function mediaSourceType(", "function getHaPanelLovelace(")}
	const isObject = value => value && typeof value === "object" && !Array.isArray(value);
	const isActive = () => true;
	const document = { documentElement: { style: {} } };
	const updateConfig = () => panel.reconfigure({ ...config });
	const panel = new (class {
		${slice("\t\tisPlaylistActive(", "\t\trestartProgressBarAnimation(")}
		${slice("\t\treconfigure(", "\t\tgetMoreInfoDialog(")}
		${slice("\t\tclearMediaListRetry(", "\t\tresetMediaPathLists(")}
		${slice("\t\tresetMediaPathLists(", "\t\tasync findMediaPathLists(")}
		${slice("\t\tupdateMediaPathQueue(", "\t\tasync updateMediaListFromMediaSource(")}
		${slice("\t\tgetNextMediaURL(", "\t\tasync updateMediaFromMediaSource(")}
		${slice("\t\tasync switchActiveMedia(", "\t\t_switchActiveMedia(")}
		${slice("\t\tasync startScreensaver(", "\t\tscreensaverRunning(")}
	})();
	return panel;`
);

function harness(playlist, options = {}) {
	const config = { ...defaults, playlist, ...options };
	const panel = makePanel(config, { debug() {}, info() {}, error() {} }, (items) => items);
	Object.assign(panel, {
		playlistIndex: 0,
		playlistCycle: 0,
		playlistState: [],
		mediaList: [],
		mediaIndex: -1,
		mediaListDirection: "forwards",
		mediaPathLists: [],
		mediaPathQueue: [],
		currentMediaPath: null,
		screensaverSessionId: 0,
		screensaverContainer: { clientWidth: 1920, clientHeight: 1080 },
		imageOneContainer: { style: {} },
		imageTwoContainer: { style: {} },
		pauseIndicator: { style: {} },
		style: {},
		cameraMotionDetection: { stop() {} },
		shown: []
	});
	for (const name of [
		"setDisplayTime",
		"setDefaultStyle",
		"closeMoreInfoDialog",
		"removeAttribute",
		"updateStyle",
		"createInfoBoxContent",
		"setupScreensaver",
		"setScreensaverEntityState"
	]) {
		panel[name] = () => {};
	}
	panel.getActiveMediaElement = () => ({});
	panel.getInactiveMediaElement = () => ({});
	panel.screensaverRunning = () => true;
	panel.listRequests = 0;
	panel.updateMediaListFromImmichAPI = async () => {
		panel.listRequests++;
		await Promise.resolve();
		panel.mediaList = ["https://immich.test/1.jpg", "https://immich.test/2.jpg"];
	};
	panel.updateMedia = async () => {
		const mediaUrl = panel.getNextMediaURL();
		return mediaUrl ? { mediaUrl } : null;
	};
	panel._switchActiveMedia = (element) => {
		panel.shown.push({ index: panel.playlistIndex, url: element.mediaUrl, displayTime: config.display_time });
	};
	return { panel, config };
}

for (const media_order of ["random", "random_path"]) {
	test(`a mixed playlist loops with the configured cycle counts when inheriting ${media_order}`, async () => {
		const { panel } = harness(
			[
				{
					image_url: "https://picsum.photos/${width}/${height}?random=${timestamp}",
					cycles: 2,
					display_time: 5
				},
				{ image_url: "immich+https://immich.test/api", cycles: 2, display_time: 10 },
				{ image_url: "iframe+https://clock.test/", cycles: 1, display_time: 10 }
			],
			{ media_order }
		);
		await panel.startScreensaver();
		assert.equal(panel.shown.length, 1);
		for (let slide = 1; slide < 15; slide++) {
			await panel.switchActiveMedia("display_time_elapsed");
			assert.equal(panel.shown.length, slide + 1, `Slide ${slide + 1} must load successfully`);
		}
		assert.deepEqual(
			panel.shown.map((slide) => slide.index),
			[0, 0, 1, 1, 2, 0, 0, 1, 1, 2, 0, 0, 1, 1, 2]
		);
		assert.deepEqual(
			panel.shown.map((slide) => slide.displayTime),
			[5, 5, 10, 10, 10, 5, 5, 10, 10, 10, 5, 5, 10, 10, 10]
		);
	});
}

test("starting with an API source waits for one refresh and counts the first slide", async () => {
	const { panel } = harness([
		{ image_url: "immich+https://immich.test/api", cycles: 2 },
		{ image_url: "https://picsum.photos/1920/1080", cycles: 1 }
	]);
	await panel.startScreensaver();
	assert.equal(panel.listRequests, 1);
	assert.deepEqual(
		panel.shown.map((slide) => slide.index),
		[0]
	);
	assert.equal(panel.playlistCycle, 1);
	await panel.switchActiveMedia("display_time_elapsed");
	await panel.switchActiveMedia("display_time_elapsed");
	assert.deepEqual(
		panel.shown.map((slide) => slide.index),
		[0, 0, 1]
	);
});

test("random_path still advances between local media folders", () => {
	const root = "media-source://media_source/photos";
	const first = `${root}/first`;
	const second = `${root}/second`;
	const { panel } = harness([], { image_url: root, media_order: "random_path" });
	panel.updateRandomPathMediaLists([
		{ path: first, medias: [`${first}/1.jpg`, `${first}/2.jpg`] },
		{ path: second, medias: [`${second}/1.jpg`] }
	]);
	assert.equal(panel.getNextMediaURL(), `${first}/1.jpg`);
	assert.equal(panel.getNextMediaURL(), `${first}/2.jpg`);
	assert.equal(panel.getNextMediaURL(false), `${first}/1.jpg`, "Peeking must not advance the folder");
	assert.equal(panel.currentMediaPath, first);
	assert.equal(panel.getNextMediaURL(), `${second}/1.jpg`);
	assert.equal(panel.currentMediaPath, second);
	assert.equal(panel.getNextMediaURL(), `${first}/1.jpg`);
});
