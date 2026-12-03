import {useEffect,useState} from 'react';
import {api,errorText} from './api';

type Article = {id:number;title:string;body:string;published:number};
function useArticles(manage:boolean){
  const [rows,setRows]=useState<Article[]>([]);
  const [error,setError]=useState('');
  const url=manage?'/api/articles/manage':'/api/articles';
  useEffect(()=>{
    let active=true;
    api<Article[]>(url).then(items=>{if(active)setRows(items)}).catch(err=>{if(active)setError(errorText(err))});
    return ()=>{active=false};
  },[url]);
  return {rows,setRows,error,setError,url};
}

export function LaundryArticles(){
  const {rows,error}=useArticles(false);
  return <section className="explore-info" id="artikel"><h2>Artikel cucian</h2>
    {error&&<p role="alert">{error}</p>}
    {rows.map(article=><details key={article.id}><summary>{article.title}</summary><p style={{whiteSpace:'pre-wrap'}}>{article.body}</p></details>)}
    {!rows.length&&!error&&<p>Belum ada artikel terbit.</p>}
  </section>;
}

const blank={id:0,title:'',body:'',published:0};
export function ArticleEditor(){
  const {rows,setRows,error,setError,url}=useArticles(true);
  const [draft,setDraft]=useState<Article>(blank);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function save(remove=false){
    if(remove&&!window.confirm('Hapus artikel “'+draft.title+'”?'))return;
    setBusy(true);setError('');setMessage('');
    try{
      const path='/api/articles'+(draft.id?'/'+draft.id:'');
      await api(path,remove?'DELETE':draft.id?'PUT':'POST',remove?undefined:{...draft,published:!!draft.published});
      setDraft(blank);
      setMessage(remove?'Artikel dihapus.':'Artikel disimpan.');
      setRows(await api<Article[]>(url));
    }catch(e){setError(errorText(e))}finally{setBusy(false)}
  }
  return <section className="staff-column"><h2>Artikel Jelajahi</h2>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
    <form className="staff-card staff-column" onSubmit={e=>{e.preventDefault();void save()}}>
      <h3>{draft.id?'Edit artikel':'Artikel baru'}</h3>
      <label>Judul<input required maxLength={150} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>Isi artikel<textarea required rows={6} maxLength={12000} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
      <label>Status artikel<select value={draft.published} onChange={e=>setDraft({...draft,published:Number(e.target.value)})}><option value={0}>Draf</option><option value={1}>Terbit di Jelajahi</option></select></label>
      <div><button disabled={busy}>Simpan artikel</button>{!!draft.id&&<> <button disabled={busy} type="button" onClick={()=>setDraft(blank)}>Batal</button> <button disabled={busy} type="button" onClick={()=>void save(true)}>Hapus artikel</button></>}</div>
    </form>
    {rows.map(row=><div className="staff-card staff-row" key={row.id}><div><strong>{row.title}</strong><small>{row.published?'Terbit':'Draf'}</small></div><button disabled={busy} onClick={()=>{setDraft(row);setMessage('')}}>Edit</button></div>)}
  </section>;
}
