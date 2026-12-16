import test from 'node:test';
import assert from 'node:assert/strict';
import {quote,validQuantity} from '../src/compare.ts';

const lines=[{name:'Cuci lipat',unit:'kg',quantity:2.5},{name:'Sepatu',unit:'pcs',quantity:2}];
const shop={delivery:{area:'Gubeng; Tandes',fee:12000},services:[
 {id:'local-a',name:'Cuci lipat',unit:'kg',price:7001,available:true},
 {id:'local-b',name:'Sepatu',unit:'pcs',price:20000,available:true}
]};

test('Mixed quote rounds per line, adds one return fee and uses local service IDs',()=>{
 const delivery=quote(shop,lines,true,'Tandes');
 assert.equal(delivery.total,69503);
 assert.deepEqual(delivery.selection,{area:'Tandes',method:'pickup',amounts:{'local-a':2.5,'local-b':2}});
 assert.equal(quote(shop,lines,false,'').total,57503);
});
test('Unserved areas and incomplete baskets never produce partial prices',()=>{
 assert.equal(quote(shop,lines,true,'Wonokromo'),null);
 assert.equal(quote({...shop,delivery:null},lines,true,''),null);
 assert.equal(quote({...shop,services:[shop.services[0]]},lines,false,''),null);
 assert.equal(quote({...shop,services:shop.services.map(s=>({...s,available:false}))},lines,false,''),null);
 assert.equal(quote(shop,[{...lines[0],unit:'pcs'}],false,''),null);
});
test('Quantities must be valid for checkout',()=>{
 for(const quantity of [0,-1,1.013,1001,NaN])assert.equal(validQuantity({...lines[0],quantity}),false);
 assert.equal(validQuantity({...lines[1],quantity:1.5}),false);
});

import {minutesWIB,isOpen,durationHours,turnaround} from '../src/compare.ts';
test('WIB hours respect opening, closing, overnight and unknown schedules',()=>{
 const at=minutesWIB(new Date('2026-12-15T01:00:00Z'));
 assert.equal(at,480);
 assert.equal(isOpen('08:00–18:00 WIB',at),true);
 assert.equal(isOpen('07.00-08.00',at),false);
 assert.equal(isOpen('21–06',120),true);
 assert.equal(isOpen('21–06',at),false);
 assert.equal(isOpen('00:00–24:00',1439),true);
 assert.equal(isOpen('Senin 06–10',at),null);
 assert.equal(isOpen('08:60–25:00',at),null);
});
test('Fastest single offer and slowest basket line use upper duration bounds',()=>{
 const services=[{eta:'90 menit'},{eta:'2–3 hari'},{eta:'1,25 jam'}];
 assert.equal(turnaround(services,false),1.25);
 assert.equal(turnaround(services,true),72);
 assert.equal(durationHours({eta:'sesuai antrean'}),Infinity);
 assert.equal(turnaround([...services,{eta:'2 hari kerja'}],true),Infinity);
 assert.equal(turnaround([],true),Infinity);
});
