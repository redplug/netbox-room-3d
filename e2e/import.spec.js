import { test, expect } from '@playwright/test';

const tab=(page,n)=>page.locator(`#r3-operations [data-tab="${n}"]`).click();
const op=(page,n)=>page.locator(`#r3-operations [data-op="${n}"]`).click();
const initialLayout=page=>page.evaluate(async()=>{const {demoData}=await import('/frontend/demo.js');return demoData().layout;});
const close=async page=>{await page.locator('#r3-operations').press('Escape');await expect(page.locator('#r3-operations')).not.toBeVisible();};

test('placement import previews, applies once, undo restores, cancel is unchanged, work order export is non-mutating',async({page})=>{
  await page.goto('http://127.0.0.1:5173');
  const before=await initialLayout(page);
  await page.locator('#r3-operations-open').click();
  await tab(page,11);
  const rack=before.placements[0];
  const x=rack.x-250,z=rack.z-250;
  const csv=`kind,id,name,type,x,z,rotation,width,depth,height,locked\nrack,${rack.rack_id},Rack,,${x},${z},0,,,,false`;
  await page.locator('[name=importFile]').setInputFiles({name:'layout.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await expect(page.locator('.r3-operation-status')).toContainText('1개 항목');
  await expect(page.locator('.r3-operation-list')).toContainText(`rack:${rack.rack_id}`);
  await op(page,'import-apply');
  expect(await page.locator('[data-action=save]').isEnabled()).toBe(true);
  await close(page);
  await page.locator('[data-action=undo]').click();
  await expect(page.locator('[data-action=save]')).toBeDisabled();

  await page.locator('#r3-operations-open').click();
  await tab(page,11);
  await page.locator('[name=importFile]').setInputFiles({name:'layout.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await op(page,'import-apply');
  await close(page);
  await page.locator('[data-action=cancel]').click();
  await expect(page.locator('[data-action=save]')).toBeDisabled();

  await page.locator('#r3-operations-open').click();
  await tab(page,2);
  await op(page,'workorder');
  const download=page.waitForEvent('download');
  await op(page,'workorder-html');
  expect((await download).suggestedFilename()).toMatch(/work-order.*\.html$/);
  await close(page);
  await expect(page.locator('[data-action=save]')).toBeDisabled();
  expect(before.placements.length).toBeGreaterThan(0);
});

test('placement import tab and work order checklist fit mobile width',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('http://127.0.0.1:5173');
  await page.locator('#r3-operations-open').click();
  await tab(page,11);
  let dialog=await page.locator('#r3-operations').boundingBox();
  expect(dialog.x).toBeGreaterThanOrEqual(0); expect(dialog.x+dialog.width).toBeLessThanOrEqual(391);
  await tab(page,2); await op(page,'workorder');
  await expect(page.getByRole('heading',{name:/확인용 메모/})).toBeVisible();
  dialog=await page.locator('#r3-operations').boundingBox();
  expect(dialog.x).toBeGreaterThanOrEqual(0); expect(dialog.x+dialog.width).toBeLessThanOrEqual(391);
});
