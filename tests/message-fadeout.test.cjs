const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(
  path.join(__dirname, "../wallpanel-src.js"),
  "utf8",
);
const readMessages = new Function(
  "getComputedStyle",
  "setTimeout",
  "clearTimeout",
  `${source.slice(source.indexOf("let messageContainer = null;"), source.indexOf("const logger = {"))}
	return hideMessage;`,
);

function fixture(
  styles = {
    transitionProperty: "all",
    transitionDuration: "0.4s",
    transitionDelay: "0s",
  },
) {
  const timers = new Map();
  let scheduled = 0;
  let removed = 0;
  let hideCount = 0;
  const message = new EventTarget();
  message.isConnected = true;
  message.classList = {
    remove(name) {
      assert.equal(name, "show");
      hideCount++;
    },
  };
  message.remove = () => {
    removed++;
    message.isConnected = false;
  };
  const hideMessage = readMessages(
    () => styles,
    (callback, delay) => {
      timers.set(++scheduled, { callback, delay });
      return scheduled;
    },
    (id) => timers.delete(id),
  );
  function transitionEnd(propertyName) {
    message.dispatchEvent(
      Object.assign(new Event("transitionend"), { propertyName }),
    );
  }
  function runFallback() {
    assert.equal(timers.size, 1);
    timers.values().next().value.callback();
  }
  return {
    hide: () => hideMessage(message),
    runFallback,
    transitionEnd,
    timers,
    removed: () => removed,
    hideCount: () => hideCount,
  };
}

test("a dismissed notification is removed even if transitionend never fires", () => {
  const notice = fixture();
  notice.hide();
  notice.hide();
  assert.equal(notice.hideCount(), 1);
  assert.equal(notice.removed(), 0);
  notice.runFallback();
  notice.hide();
  assert.equal(notice.removed(), 1);
  assert.equal(notice.timers.size, 0);
});

test("native opacity completion clears the fallback and ignores other properties", () => {
  const notice = fixture();
  notice.hide();
  notice.transitionEnd("transform");
  assert.equal(notice.removed(), 0);
  notice.transitionEnd("opacity");
  notice.transitionEnd("opacity");
  assert.equal(notice.removed(), 1);
  assert.equal(notice.timers.size, 0);
});

test("the fallback respects configured transition delays and disabled transitions", () => {
  const delayed = fixture({
    transitionProperty: "opacity, transform",
    transitionDuration: "1s, 2s",
    transitionDelay: "0.2s",
  });
  delayed.hide();
  assert.ok(delayed.timers.values().next().value.delay >= 2200);
  const disabled = fixture({
    transitionProperty: "none",
    transitionDuration: "1s",
    transitionDelay: "0.2s",
  });
  disabled.hide();
  assert.equal(disabled.timers.values().next().value.delay, 0);
  disabled.runFallback();
  assert.equal(disabled.removed(), 1);
});
