/**
 * Model-facing rules for the three-folder layout. Kept separate from the
 * filesystem code so wording can be reviewed and tested on its own.
 */
export function buildPrompt({ language, folders }) {
  const { deliverables, backups, temp } = folders
  if (language === 'en') {
    return [
      '## Workspace file conventions (Workspace Trio)',
      'This workspace uses three folders, relative to the workspace root:',
      `- \`${deliverables}/\`: put final deliverables meant for the user here.`,
      `- \`${backups}/\`: before modifying or overwriting an existing important user file, first copy the original to \`${backups}/<original-name>-YYYYMMDD-HHmm.<ext>\`. Back up only what is needed.`,
      `- \`${temp}/<task>/\`: put scratch scripts, logs, drafts, and other process files here. Clean them up only after the task is finished and the user confirms.`,
      'Boundaries:',
      '- Do not move, rename, or delete existing user files without permission. Ask first when a file\'s destination is unclear.',
      '- Only create or write files for the current task; do not reorganize unrelated files.',
    ].join('\n')
  }
  return [
    '## 工作区文件约定（工作区三件套）',
    '本工作区采用以下三个文件夹约定，路径均相对于工作区根目录：',
    `- \`${deliverables}/\`：最终交付给用户的成果文件放这里。`,
    `- \`${backups}/\`：修改或覆盖用户已有的重要文件前，先把原文件复制为 \`${backups}/<原文件名>-YYYYMMDD-HHmm.<扩展名>\`；只备份必要的文件。`,
    `- \`${temp}/<任务名>/\`：过程脚本、日志、草稿等临时文件放这里；任务完成并经用户确认后再清理。`,
    '边界：',
    '- 未经用户同意，不要移动、重命名或删除用户已有文件；不确定文件归哪里时先询问。',
    '- 只为当前任务创建或写入文件，不要顺手整理无关文件。',
  ].join('\n')
}
