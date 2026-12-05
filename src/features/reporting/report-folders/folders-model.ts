/**
 * The Folders & permissions logic (BackOffice spec 4822, ticket 4835), pure so it is proven without a renderer: the
 * admin's tree (every folder, empty ones too) and the two-level rule as the page offers it. The doors enforce the same
 * rule (`RPTF-00002`); the page only never offers a move that would be refused.
 */
import type { AdminFolder, AdminReport, ReportFolderAdminView } from './api'

export interface AdminNode {
  folder: AdminFolder
  children: AdminNode[]
  /** The reports filed directly in it. */
  reports: AdminReport[]
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** Every folder, two levels: top folders by name, each with its subfolders by name. */
export function adminTree(view: ReportFolderAdminView): AdminNode[] {
  const nodes = new Map<string, AdminNode>()
  for (const folder of view.folders) nodes.set(folder.folderId, { folder, children: [], reports: [] })
  for (const report of view.reports) nodes.get(report.folderId)?.reports.push(report)
  const tops: AdminNode[] = []
  for (const node of nodes.values()) {
    const parent = node.folder.parentFolderId ? nodes.get(node.folder.parentFolderId) : undefined
    if (parent) parent.children.push(node)
    else tops.push(node)
  }
  const sort = (list: AdminNode[]): AdminNode[] =>
    list.sort((a, b) => byName(a.folder, b.folder)).map((n) => ({ ...n, children: sort(n.children) }))
  return sort(tops)
}

/**
 * The top folders `folderId` may move under (the top itself is always allowed, and is the page's own first option):
 * never itself, and none at all when it has subfolders of its own — they would sit on a third level.
 */
export function moveTargets(view: ReportFolderAdminView, folderId: string): AdminFolder[] {
  if (view.folders.some((f) => f.parentFolderId === folderId)) return []
  return view.folders.filter((f) => !f.parentFolderId && f.folderId !== folderId).sort(byName)
}

/** Every folder a report may be filed in, by path. */
export function refileTargets(view: ReportFolderAdminView): AdminFolder[] {
  return [...view.folders].sort((a, b) => a.path.localeCompare(b.path))
}

/** Top folders, by name: where a new folder may be made (or the top). */
export function parentChoices(view: ReportFolderAdminView): AdminFolder[] {
  return view.folders.filter((f) => !f.parentFolderId).sort(byName)
}
