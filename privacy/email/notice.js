// Read only the public fields supplied by Selah Email. Never request a subscriber record.
async function loadSelahNotice() {
  if (typeof postSelahEmail !== 'function') return null;
  const result = await postSelahEmail({ action: 'notice' });
  const notice = result?.notice;
  if (result?.ok !== true || result.status !== 'open' || !notice ||
      !['legalResponsibleParty', 'legalAddress'].every(key =>
        typeof notice[key] === 'string' && notice[key].trim())) return null;
  for (const element of document.querySelectorAll('[data-email-detail]')) {
    const value = notice[element.dataset.emailDetail];
    if (typeof value === 'string' && value) element.textContent = value;
  }
  for (const element of document.querySelectorAll('[data-effective-date]')) {
    element.hidden = !notice.effectiveDate;
  }
  for (const element of document.querySelectorAll('[data-notice-open]')) element.hidden = false;
  for (const element of document.querySelectorAll('[data-notice-closed]')) element.hidden = true;
  return notice;
}
if (document.querySelector('[data-notice-open]')) loadSelahNotice();
