import { test, expect } from '@playwright/test';
import { zipSync, strToU8 } from 'fflate';
import { PDFDocument } from 'pdf-lib';

test('DOCX extracts actual paragraphs, and photos run local OCR', async ({ page }, info) => {
  page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE:', m.text()); });
  page.on('pageerror', e => console.log('PAGEERROR:', e.message));
  await page.goto('/');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const docx = zipSync({ 'word/document.xml': strToU8('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Presupuesto Jacaranda: 350 pesos.</w:t></w:r></w:p></w:body></w:document>') });
  await page.locator('#file-input').setInputFiles({ name: 'prueba.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(docx) });
  await expect(page.locator('#pending-files')).toContainText('prueba.docx');
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 180;
    const x = c.getContext('2d'); x.fillStyle = 'white'; x.fillRect(0, 0, 900, 180); x.fillStyle = 'black'; x.font = '40px Arial'; x.fillText('Proyecto Jacaranda: 350 pesos', 30, 100);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#file-input').setInputFiles({ name: 'nota.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('#pending-files')).toContainText('nota.png', { timeout: 60000 });
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('Responsable PDF: Camilo. Presupuesto: 720 pesos.');
  await page.locator('#file-input').setInputFiles({ name: 'presupuesto.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) });
  await expect(page.locator('#pending-files')).toContainText('presupuesto.pdf');
  await page.locator('#input').fill('Lee los archivos');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.message-attachments')).toContainText('nota.png');
  const text = await page.evaluate(async () => {
    const request = indexedDB.open('guardian-v2', 3);
    const db = await new Promise(resolve => { request.onsuccess = () => resolve(request.result); });
    const get = db.transaction('threads').objectStore('threads').getAll();
    const rows = await new Promise(resolve => { get.onsuccess = () => resolve(get.result); }); db.close();
    return rows.flatMap(t => t.messages.flatMap(m => m.attachments || [])).map(a => a.text);
  });
  expect(text[0]).toContain('Jacaranda: 350 pesos');
  expect(text[1]).toContain('Jacaranda');
  expect(text[2]).toContain('Responsable PDF: Camilo');
  await page.screenshot({ path: `test-results/${info.project.name}-documents.png`, fullPage: true });
});
