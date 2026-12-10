"""Run in Colab after starting app.py. No vision accuracy is measured here."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch()
        page=await browser.new_page()
        await page.goto('http://127.0.0.1:7860/app/')
        for identifier,decision,route in [('001','covered','automatic'),('002','undetermined','human_review'),
                ('003','undetermined','fraud_review'),('004','not_covered','automatic')]:
            await page.locator('#sample').select_option('CLM-SYN-'+identifier)
            await page.locator('#load').click()
            await page.wait_for_function("document.querySelector('#claim_id').value === 'CLM-SYN-"+identifier+"'")
            await page.locator('#submit').click()
            await page.wait_for_function("document.querySelector('#status').textContent === 'Assessment complete.'")
            assert await page.locator('#decision').get_attribute('data-value')==decision
            assert await page.locator('#routing').get_attribute('data-route')==route
            await page.locator('#tab-evidence').click()
            assert await page.locator('#evidence .record').count()>0
            await page.locator('#tab-policy').click()
            assert await page.locator('#clauses .record').count()>0
        await page.locator('#amount').fill('3200')
        assert not await page.locator('#result').is_visible()
        await page.locator('#sample').select_option('CLM-SYN-001')
        await page.locator('#load').click()
        await page.wait_for_function("document.querySelector('#claim_id').value === 'CLM-SYN-001'")
        await page.locator('#policy-details > summary').click()
        await page.locator('#contract').fill('')
        await page.locator('#contract_file').set_input_files('data/synthetic-dataset/contracts/auto-policy-synthetic.md')
        await page.locator('#submit').click()
        await page.wait_for_function("document.querySelector('#status').textContent === 'Assessment complete.'")
        assert await page.locator('#decision').get_attribute('data-value')=='covered'
        Path('output').mkdir(exist_ok=True)
        await page.screenshot(path='output/minimal-desktop.png',full_page=True)
        await page.set_viewport_size(dict(width=390,height=844))
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        await page.screenshot(path='output/minimal-mobile.png',full_page=True)
        await browser.close()
        print('Browser checks passed: four claims, tabs, stale results, policy-file import and mobile layout.')


if __name__=='__main__': asyncio.run(main())
