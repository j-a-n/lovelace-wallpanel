const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

// The view class lives inside initWallpanel(). Run its actual playlist method
// without requiring Home Assistant's custom elements or a browser.
const source = fs.readFileSync(path.join(__dirname, "../wallpanel-src.js"), "utf8");
const start = source.indexOf("\t\tasync updateMediaListFromImmichAPI() {");
const end = source.indexOf("\t\tfillPlaceholders(url) {", start);
assert.ok(start >= 0 && end > start, "Immich playlist method must be present");
const makeUpdate = new Function(
	"config",
	"logger",
	"addToMediaInfoCache",
	`return ({${source.slice(start, end)}}).updateMediaListFromImmichAPI;`
);

const captionStart = source.indexOf("\t\tsetMediaDataInfo(mediaElement = null) {");
const captionEnd = source.indexOf("\t\tclearMediaListRetry() {", captionStart);
assert.ok(captionStart >= 0 && captionEnd > captionStart, "Media info method must be present");
const makeCaption = new Function(
	"config",
	"logger",
	"mediaInfoCache",
	"mediaSourceType",
	"elHass",
	`return ({${source.slice(captionStart, captionEnd)}}).setMediaDataInfo;`
);

function caption(cache, url, template) {
	const element = () => ({ style: {}, innerHTML: "" });
	const wp = {
		imageOne: { infoCacheUrl: url, mediaUrl: url },
		imageTwo: {},
		imageOneInfo: element(),
		imageTwoInfo: element(),
		imageOneInfoContainer: element(),
		imageTwoInfoContainer: element(),
		mediaIndex: 0,
		mediaList: [url],
		fetchAddressData() {}
	};
	const config = { show_image_info: true, image_info_template: template, image_url: "immich+https://example.test/api" };
	const elHass = { hass: { locale: { language: "en-GB" } } };
	makeCaption(config, { debug() {} }, cache, () => "immich-api", elHass).call(wp, wp.imageOne);
	return wp.imageOneInfo.innerHTML;
}

const tag = (id, value) => ({ id, value, name: value.split("/").at(-1) });
const asset = (id, ownerId = "owner") => ({
	id,
	ownerId,
	type: "IMAGE",
	width: 1000,
	height: 1000,
	isEdited: false,
	exifInfo: {},
	originalFileName: `${id}.jpg`
});

async function playlist(accounts, overrides = {}) {
	const requests = [];
	const warnings = [];
	const config = {
		immich_api_keys: Object.keys(accounts),
		image_url: "immich+https://example.test/api",
		immich_exclude_tag_names: ["Private"],
		immich_shared_albums: true,
		immich_album_names: [],
		media_order: "sorted",
		media_list_max_size: 100,
		...overrides
	};
	const wp = {
		screensaverContainer: { clientWidth: 1920, clientHeight: 1080 },
		mediaList: [],
		async _immichFetch(url, key, options = {}) {
			const account = accounts[key];
			const route = new URL(url).pathname.replace(/^\/api/, "");
			const body = options.body ? JSON.parse(options.body) : null;
			requests.push({ key, route, body });
			const error = account.fail?.(route, body);
			if (error) throw new Error(error);
			if (route === "/tags") return structuredClone(account.tags || []);
			if (route === "/users/me") return { id: account.userId || "owner" };
			if (route === "/server/version") return { major: 3 };
			if (route === "/albums") return [{ id: "album", albumName: "Selected" }];
			if (route === "/memories") return structuredClone(account.memories || []);
			if (route === "/search/metadata") {
				if (body.tagIds) {
					assert.equal(body.tagIds.length, 1, "Search tags separately to preserve union semantics");
					const pages = account.tagPages?.[body.tagIds[0]] || [[]];
					const items = pages[body.page - 1] || [];
					return {
						assets: {
							items: structuredClone(items),
							nextPage: body.page < pages.length ? String(body.page + 1) : null
						}
					};
				}
				assert.deepEqual(body.albumIds, ["album"]);
				return {
					assets: { items: structuredClone(account.assets), nextPage: null }
				};
			}
			if (route.startsWith("/assets/")) {
				const id = route.slice("/assets/".length);
				const original =
					account.assetDetails?.[id] ||
					(account.assets || []).find((entry) => entry.id === id) ||
					(account.memories || []).flatMap((memory) => memory.assets || []).find((entry) => entry.id === id);
				assert.ok(original, `Unexpected asset detail request: ${id}`);
				return structuredClone({
					...original,
					tags: account.assetTags?.[id] || []
				});
			}
			throw new Error(`Unexpected request: ${route}`);
		}
	};
	const logger = {
		debug() {},
		info() {},
		error() {},
		warning: (...args) => warnings.push(args)
	};
	const cache = new Map();
	await makeUpdate(config, logger, (url, info) => cache.set(url, info)).call(wp);
	return {
		ids: wp.mediaList.map((url) => url.match(/\/assets\/([^/]+)\//)[1]).sort(),
		details: requests.filter(({ route }) => route.startsWith("/assets/")),
		requests,
		warnings,
		cache
	};
}

test("bulk exclusions use full paths and union all pages without fetching asset details", async () => {
	const assets = [asset("first"), asset("second"), asset("third"), asset("keep")];
	const result = await playlist(
		{
			key: {
				assets,
				tags: [tag("private", "Family/Private"), tag("hidden", "Hidden"), tag("other", "Work/Private")],
				tagPages: {
					private: [[assets[0]], [assets[1]]],
					hidden: [[assets[2]]]
				}
			}
		},
		{ immich_exclude_tag_names: ["family/private", "hidden"] }
	);
	assert.deepEqual(result.ids, ["keep"]);
	assert.equal(result.details.length, 0);
	assert.equal(result.requests.filter(({ body }) => body?.tagIds).length, 3);
});

test("a leaf name does not match an unrelated full tag path", async () => {
	const photo = asset("keep");
	const result = await playlist({
		key: {
			assets: [photo],
			tags: [tag("nested", "Family/Private")],
			tagPages: { nested: [[photo]] }
		}
	});
	assert.deepEqual(result.ids, ["keep"]);
	assert.equal(result.details.length, 0);
});

test("parent searches check exact tags instead of excluding descendants automatically", async () => {
	const assets = [asset("parent"), asset("child"), asset("untagged")];
	const parent = tag("parent-tag", "Private");
	const child = tag("child-tag", "Private/Family");
	const result = await playlist({
		key: {
			assets,
			tags: [parent, child],
			tagPages: { "parent-tag": [[assets[0], assets[1]]] },
			assetTags: { parent: [parent], child: [child] }
		}
	});
	assert.deepEqual(result.ids, ["child", "untagged"]);
	assert.deepEqual(result.details.map(({ route }) => route).sort(), ["/assets/child", "/assets/parent"]);
});

test("shared assets use detail tags even when their owner has no tags in this account", async () => {
	const assets = [asset("own"), asset("private", "other-user"), asset("public", "other-user")];
	const result = await playlist({
		key: { assets, assetTags: { private: [tag("foreign", "Private")] } }
	});
	assert.deepEqual(result.ids, ["own", "public"]);
	assert.deepEqual(result.details.map(({ route }) => route).sort(), ["/assets/private", "/assets/public"]);
});

for (const route of ["/tags", "/users/me"]) {
	test(`missing permission for ${route} falls back to detail filtering`, async () => {
		const result = await playlist({
			key: {
				assets: [asset("private"), asset("public")],
				tags: [tag("private-tag", "Private")],
				assetTags: { private: [tag("private-tag", "Private")] },
				fail: (requestRoute) => requestRoute === route && "403: missing permission"
			}
		});
		assert.deepEqual(result.ids, ["public"]);
		assert.equal(result.details.length, 2);
		assert.equal(result.warnings.length, 1);
	});
}

test("a partial bulk search failure discards its results before falling back", async () => {
	const assets = [asset("private"), asset("public")];
	const result = await playlist({
		key: {
			assets,
			tags: [tag("private-tag", "Private")],
			tagPages: { "private-tag": [[assets[1]], [assets[0]]] },
			assetTags: { private: [tag("private-tag", "Private")] },
			fail: (route, body) => route === "/search/metadata" && body.tagIds && body.page === 2 && "Search failed"
		}
	});
	assert.deepEqual(result.ids, ["public"]);
	assert.equal(result.details.length, 2);
});

test("tag lookup state is scoped to each API key", async () => {
	const first = asset("excluded", "first-owner");
	const result = await playlist({
		first: {
			userId: "first-owner",
			assets: [first],
			tags: [tag("private", "Private")],
			tagPages: { private: [[first]] }
		},
		second: { userId: "second-owner", assets: [asset("keep", "second-owner")] }
	});
	assert.deepEqual(result.ids, ["keep"]);
	assert.equal(result.details.length, 0);
});

test("disabled exclusions do not add tag or user lookups", async () => {
	const result = await playlist({ key: { assets: [asset("keep")] } }, { immich_exclude_tag_names: [] });
	assert.deepEqual(result.ids, ["keep"]);
	assert.equal(result.details.length, 0);
	assert.ok(!result.requests.some(({ route }) => route === "/tags" || route === "/users/me"));
});

test("maps Immich exifInfo to standard EXIF and location tags while preserving camelCase keys", async () => {
	const photo = {
		...asset("photo1"),
		exifInfo: {
			dateTimeOriginal: "2023-08-15T14:32:10.000Z",
			city: "Munich",
			state: "Bavaria",
			country: "Germany",
			make: "Sony",
			model: "A7IV",
			latitude: -33.8688,
			longitude: 151.2093
		}
	};
	const result = await playlist({ key: { assets: [photo] } }, { immich_exclude_tag_names: [] });
	const [, info] = [...result.cache.entries()][0];
	assert.equal(info.DateTimeOriginal, "2023-08-15T14:32:10.000Z");
	assert.equal(info.dateTimeOriginal, "2023-08-15T14:32:10.000Z");
	assert.equal(info.City, "Munich");
	assert.equal(info.city, "Munich");
	assert.equal(info.State, "Bavaria");
	assert.equal(info.Country, "Germany");
	assert.equal(info.Make, "Sony");
	assert.equal(info.Model, "A7IV");
	assert.deepEqual(info.GPSLatitude, [33.8688]);
	assert.equal(info.GPSLatitudeRef, "S");
	assert.deepEqual(info.GPSLongitude, [151.2093]);
	assert.equal(info.GPSLongitudeRef, "E");
});

test("shows Immich photos with the local time of the place where they were taken", async () => {
	const photo = {
		...asset("photo1"),
		// 20:30 in New York
		localDateTime: "2023-08-15T20:30:00.000Z",
		exifInfo: { dateTimeOriginal: "2023-08-16T00:30:00+00:00", timeZone: "America/New_York" }
	};
	const undated = {
		...asset("photo2"),
		localDateTime: "2023-08-15T20:30:00.000Z",
		exifInfo: { dateTimeOriginal: null }
	};
	const result = await playlist({ key: { assets: [photo, undated] } }, { immich_exclude_tag_names: [] });
	const [info, undatedInfo] = [...result.cache.values()];
	assert.equal(info.DateTimeOriginal, "2023-08-15T20:30:00.000Z");
	assert.equal(info.dateTimeOriginal, "2023-08-16T00:30:00+00:00");
	assert.equal(undatedInfo.DateTimeOriginal, undefined);
});

test("does not shift the caption of Immich photos to the time zone of the panel", async (t) => {
	const panelZone = process.env.TZ;
	t.after(() => {
		if (panelZone === undefined) delete process.env.TZ;
		else process.env.TZ = panelZone;
	});
	const photo = {
		...asset("photo1"),
		// 02:30 in New York. This time does not exist in Berlin, where the clocks moved forward that night.
		localDateTime: "2026-03-29T02:30:00.000Z",
		exifInfo: { dateTimeOriginal: "2026-03-29T06:30:00+00:00", timeZone: "America/New_York" }
	};
	const { cache } = await playlist({ key: { assets: [photo] } }, { immich_exclude_tag_names: [] });
	const [url] = cache.keys();
	const time = "!options=hour:2-digit,minute:2-digit";
	for (const [zone, original] of [
		["Europe/Berlin", "08:30"],
		["America/Los_Angeles", "23:30"],
		["Pacific/Auckland", "19:30"]
	]) {
		process.env.TZ = zone;
		assert.match(caption(cache, url, `\${DateTimeOriginal${time}}`), /\b02:30$/, zone);
		assert.equal(caption(cache, url, "${DateTimeOriginal}"), "29/03/2026", zone);
		// The UTC timestamp keeps its own tag
		assert.match(caption(cache, url, `\${dateTimeOriginal${time}}`), new RegExp(`\\b${original}$`), zone);
	}
});

test("passes immich_taken_after and immich_taken_before to metadata search", async () => {
	const result = await playlist(
		{ key: { assets: [asset("keep")] } },
		{
			immich_exclude_tag_names: [],
			immich_taken_after: "2013-10-01T00:00:00.000Z",
			immich_taken_before: "2025-12-31T23:59:59.999Z"
		}
	);
	const searchReq = result.requests.find(({ route }) => route === "/search/metadata");
	assert.equal(searchReq.body.takenAfter, "2013-10-01T00:00:00.000Z");
	assert.equal(searchReq.body.takenBefore, "2025-12-31T23:59:59.999Z");
	assert.equal(searchReq.body.withExif, true);
});

test("applies immich_taken_after and immich_taken_before to memory assets", async () => {
	const now = Date.now();
	const memoryWindow = {
		showAt: new Date(now - 3600_000).toISOString(),
		hideAt: new Date(now + 3600_000).toISOString()
	};
	const beforeRange = {
		...asset("photo-2010"),
		exifInfo: { dateTimeOriginal: "2010-11-22T10:00:00.000Z" }
	};
	const beforeRangeFileCreatedNoExif = {
		...asset("photo-2012-filecreated"),
		fileCreatedAt: "2012-11-22T10:00:00.000Z",
		exifInfo: undefined
	};
	const beforeRangeViaDetails = {
		...asset("photo-2010-details"),
		exifInfo: undefined
	};
	const inRangeExif = {
		...asset("photo-2022"),
		exifInfo: { dateTimeOriginal: "2022-11-22T10:00:00.000Z" }
	};
	const inRangeFileCreated = {
		...asset("photo-2023-filecreated"),
		fileCreatedAt: "2023-11-22T10:00:00.000Z",
		exifInfo: { dateTimeOriginal: "2018-11-22T10:00:00.000Z" }
	};
	const afterRange = {
		...asset("photo-2026"),
		exifInfo: { dateTimeOriginal: "2026-11-22T10:00:00.000Z" }
	};
	const undated = asset("photo-undated");
	const skippedYearAsset = {
		...asset("photo-2010-skipped-memory"),
		exifInfo: undefined
	};

	const result = await playlist(
		{
			key: {
				memories: [
					{
						...memoryWindow,
						data: { year: 2010 },
						assets: [skippedYearAsset]
					},
					{
						...memoryWindow,
						assets: [
							beforeRange,
							beforeRangeFileCreatedNoExif,
							beforeRangeViaDetails,
							inRangeExif,
							inRangeFileCreated,
							afterRange,
							undated
						]
					}
				],
				assetDetails: {
					"photo-2010-details": {
						...asset("photo-2010-details"),
						exifInfo: { dateTimeOriginal: "2010-05-01T08:00:00.000Z" }
					}
				}
			}
		},
		{
			immich_exclude_tag_names: [],
			immich_memories: true,
			immich_taken_after: "2020-01-01T00:00:00.000Z",
			immich_taken_before: "2025-12-31T23:59:59.999Z"
		}
	);
	assert.deepEqual(result.ids, ["photo-2022", "photo-2023-filecreated"]);
	assert.deepEqual(
		result.details.map(({ route }) => route),
		["/assets/photo-2010-details"]
	);
});

test("rejects invalid immich_taken_after or immich_taken_before dates before loading media", async () => {
	const failOnAnyRequest = () => "Unexpected API call for invalid date";
	await assert.rejects(
		() =>
			playlist(
				{ key: { memories: [], fail: failOnAnyRequest } },
				{ immich_exclude_tag_names: [], immich_memories: true, immich_taken_after: "not-a-date" }
			),
		(error) => /Invalid immich_taken_after date/.test(error.message) && error.noRetry === true
	);
	await assert.rejects(
		() =>
			playlist(
				{ key: { assets: [asset("keep")], fail: failOnAnyRequest } },
				{ immich_exclude_tag_names: [], immich_taken_before: "2025-13-45" }
			),
		(error) => /Invalid immich_taken_before date/.test(error.message) && error.noRetry === true
	);
});
