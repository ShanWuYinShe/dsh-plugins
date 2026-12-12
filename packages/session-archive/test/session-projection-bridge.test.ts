import { describe, expect, it } from "vitest";
import type { SessionHeader } from "@deepseek-ai/dsh-session";
import { resolveCachedArchiveTitle, SESSION_PROJECTION_CACHE_SERVICE } from "../src/session-projection-bridge.js";

/**
 * sessionProjectionCache 桥契约回归（0.3.0-alpha.1 读面）。
 *
 * 该模块是归档列表「标题零 I/O 读取」的唯一探测入口，判据：
 * 1. **只认 ctx.get**（真实 ctx 是 Proxy，未声明 inject 的服务直接读属性即抛）；
 * 2. **缺席/异形/抛错一律 undefined**：调用方据此回落 sessionQuery/直读，
 *    可选探测不得连累 list() 整单失败；
 * 3. **只认新读面**：checkpointRowsForHeader(header, { acceptLowerFormatVersion: true })
 *    返回的未解码行里，title 行须 ver 等于官方 title 状态版本（1）且 val 为
 *    非空字符串或 null（官方 State Map 的 schema 口径）；null 是「缓存明确无标题」
 *    的有效事实，ver 不符/空串/异形值一律按未命中回落。
 */

const header = { id: "s1", cwd: "/proj", createdAt: 1 } as unknown as SessionHeader;
const titleRow = (val: unknown, ver: unknown = 1) => ({ ver, seq: 0, val });

describe("resolveCachedArchiveTitle", () => {
  it("服务键是字面量 sessionProjectionCache（钉死，防改名后探测静默落空）", () => {
    expect(SESSION_PROJECTION_CACHE_SERVICE).toBe("sessionProjectionCache");
  });

  it("形状正确时返回零 I/O 标题读取函数，且带 acceptLowerFormatVersion 调用", () => {
    const seen: Array<{ header: unknown; options: unknown }> = [];
    const service = {
      checkpointRowsForHeader: (meta: SessionHeader, options?: unknown) => {
        seen.push({ header: meta, options });
        return { title: titleRow("缓存标题") };
      },
    };
    const read = resolveCachedArchiveTitle((name: string) => {
      expect(name).toBe("sessionProjectionCache");
      return service;
    });
    expect(typeof read).toBe("function");
    expect(read!(header)).toBe("缓存标题");
    expect(seen.length).toBe(1);
    expect(seen[0]!.header).toBe(header);
    expect(seen[0]!.options).toEqual({ acceptLowerFormatVersion: true });
  });

  it("缓存明确无标题（null）原样返回，不触发回退", () => {
    const read = resolveCachedArchiveTitle(() => ({
      checkpointRowsForHeader: () => ({ title: titleRow(null) }),
    }));
    expect(read!(header)).toBeNull();
  });

  it("缓存无行/无 title 行 → undefined（调用方回退批量/直读）", () => {
    for (const rows of [undefined, null, {}, { other: titleRow("x") }]) {
      const read = resolveCachedArchiveTitle(() => ({ checkpointRowsForHeader: () => rows }));
      expect(read!(header), JSON.stringify(rows)).toBeUndefined();
    }
  });

  it("标题值异形（非字符串/null、空串）→ undefined", () => {
    for (const odd of [1, {}, [], true, "", undefined]) {
      const read = resolveCachedArchiveTitle(() => ({ checkpointRowsForHeader: () => ({ title: titleRow(odd) }) }));
      expect(read!(header), String(odd)).toBeUndefined();
    }
  });

  it("title 行状态版本不符（官方 State Map 会跳过的行）→ undefined", () => {
    for (const ver of [0, 2, "1", undefined, null]) {
      const read = resolveCachedArchiveTitle(() => ({ checkpointRowsForHeader: () => ({ title: { ver, seq: 0, val: "标题" } }) }));
      expect(read!(header), String(ver)).toBeUndefined();
    }
  });

  it("读取抛错（坏缓存行）→ undefined，不把异常透给 list()", () => {
    const read = resolveCachedArchiveTitle(() => ({
      checkpointRowsForHeader: () => { throw new Error("corrupt row"); },
    }));
    expect(read!(header)).toBeUndefined();
  });

  it("服务缺席（undefined/null/非对象）→ undefined", () => {
    for (const absent of [undefined, null, 0, "str", true]) {
      expect(resolveCachedArchiveTitle(() => absent), String(absent)).toBeUndefined();
    }
  });

  it("形状不符（读面缺失或不是函数）→ undefined", () => {
    for (const malformed of [{}, { checkpointRowsForHeader: 1 }, { checkpointRowsForHeader: "x" }]) {
      expect(resolveCachedArchiveTitle(() => malformed), JSON.stringify(malformed)).toBeUndefined();
    }
  });

  it("get 本身抛错 / 极简 ctx 连 get 都没有 → undefined", () => {
    expect(resolveCachedArchiveTitle(() => { throw new Error("cannot get property without inject"); })).toBeUndefined();
    for (const noGet of [undefined, null, {}, 1, "get"]) {
      expect(resolveCachedArchiveTitle(noGet), String(noGet)).toBeUndefined();
    }
  });
});
