export function gradebookManageActions(managing: boolean): string[] {
  if (managing) {
    return ["Save", "Cancel"];
  }
  return ["Manage Assignments"];
}