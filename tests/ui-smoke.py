"""Prueba E2E de la interfaz demo sin requerir Internet ni proyecto Supabase.
Requiere Playwright para Python y Chromium del sistema.
"""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
html=re.sub(r'<script\b[^>]*src="[^"]+"[^>]*></script>','',html)
css=(root/'styles.css').read_text()
js=(root/'app.js').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width in [390,820,1280]:
        page=browser.new_page(viewport={"width":width,"height":850})
        errors=[]
        page.on('pageerror',lambda err: errors.append(str(err)))
        page.set_content(html)
        page.add_style_tag(content=css)
        page.evaluate("""() => {
            const store={};
            Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:key=>store[key]||null,setItem:(key,value)=>store[key]=value,removeItem:key=>delete store[key]}});
            window.SEFEL_CONFIG={mode:'demo'};
            if (!crypto.randomUUID) Object.defineProperty(crypto,'randomUUID',{configurable:true,value:() => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const b=new Uint8Array(1);crypto.getRandomValues(b);const v=c==='x'?b[0]&15:(b[0]&3|8);return v.toString(16);})});
        }""")
        page.add_script_tag(content=js)
        assert page.locator('#environment-banner').inner_text().startswith('MODO DEMOSTRACIÓN')
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),f'Overflow en {width}'
        page.locator('[data-service="estructuras"]').first.click()
        page.locator('#req-name').fill('Cliente Demo')
        page.locator('#req-email').fill('cliente.demo@example.com')
        page.locator('#req-phone').fill('+56 9 1234 5678')
        page.locator('#req-comuna').fill('Coelemu')
        page.locator('#req-consent').check()
        page.locator('#request-submit').click()
        assert 'Revisa los campos' in page.locator('#form-result').inner_text()
        page.locator('#req-desc').fill('Fabricación de estructura para bodega en Coelemu')
        page.locator('#req-email-ok').check()
        page.locator('#request-submit').click()
        assert 'guardada en esta demostración local' in page.locator('#form-result').inner_text()
        if width<=1060: page.locator('#mobile-menu').click()
        page.locator('nav [data-view="admin"]').click()
        page.locator('#demo-login').click()
        assert 'SEF-000001' in page.locator('#requests-body').inner_text()
        page.locator('#requests-body [data-request]').first.click()
        page.locator('#detail-status').select_option('en_evaluacion')
        page.locator('#detail-save').click()
        assert 'En evaluación' in page.locator('#requests-body').inner_text()
        page.locator('[data-tab="proyectos"]').click()
        page.locator('#assets-project').select_option('b21840f1-9323-4d7b-a4b2-a2dc44c1b32b')
        page.locator('#generate-code').click()
        generated=page.locator('#generated-code strong').inner_text()
        assert len(generated)==20
        if width<=1060: page.locator('#mobile-menu').click()
        page.locator('nav [data-view="carpeta"]').click()
        page.locator('#folder-code').fill(generated)
        page.locator('#folder-form button').click()
        assert 'Acceso de solo lectura' in page.locator('#folder-result').inner_text()
        assert not errors, f'Errores de JS en {width}: {errors}'
        print('E2E OK:',width)
        page.close()
    browser.close()
