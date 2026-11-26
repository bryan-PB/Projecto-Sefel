"""Prueba UI sin tocar Supabase real: botón exclusivo de SEF-000002 y persistencia visual."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
html=re.sub(r'<script\b[^>]*src="[^"]+"[^>]*></script>','',html)
css=(root/'styles.css').read_text()
app=(root/'app.js').read_text()
stub=r"""() => {
 window.SEFEL_CONFIG={mode:'live',supabaseUrl:'https://example.supabase.co',publishableKey:'sb_publishable_TEST'};
 window.scrollTo=()=>{};
 window.confirm=()=>true;
 const sid1='29a91750-1dcc-4e34-acb5-6ed73dd14f81',sid2='067a674e-2b7f-45f7-9607-dbf0a4c7e007';
 const records=[
  {id:sid1,folio:2,estado:'nueva',servicio_id:'estructuras',comuna:'Coelemu',descripcion:'[PRUEBA SEFEL] Eliminar registro ficticio',creado_en:new Date().toISOString(),cliente:{nombre:'PRUEBA SEFEL — ELIMINAR',correo:'test1@example.com',telefono:'+56911111111'}},
  {id:sid2,folio:3,estado:'nueva',servicio_id:'mantencion',comuna:'Concepción',descripcion:'[PRUEBA SEFEL] Actualizar registro ficticio',creado_en:new Date().toISOString(),cliente:{nombre:'PRUEBA SEFEL — ACTUALIZAR',correo:'test2@example.com',telefono:'+56922222222'}}
 ];
 window.__qa_records=records;
 const mockTable=(table)=>{
  let action='select',criteria=[],rowUpdate=null;
  const query={select(){return query},eq(k,v){criteria.push([k,v]);return query},order(){return query},limit(){return query},update(v){action='update';rowUpdate=v;return query},delete(){action='delete';return query},maybeSingle:async()=>({data:table==='administrador'?{rol:'administrador',activo:true}:null,error:null}),then(resolve,reject){
   let result=[];
   if(table==='solicitud'){
    const matches=()=>records.filter(row=>criteria.every(([k,v])=>row[k]===v));
    if(action==='delete'){
     const rows=matches();result=rows.map(r=>({id:r.id,folio:r.folio}));
     for(const row of rows){records.splice(records.findIndex(r=>r.id===row.id),1)}
    }else if(action==='update'){
     matches().forEach(r=>Object.assign(r,rowUpdate));result=matches();
    }else result=matches();
   }
   return Promise.resolve({data:result,error:null}).then(resolve,reject);
  }};
  return query;
 };
 window.supabase={createClient:()=>({
  auth:{getUser:async()=>({data:{user:{id:'test-admin',email:'admin@example.com'}},error:null}),signOut:async()=>({})},
  from:mockTable,storage:{from:()=>({createSignedUrl:async()=>({data:null,error:null})})}
 })};
}"""
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':950})
    page.set_default_timeout(7000)
    page.on('pageerror', lambda e: print('PAGE ERR:',str(e)))
    page.on('console', lambda m: print('PAGE CONSOLE:',m.text) if m.type=='error' else None)
    page.set_content(html)
    page.add_style_tag(content=css)
    page.evaluate(stub)
    page.add_script_tag(content=app)
    page.locator('[data-view="admin"]').first.click()
    page.wait_for_selector('#requests-body [data-request]')
    assert page.locator('#requests-body [data-request]').count()==2
    page.locator(f'[data-request="067a674e-2b7f-45f7-9607-dbf0a4c7e007"]').click()
    assert page.locator('#detail-delete-test').count()==0,'No debe borrarse la solicitud 000003'
    page.locator(f'[data-request="29a91750-1dcc-4e34-acb5-6ed73dd14f81"]').click()
    assert page.locator('#detail-delete-test').is_visible(),'Debe aparecer Eliminar prueba para 000002'
    page.locator('#detail-delete-test').click()
    page.wait_for_function("window.__qa_records.length===1")
    assert page.locator('#requests-body [data-request]').count()==1
    assert 'SEF-000003' in page.locator('#requests-body').inner_text()
    assert 'SEF-000002' not in page.locator('#requests-body').inner_text()
    print('v7 MOCK UI OK: eliminación solo para folio 000002, 000003 permanece, sin tocar Supabase')
    browser.close()
