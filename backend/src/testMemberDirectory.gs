function testSpreadsheetConnection() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName('Sheet1');
  const value = sheet.getRange('A1').getDisplayValue();

  console.log(value);
}

function testMemberDirectory() {
  console.log(JSON.stringify(readSandboxMember_(SpreadsheetApp.getActiveSpreadsheet())));
}
