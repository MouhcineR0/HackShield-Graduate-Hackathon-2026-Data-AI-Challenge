"""Run in Colab after starting app.py. No vision accuracy is measured here."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch()
        page=await browser.new_page()
        await page.goto('http://127.0.0.1:7860/app/')
        for identifier,decision,route in [('001','covered','automatic'),('002','undetermined','human review'),
                ('003','undetermined','fraud review'),('004','not covered','automatic')]:
            await page.locator('#sample').select_option('CLM-SYN-'+identifier)
            await page.locator('#load').click()
            await page.wait_for_function("document.querySelector('#claim_id').value === 'CLM-SYN-"+identifier+"'")
            await page.locator('#submit').click()
            await page.wait_for_function("document.querySelector('#status').textContent === 'Assessment complete.'")
            assert await page.locator('#decision').inner_text()==decision
            assert route in await page.locator('#routing').inner_text()
            assert await page.locator('#evidence .record').count()>0
            assert await page.locator('#clauses .record').count()>0
        Path('output').mkdir(exist_ok=True)
        await page.screenshot(path='output/minimal-desktop.png',full_page=True)
        await page.set_viewport_size(dict(width=390,height=844))
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        await page.screenshot(path='output/minimal-mobile.png',full_page=True)
        await browser.close()
        print('Browser checks passed: four sample workflows, evidence, clauses and mobile layout.')


if __name__=='__main__': asyncio.run(main())
