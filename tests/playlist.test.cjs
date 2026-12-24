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
	${slice("function photoprismDateKey(", "function expandPhotoPrismQuery(")}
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
		${slice("\t\tasync performScreensaverButtonAction(", "\n\t}\n\n\tif (!customElements")}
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
	panel.updateMedia = async (_, mediaUrl = panel.getNextMediaURL()) => {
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

test("the next-folder button starts the next queued folder without advancing the playlist", async () => {
	const root = "media-source://media_source/photos";
	const first = `${root}/first`;
	const second = `${root}/second`;
	const third = `${root}/third`;
	const { panel } = harness([{ image_url: root }, { image_url: "https://example.test/next.jpg" }], {
		image_url: root,
		media_order: "random_path"
	});
	panel.updateRandomPathMediaLists([
		{ path: first, medias: [`${first}/1.jpg`, `${first}/2.jpg`] },
		{ path: second, medias: [`${second}/2.jpg`, `${second}/1.jpg`] },
		{ path: third, medias: [`${third}/1.jpg`] }
	]);
	panel.getNextMediaURL();
	panel.playlistCycle = 1;
	panel.mediaListDirection = "backwards";
	panel.isPaused = true;

	await panel.performScreensaverButtonAction({ action: "next-folder" });
	assert.deepEqual(
		panel.shown.map(({ url }) => url),
		[`${second}/1.jpg`]
	);
	assert.equal(panel.mediaIndex, 0);
	assert.equal(panel.playlistIndex, 0);
	assert.equal(panel.playlistCycle, 1);
	assert.equal(panel.mediaListDirection, "backwards");
	assert.equal(panel.isPaused, true);

	await panel.performScreensaverButtonAction({ action: "next-folder" });
	assert.deepEqual(
		panel.shown.map(({ url }) => url),
		[`${second}/1.jpg`, `${third}/1.jpg`]
	);
	assert.equal(panel.currentMediaPath, third);
});

test("the next-folder button leaves playback alone with one eligible folder or a different media order", async () => {
	const root = "media-source://media_source/photos";
	const { panel, config } = harness([], { image_url: root, media_order: "random_path" });
	panel.updateRandomPathMediaLists([{ path: root, medias: [`${root}/1.jpg`, `${root}/2.jpg`] }]);
	panel.getNextMediaURL();
	panel.getNextMediaURL();
	await panel.performScreensaverButtonAction({ action: "next-folder" });
	assert.equal(panel.mediaIndex, 1);

	const other = `${root}/other`;
	panel.updateRandomPathMediaLists([
		{ path: root, medias: [`${root}/1.jpg`, `${root}/2.jpg`] },
		{ path: other, medias: [`${other}/1.jpg`] }
	]);
	config.media_order = "sorted";
	await panel.performScreensaverButtonAction({ action: "next-folder" });
	assert.equal(panel.currentMediaPath, root);
	assert.equal(panel.mediaIndex, 1);
	assert.deepEqual(panel.shown, []);
});

test("the next-folder button waits for a media list refresh before selecting the next folder", async () => {
	const root = "media-source://media_source/photos";
	const second = `${root}/second`;
	const third = `${root}/third`;
	const firstFolder = { path: root, medias: [`${root}/1.jpg`] };
	const { panel } = harness([], { image_url: root, media_order: "random_path" });
	panel.updateRandomPathMediaLists([firstFolder, { path: second, medias: [`${second}/1.jpg`] }]);
	let finishRefresh;
	panel.updateMediaListFromMediaSource = () =>
		new Promise((resolve) => {
			finishRefresh = () => {
				panel.updateRandomPathMediaLists([firstFolder, { path: third, medias: [`${third}/1.jpg`] }]);
				resolve();
			};
		});
	const refresh = panel.updateMediaList(null, true);
	const switchFolder = panel.performScreensaverButtonAction({ action: "next-folder" });
	assert.deepEqual(panel.shown, []);
	finishRefresh();
	await Promise.all([refresh, switchFolder]);
	assert.deepEqual(
		panel.shown.map(({ url }) => url),
		[`${third}/1.jpg`]
	);
});

test("each PhotoPrism playlist item refreshes independently after midnight", () => {
	const { panel } = harness([
		{ image_url: "photoprism+https://a.test", media_list_update_interval: 3600 },
		{ image_url: "photoprism+https://b.test", media_list_update_interval: 3600 }
	]);
	const midnight = new Date(2026, 0, 2).getTime();
	panel.applyPlaylistItem(0, false);
	panel.mediaList = ["a"];
	panel.lastMediaListUpdate = midnight - 1000;
	panel.photoprismMediaListDate = "2026-1-1";
	panel.applyPlaylistItem(1);
	assert.equal(panel.photoprismMediaListDate, null);
	panel.mediaList = ["b"];
	panel.lastMediaListUpdate = midnight;
	panel.photoprismMediaListDate = "2026-1-2";
	panel.applyPlaylistItem(0);
	assert.equal(panel.isMediaListUpdateDue(midnight + 1000), true);
	panel.applyPlaylistItem(1);
	assert.equal(panel.isMediaListUpdateDue(midnight + 1000), false);
});
