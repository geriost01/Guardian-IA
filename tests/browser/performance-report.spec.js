import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('device diagnostic works offline and downloads timing measurements without conversation content', async ({page,context}, testInfo) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(async()=>{
    await new Promise((resolve,reject)=>{
      const request=indexedDB.open('guardian-v2',3);
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
      const db=request.result, tx=db.transaction(['threads','settings'],'readwrite');
        tx.objectStore('threads').put({id:'private-test-id',title:'PRIVATE_TEST_CONTENT',updatedAt:Date.now(),messages:[{id:'private-message',role:'assistant',mode:'model',content:'PRIVATE_TEST_CONTENT',at:Date.now(),milliseconds:1200,firstTokenMilliseconds:700,backend:'cpu',timings:{prompt_ms:650,predicted_ms:500}}]});
      tx.objectStore('settings').put({id:'activation-diagnostic',value:{modelBytes:2497280736,stage:'loading-cpu',backend:'cpu',gpuProbe:'unavailable',elapsedSeconds:420,errorName:'TimeoutError',outcome:'failed'}});
        tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);
      };
    });
  });
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker?.controller)).toBe(true);
  await page.locator('#model-status').click();
  await page.getByText('Tiempo de respuesta',{exact:true}).click();
  await expect(page.locator('#response-performance')).toContainText('Primera palabra: 0,7 s. Respuesta completa: 1,2 s.');
  await expect(page.locator('#response-performance')).not.toContainText('PRIVATE_TEST_CONTENT');
  expect(await page.locator('#downloads-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:`.local/response-timing-${testInfo.project.name}.png`});
  const pending=page.waitForEvent('download');
  await page.locator('#storage-diagnostic').click();
  const download=await pending;
  const text=await readFile(await download.path(),'utf8'), report=JSON.parse(text);
  expect(text).not.toContain('PRIVATE_TEST_CONTENT');
  expect(text).not.toContain('private-test-id');
  expect(report.savedModelBytes).toBe(0);
  expect(report.performance.recentResponses).toHaveLength(1);
  expect(report.performance.recentResponses[0]).toMatchObject({milliseconds:1200,firstTokenMilliseconds:700,selectedBackend:'cpu',timings:{prompt_ms:650,predicted_ms:500}});
  expect(report.activationFailure).toEqual({modelBytes:2497280736,stage:'loading-cpu',backend:'cpu',gpuProbe:'unavailable',elapsedSeconds:420,errorName:'TimeoutError',outcome:'failed'});
  expect(report.connectivity).toMatchObject({ online:true, serviceWorkerSupported:true, controlled:true,
    activeState:expect.stringMatching(/^(activated|activating)$/), shellVersion:expect.any(String), shellCached:true });
  expect(report.connectivity.shellCachedAssets).toBe(report.connectivity.shellExpectedAssets);
  expect(report.connectivity.shellExpectedAssets).toBeGreaterThan(0);
  expect(typeof report.performance.jspi).toBe('boolean');

  await context.setOffline(true);
  const offlinePending = page.waitForEvent('download');
  await page.locator('#storage-diagnostic').click();
  const offlineDownload = await offlinePending;
  const offlineReport = JSON.parse(await readFile(await offlineDownload.path(), 'utf8'));
  expect(offlineReport.connectivity).toMatchObject({ online:false, serviceWorkerSupported:true, controlled:true,
    activeState:report.connectivity.activeState, shellVersion:report.connectivity.shellVersion, shellCached:true });
  expect(offlineReport.connectivity.shellCachedAssets).toBe(offlineReport.connectivity.shellExpectedAssets);
  expect(offlineReport.connectivity.shellExpectedAssets).toBeGreaterThan(0);
  await context.setOffline(false);
});
