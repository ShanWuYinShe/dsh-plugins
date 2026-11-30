/**
 * ArchivePanel.tsx — 侧边栏归档面板：只负责渲染。
 *
 * 状态与行为见 ./useArchivePanel.js（2026-10-08 拆出）。本函数的渲染体是
 * 拆分前逐字保留的，仅把原来同作用域的局部名改为从 hook 返回值解构。
 *
 * @module @chaoset/session-archive/client/ArchivePanel
 */

import * as React from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
// type-only：把 sidebar 的 SlotMap 声明（sidebar.footer.action 的 owner props）
// 并入本编译单元；运行期不 import 该包（slot 由宿主 sidebar 提供）。
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import { ARCHIVE_PAGE_SIZE } from './archive-entries.js'
import { useArchivePanel } from './useArchivePanel.js'
import { ArchiveRow } from './ArchiveRow.js'
import { ArchiveBadge } from './ArchiveBadge.js'
import { ArchiveHeader } from './ArchiveHeader.js'
import { ArchiveToolbar } from './ArchiveToolbar.js'
import { ArchiveDeleteAck } from './ArchiveDeleteAck.js'
import type { ArchivePanelInjected } from './panel-types.js'
import { NS } from './locales.js'

/**
 * 槽位组件 props 的官方组合（RULE-065/066）：owner 运行时份额
 * （sidebar.footer.action 的 { wide }）+ 本插件 inject 工厂的业务面 +
 * locale 命名空间坐席。各份额都从单一来源推导，组件不手写副本。
 */
export type ArchivePanelComponentProps =
  PropsRuntime<'sidebar.footer.action'>
  & InjectFace<ArchivePanelInjected>
  & PropsLocale<typeof NS>

export function ArchivePanel(props: ArchivePanelComponentProps) {
  const {
    t,
    collapsed,
    badgeRef,
    iconOnly,
    rootRef,
    open,
    openPanel,
    reopen,
    closing,
    closePanel,
    items,
    loading,
    error,
    selected,
    expanded,
    details,
    detailLoading,
    busy,
    confirmingDelete,
    deleteAcked,
    setDeleteAcked,
    notice,
    badgeCount,
    visibleCount,
    setVisibleCount,
    load,
    panelRef,
    filter,
    setFilter,
    sortKey,
    setSortKey,
    filteredItems,
    sortedItems,
    visibleItems,
    selectable,
    allSelected,
    disarmDelete,
    toggleAll,
    toggleOne,
    toggleDetail,
    exportSelected,
    exportOne,
    restoreSelected,
    restoreOne,
    deleteSelected,
    hasSelection,
    badgeTitle,
  } = useArchivePanel(props)

  return React.createElement(
    "div",
    { className: "sa_root", ref: rootRef },
      React.createElement(ArchiveBadge, { t, badgeRef, iconOnly, open, openPanel, reopen, closing, closePanel, items, badgeCount, badgeTitle }),
    open || closing ? React.createElement(React.Fragment, null,
      React.createElement("div", { className: "sa_overlay" + (closing ? " sa_overlay--closing" : ""), onClick: closePanel }),
      React.createElement(
      "div",
      { className: "sa_panel" + (closing ? " sa_panel--closing" : ""), role: "dialog", "aria-modal": true, "aria-label": t("panelTitle"), tabIndex: -1, ref: panelRef },
      React.createElement(ArchiveHeader, { t, closePanel, items, loading, busy, load, filter, sortedItems }),
      // 筛选输入框:子串匹配标题/工作区路径/ID,前端过滤即时生效。
      React.createElement(ArchiveToolbar, { t, selected, detailLoading, busy, confirmingDelete, deleteAcked, filter, setFilter, sortKey, setSortKey, selectable, allSelected, toggleAll, exportSelected, restoreSelected, deleteSelected, hasSelection }),
      React.createElement(
        "div",
        { className: "sa_body" },
        notice !== null ? React.createElement("p", { className: notice.kind === "ok" ? "sa_ok" : notice.kind === "warn" ? "sa_warn" : "sa_error", role: "status" }, notice.text) : null,
        error !== null ? React.createElement("p", { className: "sa_error", role: "alert" }, error) : null,
        React.createElement(ArchiveDeleteAck, { t, selected, confirmingDelete, deleteAcked, setDeleteAcked, disarmDelete }),
        // 加载中明确提示（loading 只由打开面板/手动刷新置位，静默刷新不打扰）：
        // 此前列表已有内容时手动刷新零反馈，首次加载只有一个孤零零的 "…"。
        loading ? React.createElement("p", { className: "sa_loading", role: "status" },
          React.createElement("span", { className: "sa_spin", "aria-hidden": true }),
          t("loading")) : null,
        !loading && items.length === 0 && error === null ? React.createElement(
          "div",
          { style: { display: "flex", flexDirection: "column", alignItems: "center" } },
          React.createElement("svg", { width: 48, height: 48, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, style: { color: "var(--dsw-alias-label-tertiary)", marginTop: "24px" } },
            React.createElement("rect", { x: 4, y: 8, width: 16, height: 12, rx: 2 }),
            React.createElement("path", { d: "M4 8l8-4 8 4" }),
            React.createElement("line", { x1: 9, y1: 14, x2: 15, y2: 14, strokeDasharray: "2 2" })
          ),
          React.createElement("p", { className: "sa_empty", style: { margin: "12px 0" } }, t("empty"))
        // 筛选无匹配(与「完全无归档」区分:提示调整筛选条件，提供一键清空)。
        ) : !loading && items.length > 0 && filteredItems.length === 0 ? React.createElement(
          "div",
          { style: { display: "flex", flexDirection: "column", alignItems: "center", margin: "16px 0" } },
          React.createElement("p", { className: "sa_empty", style: { margin: "0 0 10px" } }, t("noMatch")),
          React.createElement("button", {
            className: "sa_action",
            type: "button",
            onClick: () => setFilter("")
          }, t("clearFilter"))
        ) : null,
        items.length > 0 ? React.createElement(
          "ul",
          { className: "sa_rows" },
          visibleItems.map((item) => React.createElement(ArchiveRow, { key: item.sessionId, item, t, selected, expanded, details, detailLoading, busy, toggleOne, toggleDetail, restoreOne, exportOne })),
          // 分页：还有未渲的行就给“加载更多”，点一次追加一页。
          visibleCount < sortedItems.length ? React.createElement("button", {
            className: "sa_action",
            type: "button",
            style: { display: "block", margin: "4px auto 0" },
            onClick: () => setVisibleCount((current) => current + ARCHIVE_PAGE_SIZE)
          }, t("showMore").replace("{n}", String(sortedItems.length - visibleCount))) : null
        ) : null
      )
    )) : null
  );
}

// ── 插件 apply ───────────────────────────────────────────────────────
// DSH 客户端的 remote.<ns> 服务不会自动生成：必须由客户端代码用
// ctx.remote.$mount(contribution) 显式挂载（官方 dsh-api-remotes 即如此）。

