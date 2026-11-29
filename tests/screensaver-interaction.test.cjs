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
	methods("async startScreensaver(", "updateScreensaver("),
	methods("handleInteractionEvent(", "\n\t}\n\n\tif (!customElements")
].join("\n");

test(
	"hidden info boxes cannot receive clicks after mouse dismissal, and work again on restart",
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
const config = { content_interaction: true, show_images: false, control_reactivation_time: 0 };
const logger = { debug() {} };
const updateConfig = () => {};
const isActive = () => true;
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
function clickAt(x, y) {
  let target = document.elementFromPoint(x, y);
  while (target?.shadowRoot) {
    const inner = target.shadowRoot.elementFromPoint(x, y);
    if (!inner || inner === target) break;
    target = inner;
  }
  target.click();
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
  "fixedInfoBoxContent", "infoBoxPosX", "infoBoxPosY", "pauseIndicator"
]) {
  panel[name] = document.createElement("div");
}
panel.screensaverContainer.style.cssText = "position:absolute;inset:0;pointer-events:auto";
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
panel.isContentInteractionEvent = () => false;
panel.releaseAllMedia = () => {};
for (const name of ["setDefaultStyle", "setDisplayTime", "setupScreensaver", "setScreensaverEntityState", "closeMoreInfoDialog"]) {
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
