// Only the private database sheet is copied. Files keep their existing Drive permissions.
function flowBackup_() {
  const props = PropertiesService.getScriptProperties(),
    id = props.getProperty("db");
  if (props.getProperty("flowBackup:" + id)) return;
  const file = DriveApp.getFileById(id);
  check_(
    file.getSharingAccess() === DriveApp.Access.PRIVATE &&
      !file.getEditors().length &&
      !file.getViewers().length,
  );
  const backup = file.makeCopy(
    "학교모아 요청 개편 전 백업 " + new Date().toISOString(),
  );
  check_(
    backup.getSharingAccess() === DriveApp.Access.PRIVATE &&
      !backup.getEditors().length &&
      !backup.getViewers().length,
  );
  props.setProperty("flowBackup:" + id, backup.getId());
}
function flowSweep_(db) {
  let changed = false;
  for (const s of db.schools) {
    const expired = (t) => Date.now() - t >= 2592000000;
    const deleted = (s.bin || []).filter((r) => expired(r.deleted));
    const retired = (s.retired || []).filter((x) => expired(x.at));
    if (!deleted.length && !retired.length) continue;
    s.bin = (s.bin || []).filter((r) => !expired(r.deleted));
    s.retired = (s.retired || []).filter((x) => !expired(x.at));
    const keep = new Set(
      [...flowFiles_(s), ...s.retired.flatMap((x) => x.files)].map((f) => f.id),
    );
    const failed = [];
    for (const f of [
      ...deleted.flatMap(flowOwned_),
      ...retired.flatMap((x) => x.files),
    ]) {
      if (keep.has(f.id)) continue;
      try {
        const file = DriveApp.getFileById(f.id);
        const parents = file.getParents();
        if (
          parents.hasNext() &&
          parents.next().getId() === s.folder &&
          !file.isTrashed()
        )
          file.setTrashed(true);
      } catch (e) {
        failed.push(f);
      }
    }
    if (failed.length) s.retired.push({ at: 0, files: failed });
    changed = true;
  }
  return changed;
}
// Run once from the Apps Script editor. The trailing underscore keeps the
// scheduled worker private to Apps Script.
function flowDaily_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    flowBackup_();
    const id = PropertiesService.getScriptProperties().getProperty("db");
    const tab = SpreadsheetApp.openById(id).getSheets()[0];
    const encoded = tab
      .getRange(2, 1, tab.getRange("A1").getValue(), 1)
      .getValues()
      .map(([x]) => x.slice(1))
      .join("");
    const db = JSON.parse(
      Utilities.newBlob(Utilities.base64Decode(encoded)).getDataAsString(),
    );
    if (flowSweep_(db)) write_(tab, db);
  } finally {
    lock.releaseLock();
  }
}
function setupSchoolMoa() {
  const active = Session.getActiveUser().getEmail();
  check_(active && active === Session.getEffectiveUser().getEmail());
  flowDaily_();
  if (
    !ScriptApp.getProjectTriggers().some(
      (t) => t.getHandlerFunction() === "flowDaily_",
    )
  )
    ScriptApp.newTrigger("flowDaily_")
      .timeBased()
      .everyDays(1)
      .atHour(3)
      .create();
}
