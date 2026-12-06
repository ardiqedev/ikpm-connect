function testSaveMemberProfile() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sandboxId = PropertiesService.getScriptProperties().getProperty('SANDBOX_SPREADSHEET_ID');
  if (!spreadsheet || !sandboxId || spreadsheet.getId() !== sandboxId) {
    throw new Error('Jalankan tes dari Apps Script yang terhubung dengan Spreadsheet sandbox yang dikonfigurasi.');
  }

  console.log(JSON.stringify(saveSandboxRegistrationFixture_(spreadsheet)));
}
