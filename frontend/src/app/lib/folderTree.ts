/** Plain text tree from M1 folder_tree (paths + files only, no descriptions). */
export function formatFolderStructureTree(
  folderTree: Record<string, { files?: string[] }> | undefined
): string {
  if (!folderTree || Object.keys(folderTree).length === 0) {
    return '(no folder data)';
  }

  const dirs = Object.keys(folderTree).sort((a, b) => a.localeCompare(b));
  const lines: string[] = [];

  for (const dir of dirs) {
    lines.push(`${dir}/`);
    const files = [...(folderTree[dir]?.files || [])].sort();
    for (const f of files) {
      const name = f.includes('/') ? f.split('/').pop() ?? f : f;
      lines.push(`  ${name}`);
    }
  }

  return lines.join('\n');
}
