import {motionPaused} from './motion';
import './confirm-action.css';

// A separate modal also works inside the expanded reservation dialog.
// Pemanggil menunggu hasil konfirmasi sebelum menghapus data. Uji tombol Batal dan Escape saat mengubah dialog.
export function confirmAction(title:string, detail:string, action='Ya, hapus', tone:'danger'|'primary'='danger'){
  const dialog=document.createElement('dialog');
  dialog.className='confirm-action';
  dialog.dataset.tone=tone;
  dialog.setAttribute('aria-labelledby','confirm-title');
  dialog.setAttribute('aria-describedby','confirm-detail');
  const heading=document.createElement('h2');
  heading.id='confirm-title';
  heading.textContent=title;
  const description=document.createElement('p');
  description.id='confirm-detail';
  description.textContent=detail;
  const buttons=document.createElement('div');
  const cancel=document.createElement('button');
  cancel.textContent='Batal';
  cancel.autofocus=true;
  // Pisahkan tombol persetujuan dari pembatalan agar menutup dialog tidak menjalankan aksi berbahaya.
  const accept=document.createElement('button');
  accept.textContent=action;
  buttons.append(cancel,accept);
  dialog.append(heading,description,buttons);
  document.body.append(dialog);
  return new Promise<boolean>(resolve=>{
    const dismiss=()=>dialog.close();
    cancel.onclick=dismiss;
    accept.onclick=()=>dialog.close('confirmed');
    window.addEventListener('hashchange',dismiss);
    dialog.onclose=()=>{
      window.removeEventListener('hashchange',dismiss);
      dialog.remove();
      resolve(dialog.returnValue==='confirmed');
    };
    dialog.showModal();
    if(!motionPaused())dialog.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:170,easing:'ease-out'});
  });
}
