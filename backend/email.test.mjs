import {test} from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import {accountEmail,emailEnabled} from './email.mjs';

const email='customer@example.org';
const client={query:async sql=>({rowCount:1,rows:[{id:1,primary_email:sql.includes('OR username')?email:null}]})};
const verify=()=>accountEmail(client,{id:1},'request-email',{email,currentPassword:'test'},async()=>true);
function setup(t){
  const original=process.env;
  process.env={...original,NODE_ENV:'production',PUBLIC_ORIGIN:'https://example.org',
    SMTP_URL:'smtp://127.0.0.1:1025',MAIL_FROM:'JINJA Laundry <sender@example.org>',
    GMAIL_CLIENT_ID:'client',GMAIL_CLIENT_SECRET:'secret',GMAIL_REFRESH_TOKEN:'refresh'};
  t.after(()=>{process.env=original});
}

test('Mailpit lokal tetap memakai SMTP, produksi memerlukan OAuth',async t=>{
  setup(t);
  delete process.env.GMAIL_REFRESH_TOKEN;
  assert.equal(emailEnabled(),false);
  process.env.NODE_ENV='development';
  const smtp=t.mock.method(nodemailer,'createTransport',()=>({sendMail:async()=>{}}));
  await verify();
  assert.equal(smtp.mock.calls[0].arguments[0],process.env.SMTP_URL);
});

test('Gmail mengirim kode dan tautan pemulihan ke penerima yang sesuai',async t=>{
  setup(t);
  const request=t.mock.method(globalThis,'fetch',async url=>url==='https://oauth2.googleapis.com/token'
    ?Response.json({access_token:'access'}):Response.json({id:'sent'}));
  await verify();
  await accountEmail(client,null,'request-recovery',{email});
  const calls=request.mock.calls;
  assert.equal(calls.length,4);
  for(const i of [0,2]){
    assert.equal(calls[i].arguments[1].body.get('refresh_token'),'refresh');
    const [url,options]=calls[i+1].arguments;
    assert.equal(url,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    assert.equal(options.headers.Authorization,'Bearer access');
    const mime=Buffer.from(JSON.parse(options.body).raw,'base64url').toString().replace(/=\r\n/g,'');
    assert.ok(mime.includes('To: '+email));
    assert.ok(mime.includes('From: JINJA Laundry <sender@example.org>'));
    assert.match(mime,i===0?/[a-f0-9]{32}/:/https:\/\/example.org\/#pulihkan-akun\/[a-f0-9]{64}/);
  }
});

test('Kegagalan OAuth atau Gmail menghasilkan pesan aman tanpa fallback SMTP',async t=>{
  setup(t);
  for(const failure of [1,2]){
    let count=0;
    const request=t.mock.method(globalThis,'fetch',async()=>++count===failure
      ?new Response('sensitive',{status:403}):Response.json({access_token:'access'}));
    await assert.rejects(verify(),{status:503,message:'Email belum dapat dikirim. Silakan coba lagi nanti.'});
    assert.equal(count,failure);
    request.mock.restore();
  }
});
