const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../wallpanel-src.js"), "utf8");
function methods(from, to) {
	const start = source.indexOf(`\t\t${from}`);
	const end = source.indexOf(to.startsWith("\n") ? to : `\n\t\t${to}`, start);
	assert.ok(start >= 0 && end > start, `${from} must be present`);
	return source.slice(start, end);
}
const makePanel = new Function(
	"config",
	"elHass",
	"isActive",
	"setTimeout",
	"window",
	`const logger = { debug() {} };
	const updateConfig = () => {};
	const document = { documentElement: { style: {} } };
	const getActiveBrowserModPopup = () => null;
	const hideAllMessages = () => false;
	const MouseEvent = class {};
	return new (class {
		${methods("getMoreInfoDialog(", "fetchAddressData(")}
		${methods("async startScreensaver(", "// API for use with Browser Mod.")}
		${methods("updateScreensaver(", "switchMediaDirection(")}
		${methods("handleInteractionEvent(", "\n\t}\n\n\tif (!customElements")}
	})();`
);

// Exercise the same handler used by both location-changed and Navigation API events.
const locationStart = source.indexOf("function isMoreInfoLocationChange(");
const locationEnd = source.indexOf("\nfunction waitForEnv(", locationStart);
assert.ok(locationStart >= 0 && locationEnd > locationStart);
const makeNavigation = new Function(
	"window",
	"wallpanel",
	"config",
	`let currentLocation = window.location.href;
	let activePanel = "lovelace";
	let activeTab = "default";
	let dashboardConfig = {};
	let skipDisableScreensaverOnLocationChanged = false;
	const logger = { debug() {} };
	const reconfigure = () => {};
	const waitForEnv = callback => callback();
	${source.slice(locationStart, locationEnd)}
	return { changed: locationChanged, get currentLocation() { return currentLocation; } };`
);

function harness(layout = "adaptive", options = {}) {
	const dialog = { localName: layout === "adaptive" ? "ha-adaptive-dialog" : "ha-dialog", open: true, style: {} };
	// The adaptive wrapper works for either inner component, without crossing its shadow root.
	const inner = { localName: options.bottomSheet ? "ha-bottom-sheet" : "ha-dialog" };
	dialog.shadowRoot = { querySelector: (selector) => (selector === inner.localName ? inner : null) };
	let closes = 0;
	const close = () => {
		closes++;
		dialog.open = false;
	};
	const host = {
		shadowRoot: { querySelector: (selector) => (selector === dialog.localName ? dialog : null) }
	};
	if (options.legacyClose) {
		dialog.close = close;
	} else {
		host.closeDialog = close;
	}
	const elHass = { shadowRoot: { querySelector: () => host } };
	const config = {
		show_images: false,
		content_interaction: true,
		stop_screensaver_on_mouse_click: true,
		stop_screensaver_on_location_change: true,
		...options.config
	};
	const timers = [];
	const window = { location: new URL("https://ha.test/lovelace/default") };
	const panel = makePanel(
		config,
		elHass,
		() => options.active !== false,
		(callback) => timers.push(callback),
		window
	);
	Object.assign(panel, {
		screensaverSessionId: 0,
		screensaverContainer: { clientWidth: 1920, clientHeight: 1080 },
		imageOne: { style: {} },
		imageTwo: { style: {} },
		imageOneContainer: { style: {} },
		imageTwoContainer: { style: {} },
		pauseIndicator: { style: {} },
		screenWakeLock: { enabled: false },
		style: { zIndex: 1000 },
		shadowRoot: { getElementById: () => null },
		moreInfoDialogOpenedAt: 0,
		isContentInteractionEvent: () => false
	});
	for (const name of [
		"setDefaultStyle",
		"removeAttribute",
		"setDisplayTime",
		"setupScreensaver",
		"createInfoBoxContent",
		"setScreensaverEntityState"
	]) {
		panel[name] = () => {};
	}
	panel.getActiveMediaElement = () => panel.imageOne;
	panel.switchActiveMedia = async () => {};
	return {
		panel,
		host,
		dialog,
		config,
		elHass,
		timers,
		window,
		get closes() {
			return closes;
		}
	};
}

for (const layout of ["adaptive", "legacy"]) {
	test(`detects only open ${layout} dialogs, even when the host stays mounted`, () => {
		const h = harness(layout);
		assert.equal(h.panel.getMoreInfoDialog(), h.dialog);
		h.dialog.open = false;
		assert.equal(h.panel.getMoreInfoDialog(), undefined);
	});

	test(`closes an existing ${layout} dialog before loading the screensaver`, async () => {
		const h = harness(layout);
		h.panel.switchActiveMedia = async () => assert.equal(h.closes, 1);
		await h.panel.startScreensaver();
		assert.equal(h.closes, 1);
		assert.equal(h.panel.style.visibility, "visible");
	});

	test(`auto-close uses the host API for ${layout} dialogs and resets the timeout`, () => {
		const h = harness(layout, { config: { close_more_info_dialog_time: 10 } });
		h.panel.updateScreensaver();
		assert.ok(h.panel.moreInfoDialogOpenedAt);
		assert.equal(h.closes, 0);
		h.panel.moreInfoDialogOpenedAt = Date.now() - 11000;
		h.panel.updateScreensaver();
		assert.equal(h.closes, 1);
		assert.equal(h.panel.moreInfoDialogOpenedAt, 0);
		h.dialog.open = true;
		h.panel.updateScreensaver();
		assert.equal(h.closes, 1, "A newly opened dialog gets its own timeout");
	});

	test(`a closed ${layout} dialog does not swallow screensaver dismissal`, () => {
		const h = harness(layout);
		let stops = 0;
		h.panel.screensaverStartedAt = Date.now();
		h.panel.stopScreensaver = () => stops++;
		const event = { type: "click" };
		h.panel.handleInteractionEvent(event);
		assert.equal(stops, 0, "An open dialog remains interactive");
		h.dialog.open = false;
		h.panel.handleInteractionEvent(event);
		assert.equal(stops, 1);
	});
}

test("detects adaptive bottom sheets without requiring an inner ha-dialog", () => {
	const h = harness("adaptive", { bottomSheet: true });
	assert.equal(h.panel.getMoreInfoDialog(), h.dialog);
	h.panel.closeMoreInfoDialog();
	assert.equal(h.closes, 1);
});

test("tolerates missing or not-yet-rendered Home Assistant dialog roots", () => {
	const h = harness();
	h.host.shadowRoot = null;
	assert.equal(h.panel.getMoreInfoDialog(), undefined);
	assert.doesNotThrow(() => h.panel.closeMoreInfoDialog());
	h.elHass.shadowRoot.querySelector = () => null;
	assert.equal(h.panel.getMoreInfoDialog(), undefined);
	h.elHass.shadowRoot = null;
	assert.equal(h.panel.getMoreInfoDialog(), undefined);
});

test("a closed adaptive dialog does not fall back to another ha-dialog in the content", () => {
	const h = harness();
	h.dialog.open = false;
	h.host.shadowRoot.querySelector = (selector) => (selector === "ha-adaptive-dialog" ? h.dialog : { open: true });
	assert.equal(h.panel.getMoreInfoDialog(), undefined);
});

test("uses close() as a fallback for older dialogs without a host closeDialog()", () => {
	const h = harness("legacy", { legacyClose: true });
	h.panel.closeMoreInfoDialog();
	assert.equal(h.closes, 1);
});

test("does not close retained closed dialogs or dialogs on inactive dashboards", async () => {
	const closed = harness();
	closed.dialog.open = false;
	closed.panel.moreInfoDialogOpenedAt = Date.now() - 20000;
	await closed.panel.startScreensaver();
	assert.equal(closed.closes, 0);
	assert.equal(closed.panel.moreInfoDialogOpenedAt, 0, "Startup clears the previous session's dialog timeout");
	const inactive = harness("adaptive", { active: false });
	await inactive.panel.startScreensaver();
	assert.equal(inactive.closes, 0);
});

test("dialogs opened from screensaver cards remain open when auto-close is disabled", async () => {
	const h = harness();
	await h.panel.startScreensaver();
	h.dialog.open = true;
	h.panel.moreInfoDialogToForeground();
	h.panel.updateScreensaver();
	assert.equal(h.closes, 1, "Only the dialog present at startup is closed");
	assert.equal(h.dialog.open, true);
	assert.deepEqual(h.dialog.style, {}, "Adaptive dialogs need no z-index changes");
	assert.equal(h.timers.length, 0);
});

test("legacy dialogs opened over the screensaver are still raised", () => {
	const h = harness("legacy");
	h.panel.moreInfoDialogToForeground();
	assert.equal(h.dialog.style.position, "absolute");
	assert.ok(h.dialog.style.zIndex > h.panel.style.zIndex);
});

test("the auto-close timeout is cleared after a dialog closes manually", () => {
	const h = harness("adaptive", { config: { close_more_info_dialog_time: 10 } });
	h.panel.updateScreensaver();
	assert.ok(h.panel.moreInfoDialogOpenedAt);
	h.dialog.open = false;
	h.panel.updateScreensaver();
	assert.equal(h.panel.moreInfoDialogOpenedAt, 0);
	assert.equal(h.closes, 0);
});

for (const timing of ["before the first slide loads", "after the first slide loads"]) {
	test(`dialog URL cleanup ${timing} preserves the running screensaver and idle time`, async () => {
		const h = harness();
		h.window.location.href = "https://ha.test/lovelace/default?more-info-entity-id=light.kitchen&more-info-view=info";
		const navigation = makeNavigation(h.window, h.panel, h.config);
		const idleSince = Date.now() - 30000;
		h.panel.idleSince = idleSince;
		let stops = 0;
		h.panel.stopScreensaver = () => {
			stops++;
			h.panel.screensaverStartedAt = null;
			h.panel.idleSince = Date.now();
		};
		let finishClosing;
		h.host.closeDialog = () => {
			h.dialog.open = false;
			finishClosing = () => {
				h.window.location.href = "https://ha.test/lovelace/default";
				navigation.changed();
			};
		};
		h.panel.switchActiveMedia = async () => {
			if (timing === "before the first slide loads") {
				finishClosing();
			}
		};
		await h.panel.startScreensaver();
		if (timing === "after the first slide loads") {
			finishClosing();
		}
		assert.equal(stops, 0);
		assert.equal(h.panel.idleSince, idleSince);
		assert.equal(h.panel.screensaverRunning(), true);
		assert.equal(h.panel.style.visibility, "visible");
		assert.equal(navigation.currentLocation, h.window.location.href);
		// A duplicate notification must be harmless, and later real navigation must still stop it.
		navigation.changed();
		assert.equal(stops, 0);
		h.window.location.href = "https://ha.test/lovelace/other";
		navigation.changed();
		assert.equal(stops, 1);
	});
}

const dialogLocation = "https://ha.test/lovelace/default?more-info-entity-id=light.kitchen&more-info-view=info";
for (const [description, from, to, shouldStop] of [
	["opening a dialog", "https://ha.test/lovelace/default", dialogLocation, false],
	["changing dialog view", dialogLocation, dialogLocation.replace("=info", "=history"), false],
	["changing dialog entity", dialogLocation, dialogLocation.replace("light.kitchen", "light.bedroom"), false],
	[
		"closing a dialog with differently encoded existing query parameters",
		`${dialogLocation}&filter=a+b`,
		"https://ha.test/lovelace/default?filter=a%20b",
		false
	],
	["navigating to another dashboard view", dialogLocation, "https://ha.test/lovelace/other", true],
	["navigating to another panel", dialogLocation, "https://ha.test/config/dashboard", true],
	["changing an unrelated query parameter", dialogLocation, "https://ha.test/lovelace/default?wallpanel=false", true],
	["changing a URL fragment", dialogLocation, "https://ha.test/lovelace/default#other", true],
	["changing the origin", dialogLocation, "https://other.test/lovelace/default", true]
]) {
	test(`${description} ${shouldStop ? "stops" : "preserves"} the screensaver`, () => {
		const h = harness();
		h.window.location.href = from;
		let stops = 0;
		h.panel.screensaverStartedAt = Date.now();
		h.panel.stopScreensaver = () => stops++;
		const navigation = makeNavigation(h.window, h.panel, h.config);
		h.window.location.href = to;
		navigation.changed();
		assert.equal(stops, shouldStop ? 1 : 0);
	});
}
