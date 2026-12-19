import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { THEME_MAP } from "../extensions/themeMap.ts";

// Exercise the actual nested renderer without opening sockets or messaging agents.
// Pi supplies these dependencies at runtime; use the installed host's TUI helpers.
const piPath = Bun.which("pi");
if (!piPath) throw new Error("Pi must be installed to test its TUI renderer");
const launcher = realpathSync(piPath);
const installRoot = process.env.PI_MANAGED_INSTALL_ROOT ?? join(dirname(launcher), "../install");
const versionFile = join(installRoot, "current-version");
const hostEntry = existsSync(versionFile)
	? realpathSync(join(installRoot, "releases", readFileSync(versionFile, "utf8").trim(), "node_modules/.bin/pi"))
	: launcher;
const hostRequire = createRequire(hostEntry);
const { visibleWidth, truncateToWidth } = hostRequire("@earendil-works/pi-tui");
const source = readFileSync(new URL("../extensions/coms.ts", import.meta.url), "utf8");
const start = source.indexOf("\tfunction renderPool(");
const end = source.indexOf("\n\tfunction installPoolWidget(", start);
if (start < 0 || end < 0) throw new Error("Pool renderer not found");
const renderer = new Bun.Transpiler({ loader: "ts" }).transformSync(source.slice(start, end));
const theme = { fg: (_token: string, text: string) => `\x1b[36m${text}\x1b[0m` };
const plain = (line: string) => line.replace(/\x1b\[[0-9;]*m/g, "");

function render(options: { width?: number; name?: string; peers?: any[]; registry?: any[]; includeExplicit?: boolean; project?: string } = {}) {
	const context = {
		identity: { session_id: "self", name: options.name ?? "user", color: "#ffffff", project: "default" },
		displayProject: options.project ?? null,
		includeExplicit: options.includeExplicit ?? false,
		peerCards: new Map((options.peers ?? []).map(peer => [peer.session_id, peer])),
		readAllRegistryEntries: () => options.registry ?? [],
		readAllRegistryEntriesAcrossProjects: () => options.registry ?? [],
		visibleWidth, truncateToWidth,
		hexFg: (_hex: string, text: string) => `\x1b[37m${text}\x1b[0m`,
		abbreviateModel: (model: string) => model,
		theme,
		width: options.width ?? 80,
	};
	return runInNewContext(renderer + "\nrenderPool(width, theme)", context) as string[];
}

const peer = (session_id: string, name = session_id) => ({ session_id, name, model: "gpt", color: "#ffffff", purpose: "long purpose", context_used_pct: 14 });

describe("compact local coms pool", () => {
	test("renders two peers in one line, keeping the current identity", () => {
		const lines = render({ peers: [peer("gemini"), peer("gpt")] });
		expect(lines).toHaveLength(1);
		expect(plain(lines[0])).toContain("coms ━ 2 peers");
		expect(plain(lines[0])).toEndWith(" user ━┓");
		expect(plain(lines[0])).not.toContain("long purpose");
		expect(visibleWidth(lines[0])).toBe(80);
	});

	test("empty pool stays one line", () => {
		const lines = render();
		expect(lines).toHaveLength(1);
		expect(plain(lines[0])).toContain("0 peers");
	});

	test("excludes self and hidden explicit agents, deduplicates registry peers", () => {
		const lines = render({ peers: [peer("self"), peer("a")], registry: [peer("self"), peer("a"), peer("b"), { ...peer("hidden"), explicit: true }] });
		expect(plain(lines[0])).toContain("2 peers");
	});

	test("preserves same-name registry deduplication and explicit opt-in", () => {
		expect(plain(render({ peers: [peer("a", "dev")], registry: [peer("b", "dev")] })[0])).toContain("1 peer");
		expect(plain(render({ registry: [{ ...peer("hidden"), explicit: true }], includeExplicit: true })[0])).toContain("1 peer");
	});

	test("handles narrow widths and Unicode identities without overflow", () => {
		for (const width of [0, 1, 8, 12, 24, 40, 80]) {
			const lines = render({ width, name: "用户🦊e\u0301".repeat(8), peers: [peer("a")] });
			expect(lines).toHaveLength(1);
			expect(visibleWidth(lines[0])).toBeLessThanOrEqual(width);
		}
	});

	test("fits a short Unicode identity exactly", () => {
		const lines = render({ name: "用户🦊" });
		expect(visibleWidth(lines[0])).toBe(80);
		expect(plain(lines[0])).toEndWith(" 用户🦊 ━┓");
	});
});

test("project inherits global theme and local coms defaults to Latte", () => {
	const settings = JSON.parse(readFileSync(new URL("../.pi/settings.json", import.meta.url), "utf8"));
	expect(settings).not.toHaveProperty("theme");
	expect(THEME_MAP.coms).toBe("catppuccin-latte");
});
