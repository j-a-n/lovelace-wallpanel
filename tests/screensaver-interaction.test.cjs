const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");

const chromium = process.env.CHROMIUM_BIN || "chromium";
const available = spawnSync(chromium, ["--version"], { encoding: "utf8" });
const source = fs.readFileSync(path.join(__dirname, "../wallpanel-src.js"), "utf8");
function methods(from, to) {
	const start = source.indexOf(`\t\t${from}`);
	const end = source.indexOf(to.startsWith("\n") ? to : `\n\t\t${to}`, start);
	assert.ok(start >= 0 && end > start, `${from} must be present`);
	return source.slice(start, end);
}
const browserMethods = [
	methods("updateInfoContainerVisibility(", "createInfoBoxContent("),
	methods("getVideoVolume(", "async switchActiveMedia("),
	methods("async switchActiveMedia(", "async runMediaSwitch("),
	methods("async startScreensaver(", "updateScreensaver("),
	methods("switchMediaDirection(", "setCameraMotionDetectionEntityState("),
	methods("isContentInteractionEvent(", "\n\t}\n\n\tif (!customElements")
].join("\n");
const buttonConstants = source.slice(
	source.indexOf("const defaultTouchZoneWidth"),
	source.indexOf("let dashboardConfig")
);
const configure = new Function(
	"getDashboardWallpanelConfig",
	"window",
	"logger",
	"browserId",
	"userName",
	"elHass",
	`${source.slice(source.indexOf("const defaultConfig"), source.indexOf("let dashboardConfig"))}
	let config = {}, dashboardConfig = {}, wallpanel, userId, userDisplayname, configEntityValue;
	let profileEntityState = null, profileEntityStateChanged = false;
	const isObject = value => value && typeof value === "object" && !Array.isArray(value);
	const mediaSourceType = () => "url";
	${source.slice(source.indexOf("function mergeConfig("), source.indexOf("function getActiveBrowserModPopups("))}
	return () => {
		updateConfig();
		return config;
	};`
);

test("the built-in edge buttons and legacy settings in inactive profiles stay silent", () => {
	const update = configure(
		() => ({ profiles: { unused: { touch_zone_size_previous_image: 0 } } }),
		{ location: { search: "" } },
		{
			debug() {},
			warn(message) {
				assert.fail(message);
			}
		}
	);
	update();
});

test("explicit legacy widths still parse as numbers and trigger one migration warning per page", () => {
	const warnings = [];
	const update = configure(
		() => ({ touch_zone_size_previous_image: 15 }),
		{ location: { search: "?wp_touch_zone_size_next_image=0" } },
		{
			debug() {},
			warn(message) {
				warnings.push(message);
			}
		}
	);
	const config = update();
	assert.equal(config.touch_zone_size_previous_image, 15);
	assert.equal(config.touch_zone_size_next_image, 0);
	update();
	assert.equal(warnings.length, 1);
	assert.match(warnings[0], /touch_zone_size_previous_image, touch_zone_size_next_image/);
	assert.match(warnings[0], /Use 'screensaver_buttons'/);
});

test("the warning points out that an explicit button list takes precedence over a legacy device setting", () => {
	const warnings = [];
	const update = configure(
		() => ({
			profiles: {
				"device.kitchen": { touch_zone_size_next_image: 20 },
				"user.jan": { screensaver_buttons: [] }
			}
		}),
		{ location: { search: "" } },
		{
			debug() {},
			warn(message) {
				warnings.push(message);
			}
		},
		"kitchen",
		"Jan"
	);
	assert.deepEqual(update().screensaver_buttons, []);
	assert.equal(warnings.length, 1);
	assert.match(warnings[0], /touch_zone_size_next_image.*Remove the deprecated options/);
});

test("legacy touch zone warnings reflect settings supplied by config_entity", () => {
	const warnings = [];
	const update = configure(
		() => ({ config_entity: "sensor.wallpanel_config", touch_zone_size_next_image: 15 }),
		{ location: { search: "?wp_touch_zone_size_next_image=25" } },
		{
			debug() {},
			warn(message) {
				warnings.push(message);
			}
		},
		undefined,
		undefined,
		{
			hass: {
				states: {
					"sensor.wallpanel_config": {
						attributes: { wallpanel: { touch_zone_size_next_image: 0, screensaver_buttons: [] } }
					}
				}
			}
		}
	);
	const config = update();
	assert.equal(config.touch_zone_size_next_image, 0);
	assert.deepEqual(config.screensaver_buttons, []);
	assert.equal(warnings.length, 1);
	assert.match(warnings[0], /touch_zone_size_next_image.*Remove the deprecated options/);
});

test(
	"screensaver buttons and info boxes handle input only while the screensaver is active",
	{
		skip:
			available.error?.code === "ENOENT"
				? "Install Chromium or set CHROMIUM_BIN to run browser interaction tests"
				: false
	},
	() => {
		const directory = fs.mkdtempSync(path.join(os.tmpdir(), "wallpanel-interaction-"));
		try {
			const page = path.join(directory, "test.html");
			fs.writeFileSync(
				page,
				`<!doctype html>
<button id="dashboard" style="position:fixed;inset:0;width:100%;height:100%">Dashboard</button>
<pre id="result"></pre>
<script>
${buttonConstants}
const config = { content_interaction: true, show_images: false, control_reactivation_time: 0 };
const warnings = [];
const logger = { debug() {}, purgeMessages() {}, warn(message) { warnings.push(message); } };
const updateConfig = () => panel.updateScreensaverButtons(false);
const isActive = () => true;
const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
const hideAllMessages = () => false;
const getActiveBrowserModPopup = () => null;
let checks = 0;
let cardClicks = 0;
let dashboardClicks = 0;
document.getElementById("dashboard").onclick = () => dashboardClicks++;
function check(condition, message) {
  checks++;
  if (!condition) throw new Error(message);
}
function targetAt(x, y) {
  let target = document.elementFromPoint(x, y);
  while (target?.shadowRoot) {
    const inner = target.shadowRoot.elementFromPoint(x, y);
    if (!inner || inner === target) break;
    target = inner;
  }
  return target;
}
function clickAt(x, y) {
  targetAt(x, y).click();
}
function pressAt(x, y) {
  targetAt(x, y).dispatchEvent(new MouseEvent("click", {
    bubbles: true, composed: true, cancelable: true, clientX: x, clientY: y, detail: 1
  }));
}
function touch(target, type, x, y) {
  const point = new Touch({ target, identifier: 1, clientX: x, clientY: y });
  const event = new TouchEvent(type, {
    bubbles: true, composed: true, cancelable: true, changedTouches: [point],
    touches: type === "touchstart" ? [point] : []
  });
  target.dispatchEvent(event);
  return event;
}
const Panel = new Function(
  "config", "logger", "updateConfig", "isActive", "hideAllMessages", "getActiveBrowserModPopup",
  "return class extends HTMLElement {" + ${JSON.stringify(browserMethods)} + "}"
)(config, logger, updateConfig, isActive, hideAllMessages, getActiveBrowserModPopup);
customElements.define("test-wallpanel", Panel);
const panel = document.createElement("test-wallpanel");
panel.attachShadow({ mode: "open" });
panel.style.cssText = "position:fixed;inset:0;z-index:1000;visibility:hidden;opacity:0;pointer-events:none";
for (const name of [
  "screensaverContainer", "debugBox", "imageOne", "imageTwo", "imageOneContainer", "imageTwoContainer",
  "imageOneInfo", "imageTwoInfo", "infoContainer", "fixedInfoContainer", "infoBoxContent",
  "fixedInfoBoxContent", "infoBoxPosX", "infoBoxPosY", "pauseIndicator", "progressBar", "screensaverButtonLayer"
]) {
  panel[name] = document.createElement("div");
}
panel.screensaverContainer.style.cssText = "position:absolute;inset:0;pointer-events:auto";
panel.screensaverButtonLayer.className = "wallpanel-screensaver-buttons";
panel.screensaverContainer.append(panel.screensaverButtonLayer);
const styles = document.createElement("style");
styles.textContent = screensaverButtonStyles;
panel.shadowRoot.append(styles);
panel.infoContainer.style.cssText = "position:absolute;inset:0;pointer-events:none";
panel.infoBoxContent.style.cssText = "position:absolute;left:100px;top:100px;pointer-events:auto";
panel.fixedInfoContainer.style.cssText = "position:fixed;left:100px;top:200px;pointer-events:none";
panel.fixedInfoBoxContent.style.pointerEvents = "auto";
for (const container of [panel.infoBoxContent, panel.fixedInfoBoxContent]) {
  const card = document.createElement("test-card");
  card.style.pointerEvents = "auto";
  card.attachShadow({ mode: "open" });
  const button = document.createElement("button");
  button.style.cssText = "width:150px;height:50px;pointer-events:auto";
  button.textContent = "Info box action";
  button.onclick = () => cardClicks++;
  card.shadowRoot.append(button);
  container.append(card);
}
panel.fixedInfoContainer.append(panel.fixedInfoBoxContent);
panel.infoContainer.append(panel.infoBoxContent, panel.fixedInfoContainer);
panel.screensaverContainer.append(panel.infoContainer);
panel.shadowRoot.append(panel.screensaverContainer);
panel.screensaverSessionId = 0;
panel.screenWakeLock = { enabled: false };
panel.getActiveMediaElement = () => panel.imageOne;
panel.getMoreInfoDialog = () => undefined;
panel.releaseAllMedia = () => {};
for (const name of [
  "setDefaultStyle", "setDisplayTime", "setupScreensaver", "setScreensaverEntityState", "closeMoreInfoDialog"
]) {
  panel[name] = () => {};
}
panel.createInfoBoxContent = () => panel.updateInfoContainerVisibility();
panel.switchActiveMedia = async () => {};
document.body.append(panel);
(async () => {
  await panel.startScreensaver();
  clickAt(120, 120);
  clickAt(120, 220);
  check(cardClicks === 2, "Both info boxes should be interactive while running");
  panel.handleInteractionEvent(new MouseEvent("mousemove", { clientX: 20, clientY: 20 }));
  check(!panel.screensaverRunning(), "Mouse movement should stop the screensaver");
  check(panel.hasAttribute("inert"), "The stopped screensaver should be inert immediately");
  clickAt(120, 120);
  clickAt(120, 220);
  check(cardClicks === 2, "Stopped info boxes must not receive clicks");
  check(dashboardClicks === 2, "Clicks should reach the dashboard after stopping");
  // A reconfigure must not bring stopped info boxes back into hit testing.
  panel.updateInfoContainerVisibility();
  clickAt(120, 120);
  check(cardClicks === 2 && dashboardClicks === 3, "Reconfiguration must preserve inactive controls");
  // Verify inherited visibility also protects browsers without native inert support.
  panel.removeAttribute("inert");
  clickAt(120, 120);
  clickAt(120, 220);
  check(cardClicks === 2 && dashboardClicks === 5, "Inherited visibility must hide both info boxes");
  await panel.startScreensaver();
  check(!panel.hasAttribute("inert"), "Restarting should restore interaction");
  clickAt(120, 120);
  clickAt(120, 220);
  check(cardClicks === 4, "Both info boxes should work after restarting");
  // Even a custom card explicitly overriding visibility cannot bypass native inert.
  panel.infoBoxContent.firstChild.shadowRoot.querySelector("button").style.visibility = "visible";
  panel.stopScreensaver(1);
  clickAt(120, 120);
  check(cardClicks === 4 && dashboardClicks === 6, "Inert must prevent clicks throughout fade-out");

  for (const type of ["click", "touchstart", "touchend", "touchcancel", "keydown", "wheel"]) {
    window.addEventListener(type, event => panel.handleInteractionEvent(event), { capture: true, passive: false });
  }
  Object.assign(config, { stop_screensaver_on_mouse_click: true, stop_screensaver_on_key_down: true });
  await panel.startScreensaver();
  panel.updateScreensaverButtons(false);
  const layer = panel.screensaverButtonLayer;
  check(layer.childElementCount === 2 && Array.from(layer.children).every(button => button.style.width === "15%"),
    "Omitted legacy options still create two default 15% buttons");
  Object.assign(config, { touch_zone_size_previous_image: 0, touch_zone_size_next_image: 20 });
  panel.updateScreensaverButtons(false);
  const switches = [];
  panel.switchActiveMedia = async (event, direction) => switches.push(event === "next_folder" ? event : direction);
  check(layer.childElementCount === 1 && layer.firstElementChild.style.width === "20%", "Legacy widths include zero");
  panel.updateScreensaverButtons(true);
  check(layer.childElementCount === 0, "Default zones leave interactive iframes unblocked");
  config.touch_zone_size_previous_image = 25;
  panel.updateScreensaverButtons(false);
  const left = layer.firstElementChild;
  const right = layer.lastElementChild;
  check(getComputedStyle(left).backgroundColor === "rgba(0, 0, 0, 0)", "Legacy buttons are transparent");
  pressAt(5, 40);
  pressAt(innerWidth - 5, 40);
  check(switches.join() === "backwards,forwards", "Both zones change playback direction");
  pressAt(120, 120);
  check(cardClicks === 5 && switches.length === 2, "An overlapping interactive card takes precedence");
  panel.getMoreInfoDialog = () => ({});
  pressAt(5, 40);
  check(switches.length === 2, "An open Home Assistant dialog takes precedence");
  panel.getMoreInfoDialog = () => undefined;
  touch(left, "touchstart", 100, 40);
  check(touch(left, "touchend", 15, 40).defaultPrevented, "Swiping across a button suppresses its compatibility click");
  check(switches.join() === "backwards,forwards,forwards", "A swipe on the previous button only goes forward");
  touch(right, "touchstart", innerWidth - 10, 40);
  check(!touch(right, "touchend", innerWidth - 10, 40).defaultPrevented, "A tap allows native click activation");
  pressAt(innerWidth - 10, 40);
  check(switches.length === 4, "A tap followed by its click runs once");

  const actions = [];
  panel.__hass = { callService: async (...args) => actions.push(args) };
  config.screensaver_buttons = [
    { position: { left: 10, top: 10 }, size: { width: 48, height: 48 }, icon: "mdi:chevron-right",
      aria_label: "Next photo", style: { background: "red" }, tap_action: { action: "next-item" } },
    { position: { left: 65, top: 10 }, size: { width: 48, height: 48 }, tap_action: { action: "toggle-pause" } },
    { position: { left: 120, top: 10 }, size: { width: 48, height: 48 }, invisible: true, label: "Lights",
      tap_action: { action: "perform-action", perform_action: "light.turn_on", data: { brightness_pct: 25 },
        target: { entity_id: "light.living_room" } } },
    { position: { left: 175, top: 10 }, size: { width: 48, height: 48 }, tap_action: { action: "stop-screensaver" } },
    { tap_action: { action: "perform-action", perform_action: "invalid" } }
  ];
  panel.updateScreensaverButtons(false);
  const next = layer.firstElementChild;
  check(layer.childElementCount === 4 && warnings.length === 1, "An invalid action does not disable valid buttons");
  check(next.getAttribute("aria-label") === "Next photo" && next.querySelector("ha-icon").getAttribute("icon") === "mdi:chevron-right",
    "An icon-only button has an accessible name");
  check(next.style.width === "48px" && getComputedStyle(next).backgroundColor === "rgb(255, 0, 0)",
    "Pixel sizes and styles apply to custom buttons");
  check(targetAt(innerWidth - 5, 40) !== right && targetAt(5, 40) !== left, "Explicit buttons replace the default zones");
  document.getElementById("dashboard").focus();
  document.getElementById("dashboard").dispatchEvent(new KeyboardEvent("keydown", {
    key: "Tab", bubbles: true, composed: true, cancelable: true
  }));
  check(panel.shadowRoot.activeElement === next, "Tab enters the button layer");
  panel.updateScreensaverButtons(false);
  check(panel.shadowRoot.activeElement === next, "An unchanged button configuration preserves focus");
  next.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
  check(panel.screensaverRunning(), "Enter on a focused button does not dismiss the screensaver");
  panel.mediaListDirection = "backwards";
  next.click();
  await Promise.resolve();
  check(switches.at(-1) === "forwards" && panel.mediaListDirection === "backwards", "A single step preserves direction");
  pressAt(70, 40);
  check(panel.isPaused, "Pause button pauses the slideshow");
  pressAt(70, 40);
  check(!panel.isPaused, "Second click resumes the slideshow");
  pressAt(125, 40);
  check(JSON.stringify(actions) === JSON.stringify([["light", "turn_on", { brightness_pct: 25 },
    { entity_id: "light.living_room" }]]), "A custom button sends the action, data and target to Home Assistant");
  config.control_reactivation_time = 1;
  const stopButton = layer.lastElementChild;
  pressAt(180, 40);
  check(!panel.screensaverRunning() && panel.hasAttribute("inert") && panel.blockEventsUntil > Date.now(),
    "Exit button applies the dashboard input cooldown");
  stopButton.click();
  check(actions.length === 1 && dashboardClicks === 6, "Stopped buttons do not leak clicks to the dashboard");

  await panel.startScreensaver();
  config.screensaver_buttons = [
    { position: { left: 0, bottom: 0 }, size: { width: "100%", height: "10%" }, invisible: true,
      tap_action: { action: "next-folder" } }
  ];
  panel.updateScreensaverButtons(false);
  const folderButton = layer.firstElementChild;
  check(folderButton === targetAt(innerWidth / 2, innerHeight - 5), "The bottom touch zone is hit-testable");
  pressAt(innerWidth / 2, innerHeight - 5);
  check(switches.at(-1) === "next_folder", "Tapping the invisible button requests a folder change");

  config.video_volume = 0;
  config.screensaver_buttons = [
    { position: { left: 10, top: 10 }, size: { width: 56, height: 56 }, icon: "mdi:volume-off",
      tap_action: { action: "toggle-video-sound", volume_percent: 30 } },
    { tap_action: { action: "toggle-video-sound", volume_percent: 101 } }
  ];
  panel.updateScreensaverButtons(false);
  const sound = layer.firstElementChild;
  const icon = sound.querySelector("ha-icon");
  check(layer.childElementCount === 1 && warnings.at(-1).includes("volume_percent"), "Invalid volume is rejected");
  panel.imageOne = document.createElement("video");
  panel.imageOne.play = async () => {};
  panel.startPlayingActiveMedia();
  check(panel.imageOne.volume === 0 && sound.getAttribute("aria-pressed") === "false", "Sound starts off");
  pressAt(30, 30);
  check(panel.imageOne.volume === 0.3 && sound.getAttribute("aria-pressed") === "true" &&
    icon.getAttribute("icon") === "mdi:volume-medium", "A tap sets the active video's volume to 30%");
  panel.imageOne.volume = 1;
  panel.startPlayingActiveMedia();
  check(panel.imageOne.volume === 0.3, "The volume carries over when a video buffer is reused");
  pressAt(30, 30);
  check(panel.imageOne.volume === 0 && icon.getAttribute("icon") === "mdi:volume-off", "A second tap silences the video");
  pressAt(30, 30);
  panel.stopScreensaver();
  config.video_volume = 0.6;
  panel.switchActiveMedia = async () => panel.startPlayingActiveMedia();
  await panel.startScreensaver();
  check(panel.imageOne.volume === 0.6 && sound.getAttribute("aria-pressed") === "true",
    "Restart restores the configured volume and refreshes the cached button");
  pressAt(30, 30);
  check(panel.imageOne.volume === 0, "The first tap silences a video that starts with sound on");
  panel.switchActiveMedia = async (event, direction) => switches.push(event === "next_folder" ? event : direction);

  config.screensaver_buttons = [];
  panel.updateScreensaverButtons(false);
  check(layer.childElementCount === 0, "An empty list disables all buttons");
  const background = targetAt(innerWidth / 2, 40);
  touch(background, "touchstart", innerWidth / 2, 40);
  touch(background, "touchend", innerWidth / 2 + 50, 40);
  check(switches.at(-1) === "backwards", "Disabling buttons leaves swipe navigation available");
  // Simulate a browser changing a previously delivered Touch object's coordinates (#619).
  for (const [offset, direction] of [[-50, "forwards"], [50, "backwards"]]) {
    const point = { identifier: 1, clientX: innerWidth / 2, clientY: 40 };
    panel.handleInteractionEvent({ type: "touchstart", touches: [point] });
    point.clientX += offset;
    const previousCount = switches.length;
    check(touch(background, "touchend", point.clientX, point.clientY).defaultPrevented,
      "A swipe suppresses its compatibility click even if the start touch changes");
    check(switches.length === previousCount + 1 && switches.at(-1) === direction && panel.screensaverRunning(),
      "A swipe uses the original coordinates and keeps the screensaver running");
  }
  pressAt(innerWidth / 2, innerHeight - 5);
  pressAt(innerWidth / 2, innerHeight - 5);
  pressAt(innerWidth / 2, innerHeight - 5);
  check(config.debug === true && panel.screensaverRunning(), "The background debug shortcut still works");
  config.debug = false;
  config.media_loading_indicator_delay = 0;
  panel.mediaLoadingIndicator = document.createElement("div");
  panel.mediaLoadingIndicator.className = "wallpanel-media-loading";
  panel.mediaLoadingIndicator.hidden = true;
  panel.screensaverContainer.append(panel.mediaLoadingIndicator);
  delete panel.switchActiveMedia;
  let finish;
  panel.runMediaSwitch = () => new Promise(resolve => { finish = resolve; });
  const pending = panel.nextMedia();
  await new Promise(resolve => setTimeout(resolve, 10));
  const spinner = panel.mediaLoadingIndicator;
  check(!spinner.hidden && spinner.getBoundingClientRect().width > 0, "Manual loading shows the spinner");
  check(getComputedStyle(spinner, "::before").animationName === "wp-loading-spin", "Spinner animates");
  check(getComputedStyle(spinner).pointerEvents === "none", "Spinner leaves navigation usable");
  finish();
  await pending;
  check(spinner.hidden, "Spinner disappears after the switch");
  document.getElementById("result").textContent = "PASS " + checks + " browser checks";
})().catch(error => {
  document.getElementById("result").textContent = "FAIL " + error.stack;
});
</script>`
			);
			const result = spawnSync(
				chromium,
				[
					"--headless",
					"--no-sandbox",
					"--disable-gpu",
					"--disable-background-networking",
					"--no-first-run",
					"--no-default-browser-check",
					"--disable-extensions",
					`--user-data-dir=${path.join(directory, "profile")}`,
					"--virtual-time-budget=2000",
					"--dump-dom",
					pathToFileURL(page).href
				],
				{ encoding: "utf8", timeout: 20000, maxBuffer: 1024 * 1024 }
			);
			assert.equal(result.status, 0, result.stderr || result.error?.message);
			const output = result.stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/)?.[1];
			assert.match(output || "", /^PASS \d+ browser checks$/, output || result.stderr);
		} finally {
			fs.rmSync(directory, { recursive: true, force: true });
		}
	}
);
