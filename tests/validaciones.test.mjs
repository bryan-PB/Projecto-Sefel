import test from 'node:test';
import assert from 'node:assert/strict';
import {rutNormalized,validEmail,validateRequest,sniffMime,randomCode,keyedHash,MAX_FILE} from '../supabase/functions/_shared/core.ts';
const valid={nombre:'Cliente Demo',correo:'cliente.demo@example.com',telefono:'+56 9 1234 5678',servicio:'estructuras',comuna:'Coelemu',descripcion:'Fabricación de estructura para bodega',acepta_datos:true,corporativo:false};
test('PR-01: RUT con dígito verificador correcto',()=>{
 assert.equal(rutNormalized('77.600.762-5'),'77600762-5');
 assert.equal(rutNormalized('77.600.762-3'),null);
 assert.equal(rutNormalized(''),null);
});
test('PR-02: formulario exige los datos acordados',()=>{
 assert.deepEqual(validateRequest(valid),{});
 assert.ok(validateRequest({...valid,descripcion:''}).descripcion);
 assert.ok(validateRequest({...valid,comuna:''}).comuna);
 assert.ok(validateRequest({...valid,correo:'no-es-correo'}).correo);
 assert.ok(validateRequest({...valid,acepta_datos:false}).acepta_datos);
 assert.ok(validateRequest({...valid,corporativo:true,rut_empresa:'77.600.762-0',razon_social:'SEFEL'}).rut_empresa);
});
test('PR-03: máximo 10 MB por archivo y tipos reales',()=>{
 assert.equal(MAX_FILE,10485760);
 assert.equal(sniffMime(new Uint8Array([0xff,0xd8,0xff,0xe0])),'image/jpeg');
 assert.equal(sniffMime(new Uint8Array([137,80,78,71,13,10,26,10])),'image/png');
 assert.equal(sniffMime(new TextEncoder().encode('%PDF-1.7')),'application/pdf');
 assert.equal(sniffMime(new Uint8Array([80,75,3,4])),null);
});
test('PR-04: genera 1.000 códigos de 20 caracteres únicos',()=>{
 const codes=Array.from({length:1000},()=>randomCode(20));
 assert.equal(new Set(codes).size,1000);
 assert.ok(codes.every(c=>c.length===20&&/^[A-HJ-NP-Z2-9]{20}$/.test(c)));
});
test('Hash HMAC estable y no reversible en tablas',async()=>{
 const a=await keyedHash('secreto-de-prueba','codigo:ABCDEFGHIJKLMNOPQRST');
 assert.equal(a,await keyedHash('secreto-de-prueba','codigo:ABCDEFGHIJKLMNOPQRST'));
 assert.notEqual(a,await keyedHash('otro-secreto','codigo:ABCDEFGHIJKLMNOPQRST'));
 assert.equal(a.length,64);
});
test('Validación de correo',()=>{
 assert.ok(validEmail('cliente.demo@example.com'));
 assert.equal(validEmail('no@correo'),false);
});
