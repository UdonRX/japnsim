import {test,expect} from '@playwright/test';
test('mobile viewport: inspect, build, fast forward, save, offline reload',async({page,context})=>{
 const failures:string[]=[];page.on('pageerror',e=>failures.push(e.message));const requests:string[]=[];page.on('requestfailed',r=>requests.push(r.url()+': '+r.failure()?.errorText));
 await page.goto('/');await expect(page.getByText('50 人',{exact:true})).toBeVisible();await page.getByRole('button',{name:'一時停止'}).click();
 await page.getByRole('button',{name:'◉ 住民'}).click();await page.locator('.resident-list button').first().click();await expect(page.getByText('選択理由')).toBeVisible();
 await page.getByRole('button',{name:'関係',exact:true}).click();await expect(page.getByText('家族・友人・知り合い')).toBeVisible();await page.getByRole('button',{name:'閉じる'}).click();
 await page.getByRole('button',{name:'⌂ 建設'}).click();await page.locator('.build-choice').filter({hasText:'公園'}).click();
 const canvas=page.locator('canvas');const bounds=await canvas.boundingBox();expect(bounds).not.toBeNull();await canvas.click({position:{x:2.5/32*bounds!.width,y:2.5/32*bounds!.height}});
 await expect(page.getByRole('status')).toContainText('着工しました');await page.getByRole('button',{name:'設定',exact:true}).click();await page.getByText('1日早送り',{exact:true}).click();
 await expect(page.getByText('2日目 · 火曜日',{exact:true})).toBeVisible();await page.getByText('今の里を保存',{exact:true}).click();await expect(page.getByRole('status')).toContainText('保存しました');
 await page.getByRole('button',{name:'閉じる'}).click();await page.evaluate(async()=>{await navigator.serviceWorker.ready});await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 await context.setOffline(true);await page.reload();try{await expect(page.getByText('2日目 · 火曜日',{exact:true})).toBeVisible({timeout:12000});await expect(page.locator('canvas')).toBeVisible();expect(failures).toEqual([])}catch(e){console.log('offline debug',await page.locator('body').innerText(),{failures,requests});throw e}
});
test('3D overview and exploration do not change the frozen world',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'一時停止'}).click();const date=await page.locator('.status').innerText();
 await page.getByRole('button',{name:'3D表示'}).click();await expect(page.locator('.three-host canvas')).toBeVisible({timeout:15000});
 await page.getByRole('button',{name:'一人称',exact:true}).click();await expect(page.getByRole('button',{name:'forward'})).toBeVisible();
 await page.getByRole('button',{name:'三人称',exact:true}).click();await expect(page.getByRole('button',{name:'forward'})).toBeVisible();
 await page.getByRole('button',{name:'2D表示'}).click();await expect(page.getByLabel('住民と建物の2Dマップ')).toBeVisible();expect(await page.locator('.status').innerText()).toEqual(date);
});
test('500-person city loads, selects a resident and saves a real full world',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'一時停止'}).click();await page.getByRole('button',{name:'設定',exact:true}).click();
 await page.getByText('今の里を保存',{exact:true}).click();await expect(page.getByRole('status')).toContainText('保存しました');
 await page.locator('select').first().selectOption('500');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'新規ゲーム'}).click();
 await expect(page.getByText('500 人',{exact:true})).toBeVisible({timeout:20000});
 await page.getByRole('button',{name:'◉ 住民'}).click();await expect(page.getByRole('button',{name:'さらに100人表示'})).toBeVisible();await page.locator('.resident-list button').first().click();await expect(page.getByText('選択理由')).toBeVisible();
 await page.getByRole('button',{name:'閉じる'}).click();await page.getByRole('button',{name:'設定',exact:true}).click();await page.getByText('今の里を保存',{exact:true}).click();await expect(page.getByRole('status')).toContainText('保存しました');await page.reload();await expect(page.getByText('500 人',{exact:true})).toBeVisible({timeout:20000});
});
test('real elevation preset is selectable and survives saving',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'一時停止'}).click();await page.getByRole('button',{name:'設定',exact:true}).click();
 await page.getByText('今の里を保存',{exact:true}).click();await expect(page.getByRole('status')).toContainText('保存しました');
 await page.getByLabel('地形').selectOption('arashiyama-v1');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'新規ゲーム'}).click();
 await expect(page.getByText('嵐山付近の実標高 · 2D',{exact:true})).toBeVisible({timeout:20000});
 await expect(page.getByText('標高: NASA / OpenTopography')).toBeVisible();await page.getByRole('button',{name:'3D表示'}).click();await expect(page.locator('.three-host canvas')).toBeVisible({timeout:15000});
 await page.getByRole('button',{name:'2D表示'}).click();await page.getByRole('button',{name:'設定',exact:true}).click();await page.getByText('今の里を保存',{exact:true}).click();await expect(page.getByRole('status')).toContainText('保存しました');await page.reload();await expect(page.getByText('嵐山付近の実標高 · 2D',{exact:true})).toBeVisible({timeout:20000});
});
test('road editor and construction queue support manual finish and refund',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'一時停止'}).click();
 const build=()=>page.getByRole('button',{name:'⌂ 建設'}).click();
 await build();await page.getByRole('button',{name:'道路を追加',exact:true}).click();
 const canvas=page.locator('canvas');const bounds=(await canvas.boundingBox())!;await canvas.click({position:{x:2.5/32*bounds.width,y:2.5/32*bounds.height}});
 await expect(page.getByRole('status')).toContainText('道路を追加しました');
 await build();await page.getByRole('button',{name:'道路を撤去',exact:true}).click();await canvas.click({position:{x:2.5/32*bounds.width,y:2.5/32*bounds.height}});await expect(page.getByRole('status')).toContainText('道路を撤去しました');
 await build();await page.locator('.build-choice').filter({hasText:'公園'}).click();await canvas.click({position:{x:2.5/32*bounds.width,y:2.5/32*bounds.height}});await expect(page.getByRole('status')).toContainText('着工しました');
 await build();await expect(page.getByText('建設中（1件）')).toBeVisible();await page.getByRole('button',{name:'工期をスキップ'}).click();await expect(page.getByRole('status')).toContainText('建物が完成しました');await expect(page.getByText('建設中（0件）')).toBeVisible();
});
