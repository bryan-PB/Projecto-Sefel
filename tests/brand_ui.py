"""Comprobación visual y navegación de marca SEFEL (demo local), sin credenciales."""
from pathlib import Path
import re
import base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
html=re.sub(r'<script\b[^>]*src="[^"]+"[^>]*></script>','',html)
for name in ('logo-sefel.png','favicon.png'):
    original=f'./assets/{name}'
    data='data:image/png;base64,'+base64.b64encode((root/'assets'/name).read_bytes()).decode('ascii')
    html=html.replace(original,data)
css=(root/'styles.css').read_text()
js=(root/'app.js').read_text()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        for width in (390,820,1280):
            page=browser.new_page(viewport={'width':width,'height':900}, device_scale_factor=1)
            page.set_content(html)
            page.add_style_tag(content=css)
            page.evaluate("""() => {
                const store={};Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:key=>store[key]||null,setItem:(key,value)=>store[key]=value,removeItem:key=>delete store[key]}});
                window.SEFEL_CONFIG={mode:'demo'};
                if(!crypto.randomUUID)Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const b=new Uint8Array(1);crypto.getRandomValues(b);const v=c==='x'?b[0]&15:(b[0]&3|8);return v.toString(16);})});
            }""")
            page.add_script_tag(content=js)
            page.wait_for_selector('#environment-banner:not(:empty)')
            assert page.locator('.brand-logo').evaluate('(img) => img.complete && img.naturalWidth > 0')
            assert 'rgb(198, 40, 40)'==page.locator('.btn-primary').first.evaluate('(el) => getComputedStyle(el).backgroundColor')
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),f'home overflow width={width}'
            page.screenshot(path=str(root/'evidencias'/f'v5_home_{width}.png'),full_page=True)
            if width<=1060:page.locator('#mobile-menu').click()
            page.locator('nav [data-view="nosotros"]').click()
            assert page.locator('#view-nosotros').is_visible()
            assert page.locator('#view-nosotros').get_attribute('aria-labelledby')=='about-heading'
            assert page.locator('#view-nosotros .value-card').count()==6
            assert page.locator('.about-brand-panel img').evaluate('(img) => img.complete && img.naturalWidth > 0')
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),f'about overflow width={width}'
            page.screenshot(path=str(root/'evidencias'/f'v5_nosotros_{width}.png'),full_page=True)
            print(f'BRAND UI OK {width}px: logo, color, navigation, 6 values, responsive')
            page.close()
        browser.close()
finally:
    pass
