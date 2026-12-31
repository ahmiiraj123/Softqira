import test from 'node:test';import assert from 'node:assert/strict';
import {buildPayload,validateStyle,svgForMatrix} from '../tools/qrcode/qr-payload.mjs';
test('all supported content types generate standards-style QR data safely',()=>{
 assert.equal(buildPayload('url',{value:'example.com/path'}),'https://example.com/path');
 assert.equal(buildPayload('text',{value:'Hello world'}),'Hello world');
 assert.equal(buildPayload('wifi',{ssid:'Cafe;Guest',security:'WPA',password:'abc;123',hidden:true}),'WIFI:T:WPA;S:Cafe\\;Guest;P:abc\\;123;H:true;;');
 assert.equal(buildPayload('email',{email:'a@example.com',subject:'A & B',message:'Hello'}),'mailto:a@example.com?subject=A%20%26%20B&body=Hello');
 assert.equal(buildPayload('phone',{number:'+44 7700 900123'}),'tel:+447700900123');
 assert.equal(buildPayload('sms',{number:'+44 7700 900123',message:'Hello & bye'}),'sms:+447700900123?body=Hello%20%26%20bye');
 assert.equal(buildPayload('whatsapp',{number:'+44 7700 900123',message:'Hello'}),'https://wa.me/447700900123?text=Hello');
 assert.match(buildPayload('vcard',{name:'Ada, Test',phone:'+44 7700 900123',email:'a@example.com'}),/BEGIN:VCARD\r\nVERSION:3.0\r\nN:[^\r]*\r\nFN:Ada\\, Test/);
 assert.equal(buildPayload('location',{lat:'51.5',lon:'0.1'}),'geo:51.5,0.1');
 assert.throws(()=>buildPayload('url',{value:'javascript:alert(1)'}));
 assert.throws(()=>buildPayload('location',{lat:'92',lon:'0'}));
 assert.throws(()=>buildPayload('wifi',{ssid:'',security:'WPA',password:'x'}));
});
test('reject unreadable colors, unsafe style or out-of-range payload; SVG includes quiet zone and no untrusted markup',()=>{
 assert.throws(()=>validateStyle({foreground:'#eeeeee',background:'#ffffff',size:512,margin:4,level:'M'}));
 assert.throws(()=>validateStyle({foreground:'#000000',background:'#ffffff',size:512,margin:0,level:'M'}));
 assert.throws(()=>buildPayload('text',{value:'x'.repeat(1201)}));
 const style=validateStyle({foreground:'#111827',background:'#ffffff',size:512,margin:4,level:'Q'});
 const qr={size:2,data:Uint8Array.from([1,0,0,1])};
 const svg=svgForMatrix(qr,style);
 assert.match(svg,/viewBox="0 0 10 10"/);assert.match(svg,/fill="#111827"/);assert.match(svg,/M4 4h1v1h-1z/);
});
test('optional rounded and dots style preserves all reserved dark modules and quiet zone',()=>{
 const config={foreground:'#111827',background:'#ffffff',size:512,margin:4,level:'M'};
 const qr={size:2,data:Uint8Array.from([1,1,0,1]),reservedBit:Uint8Array.from([1,0,0,1])};
 const classic=svgForMatrix(qr,validateStyle(config));
 assert.match(classic,/M4 4h1v1h-1zM5 4h1v1h-1zM5 5h1v1h-1z/);
 for(const pattern of ['rounded','dots']){
  const svg=svgForMatrix(qr,validateStyle({...config,pattern}));
  assert.match(svg,/viewBox="0 0 10 10"/);
  assert.match(svg,/M4 4h1v1h-1z/);
  assert.match(svg,/M5 5h1v1h-1z/);
  assert.doesNotMatch(svg,/M5 4h1v1h-1z/);
  assert.match(svg,/shape-rendering="geometricPrecision"/);
 }
 assert.throws(()=>validateStyle({...config,pattern:'<script>'}));
});
