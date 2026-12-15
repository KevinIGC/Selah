// Optional owner-only sender. No scheduled mail. Never call this from doPost.
// In a private tab named "Update", fill A2:D2 with subscriber ID, subject,
// plain-text message and the word SEND. Run sendPreparedUpdate in the editor.
function sendPreparedUpdate() {
  locked_(() => {
    const draft = spreadsheet_().getSheetByName('Update');
    if (!draft) throw new Error('Create the private Update tab first.');
    const [id, subject, message, confirmation] = draft.getRange('A2:D2').getValues()[0];
    if (confirmation !== 'SEND') throw new Error('Review the recipient and content. Enter SEND in D2 to authorize one message.');
    if (![id, subject, message].every(value => typeof value === 'string' && value.trim()) ||
        /[\r\n]/.test(subject) || subject.length > 250) {
      throw new Error('Check the subscriber ID, one-line subject and message in A2:C2.');
    }

    const sheet = subscribers_();
    const entry = findRow_(sheet, 1, id.trim());
    if (!entry || !isActive_(sheet, entry, new Date())) {
      draft.getRange('D2').setValue('Skipped · missing or inactive');
      return;
    }
    const row = entry.row;
    const release = emailRelease_();
    if (!release) throw new Error('Sending is paused. Check the approved email release.');
    if (!validEmail_(row[1]) || !['es', 'en'].includes(row[4])) throw new Error('Check this subscriber’s address and language.');
    const footer = row[4] === 'en'
      ? 'Unsubscribe from Selah updates'
      : 'Cancelar la suscripción a las novedades de Selah';
    const body = [message.trim(), '', footer, unsubscribeLink_(row), release.contact].join('\n');

    // Consume the one-use confirmation before calling MailApp, including on ambiguous failures.
    draft.getRange('D2').setValue('Check send result before retrying');
    SpreadsheetApp.flush();
    MailApp.sendEmail({ to: row[1], subject: subject.trim(), body, name: 'Selah', replyTo: release.contact });
    const sentAt = new Date();
    sheet.getRange(entry.number, 8).setValue(sentAt);
    draft.getRange('D2').setValue(sentAt);
  });
}
