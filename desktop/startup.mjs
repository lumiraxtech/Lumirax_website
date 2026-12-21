// Do not await Electron readiness at the ESM entry module's top level:
// Electron must finish importing that module before it can emit ready.
export function scheduleDesktopStartup(app, initialize, report = console.error) {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return false;
  }
  app.whenReady().then(initialize).catch(error => {
    report(error);
    app.exit(1);
  });
  return true;
}
