import { useCallback, useEffect, useState } from 'react';
import type { AplikasiState } from '../../state/store.ts';

type Match = {
  match_id:string; id_umat:string; peran:string; dasar_pencocokan:string; status_review:string;
  catatan:string|null; reviewed_by:string|null; reviewed_at:string|null; nama:string;
  jenis_kelamin:string; tanggal_lahir:string; umat_kub:string; id_kk:string|null;
  nomor_kk:string|null; nama_kepala_keluarga:string|null; alamat_keluarga:string|null; keluarga_kub:string|null;
};
type Document = { dokumen_id:string; source_path:string; mime_type:string|null; file_size_bytes:number|null;
  kub:string; kategori_folder:string; kategori_terbaca:string|null; status_pipeline:string;
  document_status:string; notes:string|null; storage_verified:boolean };
type Payload={document:Document;matches:Match[];previewUrl:string|null};
export default function DocumentWorkspace({dokumenId,st,onBack}:{dokumenId:string;st:AplikasiState;onBack:()=>void}) {
 const [data,setData]=useState<Payload|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[personId,setPersonId]=useState(''),[role,setRole]=useState('SUBJEK'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const load=useCallback(async()=>{setLoading(true);setError('');try{const r=await fetch('/api/source-documents?action=workspace&fileId='+encodeURIComponent(dokumenId),{credentials:'same-origin'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Gagal memuat workspace.');setData(d);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setLoading(false);}},[dokumenId]);
 useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[load]);
 const addLink=async()=>{if(!personId)return;setBusy(true);setMessage('');try{const r=await fetch('/api/source-documents?action=link',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dokumenId,idUmat:personId,peran:role})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Pengaitan gagal.');setMessage(d.created?'Usulan pengaitan ditambahkan ke antrean review.':'Relasi ini sudah ada; statusnya tidak diubah.');await load();}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 if(loading)return <section className="page-card"><button className="btn btn--ghost" onClick={onBack}>← Kembali</button><p>Memuat ruang kerja dokumen…</p></section>;
 if(error||!data)return <section className="page-card"><button className="btn btn--ghost" onClick={onBack}>← Kembali</button><p role="alert" className="msg-info">{error||'Dokumen tidak ditemukan.'}</p></section>;
 const d=data.document;
 return <section className="page-card">
  <div className="cluster" style={{justifyContent:'space-between'}}><button className="btn btn--ghost" onClick={onBack}>← Kembali ke Document Center</button><a className="btn btn--secondary" href="#/ocr-review">Buka pemeriksaan OCR</a></div>
  <h2>{d.source_path.split('/').pop()||d.source_path}</h2>
  <p className="muted">{d.kub} · {d.kategori_folder} · {d.kategori_terbaca||'Belum diklasifikasi'} · Status {d.document_status}</p>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,320px),1fr))',gap:16,alignItems:'start'}}>
   <article className="card"><div className="card__header"><b>Scan sumber (bukti asli)</b></div><div className="card__body">
    {!data.previewUrl?<p role="status" className="msg-info">Scan belum terverifikasi di penyimpanan private. Pratinjau dikunci.</p>:
     d.mime_type?.startsWith('image/')?<img src={data.previewUrl} alt="Scan dokumen sumber" style={{display:'block',maxWidth:'100%',maxHeight:760,objectFit:'contain',margin:'0 auto'}}/>:
     d.mime_type==='application/pdf'?<iframe title="Scan dokumen sumber" src={data.previewUrl} style={{width:'100%',height:760,border:0}}/>:
     <a href={data.previewUrl} target="_blank" rel="noopener noreferrer">Buka scan asli</a>}
   </div></article>
   <div className="stack">
    <article className="card"><div className="card__header"><b>Umat yang terkait dengan dokumen ini ({data.matches.length})</b></div><div className="card__body stack--tight">
     {data.matches.length===0?<p className="muted">Belum ada relasi Umat. Tambahkan usulan pengaitan di bawah.</p>:data.matches.map(m=><div className="card" key={m.match_id}><div className="card__body stack--tight">
      <b>{m.nama}</b><span className="muted">{m.id_umat} · {m.peran} · {m.status_review}</span>
      <span className="muted">KUB {m.umat_kub||'—'} · Lahir {m.tanggal_lahir||'—'}</span>
      {m.id_kk?<><span className="muted">Keluarga: {m.nama_kepala_keluarga||m.nomor_kk||m.id_kk}</span><span className="muted">{m.alamat_keluarga||''}</span><a href={'#/kk/'+encodeURIComponent(m.id_kk)} target="_blank" rel="noopener noreferrer">Buka editor keluarga →</a></>:<span className="muted">Belum terhubung ke keluarga.</span>}
      <a href={'#/umat/'+encodeURIComponent(m.id_umat)} target="_blank" rel="noopener noreferrer">Buka editor data Umat →</a>
     </div></div>)}
    </div></article>
    <article className="card"><div className="card__header"><b>Tambahkan relasi Umat</b></div><div className="card__body stack--tight">
     <label htmlFor="workspace-person">Pilih Umat canonical</label><select id="workspace-person" value={personId} onChange={e=>setPersonId(e.target.value)}><option value="">Pilih Umat…</option>{st.umat.map(u=><option key={u.id} value={u.id}>{u.nama} — {u.id} ({u.KUB})</option>)}</select>
     <label htmlFor="workspace-role">Peran dalam dokumen</label><select id="workspace-role" value={role} onChange={e=>setRole(e.target.value)}><option value="SUBJEK">Subjek</option><option value="KEPALA_KELUARGA">Kepala keluarga</option><option value="ANGGOTA_KELUARGA">Anggota keluarga</option><option value="PASANGAN">Pasangan</option><option value="SAKSI">Saksi</option><option value="LAINNYA">Lainnya</option></select>
     <button className="btn btn--primary" disabled={!personId||busy} onClick={()=>void addLink()}>{busy?'Menyimpan…':'Ajukan pengaitan'}</button>
     {message&&<p role="status" className="msg-info">{message}</p>}<p className="muted">Pengaitan baru berstatus menunggu pemeriksaan. Data canonical tidak berubah sampai petugas menyetujui relasi di antrean OCR.</p>
    </div></article>
   </div>
  </div>
 </section>;
}
