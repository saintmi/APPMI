import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AplikasiState } from '../../state/store.ts';
import DocumentImageViewer from '../components/DocumentImageViewer.tsx';

type Match = {
  match_id: string; id_umat: string; peran: string; dasar_pencocokan: string; status_review: string;
  catatan: string | null; reviewed_by: string | null; reviewed_at: string | null; nama: string;
  jenis_kelamin: string; tanggal_lahir: string; umat_kub: string; id_kk: string | null;
  nomor_kk: string | null; nama_kepala_keluarga: string | null; alamat_keluarga: string | null; keluarga_kub: string | null;
};
type Document = {
  dokumen_id: string; source_path: string; mime_type: string | null; file_size_bytes: number | null;
  kub: string; kategori_folder: string; kategori_terbaca: string | null; status_pipeline: string;
  document_status: string; notes: string | null; storage_verified: boolean;
};
type Payload = { document: Document; matches: Match[]; previewUrl: string | null };

export default function DocumentWorkspace({ dokumenId, st, onBack }: {
  dokumenId: string; st: AplikasiState; onBack: () => void;
}) {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [personQuery, setPersonQuery] = useState('');
  const [selectedPeople, setSelectedPeople] = useState<string[]>([]);
  const [role, setRole] = useState('SUBJEK');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/source-documents?action=workspace&fileId=' + encodeURIComponent(dokumenId), { credentials: 'same-origin' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Gagal memuat workspace.');
      setData(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally { setLoading(false); }
  }, [dokumenId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const candidates = useMemo(() => {
    const q=personQuery.trim().toLocaleLowerCase('id-ID'), linked=new Set(data?.matches.map(m=>m.id_umat)??[]);
    const families=new Map(st.kk.map(k=>[k.id,k]));
    return st.umat.filter(u=>!linked.has(u.id)).filter(u=>{
      if(!q)return true; const k=families.get(u.idKK);
      return [u.nama,u.id,u.nik,u.KUB,u.alamat,k?.namaKepalaKeluarga,k?.nomorKK,k?.id,k?.alamat]
        .some(v=>String(v??'').toLocaleLowerCase('id-ID').includes(q));
    }).sort((x,y)=>(families.get(x.idKK)?.namaKepalaKeluarga??'').localeCompare(families.get(y.idKK)?.namaKepalaKeluarga??'','id')||x.nama.localeCompare(y.nama,'id'));
  },[data?.matches,personQuery,st.kk,st.umat]);
  const candidateGroups=useMemo(()=>{
    const families=new Map(st.kk.map(k=>[k.id,k])), groups=new Map<string,{title:string;meta:string;people:typeof candidates}>();
    for(const person of candidates){const family=families.get(person.idKK),key=family?.id??'no-family';
      const group=groups.get(key)??{title:family?.namaKepalaKeluarga||'Belum terhubung ke keluarga',
        meta:family?[family.nomorKK,family.KUB,family.alamat].filter(Boolean).join(' · '):'Data keluarga belum tersedia',people:[]};
      group.people.push(person);groups.set(key,group);}
    return [...groups.entries()];
  },[candidates,st.kk]);
  const addLink=async()=>{
    if(!selectedPeople.length)return;setBusy(true);setMessage('');
    let created=0,existing=0;const failed:string[]=[],failedIds:string[]=[];
    for(const idUmat of selectedPeople){const person=st.umat.find(u=>u.id===idUmat);
      try{const response=await fetch('/api/source-documents?action=link',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dokumenId,idUmat,peran:role})});
        const body=await response.json();if(!response.ok)throw new Error(body.error||'Pengaitan gagal.');if(body.created)created++;else existing++;
      }catch{failed.push(person?.nama||idUmat);failedIds.push(idUmat);}}
    setSelectedPeople(failedIds);
    setMessage([created?created+' tautan Umat langsung disimpan dan disahkan':'',existing?existing+' relasi sudah tersimpan':'',failed.length?failed.length+' gagal: '+failed.join(', '):''].filter(Boolean).join('. ')+'.');
    await load();setBusy(false);
  };
  const togglePerson=(id:string)=>setSelectedPeople(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);
  const category=(data?.document.kategori_terbaca||data?.document.kategori_folder||'').toUpperCase();
  const roleOptions: [string,string][]=category.includes('KK')
    ? [['KEPALA_KELUARGA','Kepala keluarga'],['ANGGOTA_KELUARGA','Anggota keluarga'],['PASANGAN','Pasangan'],['SUBJEK','Subjek dokumen'],['LAINNYA','Lainnya']]
    : category.includes('BAPTIS')||category.includes('PERMANDIAN')
      ? [['SUBJEK','Orang yang dibaptis'],['SAKSI','Saksi / wali baptis'],['ANGGOTA_KELUARGA','Anggota keluarga'],['LAINNYA','Lainnya']]
      : [['SUBJEK','Subjek dokumen'],['KEPALA_KELUARGA','Kepala keluarga'],['ANGGOTA_KELUARGA','Anggota keluarga'],['PASANGAN','Pasangan'],['SAKSI','Saksi'],['LAINNYA','Lainnya']];


  if (loading) return <section className="page-card page-card--wide document-workspace-page">
    <button className="btn btn--ghost" onClick={onBack}>← Kembali</button>
    <p className="muted" role="status">Memuat ruang kerja dokumen…</p>
  </section>;
  if (error || !data) return <section className="page-card page-card--wide document-workspace-page">
    <button className="btn btn--ghost" onClick={onBack}>← Kembali</button>
    <div role="alert" className="msg-error">{error || 'Dokumen tidak ditemukan.'}</div>
    <button className="btn btn--secondary" onClick={() => void load()}>Coba lagi</button>
  </section>;

  const document = data.document;
  const fileName = document.source_path.split('/').pop() || document.source_path;

  return <section className="page-card page-card--wide document-workspace-page">
    <div className="document-workspace__topbar">
      <button className="btn btn--ghost" onClick={onBack}>← Kembali ke Document Center</button>
      <a className="btn btn--secondary" href="#/ocr-review">Buka antrean pemeriksaan OCR</a>
    </div>
    <header className="document-workspace__header">
      <div><p className="work-home__eyebrow">RUANG KERJA BUKTI</p><h2>{fileName}</h2>
        <p className="muted">{document.kub} · {document.kategori_folder} · {document.kategori_terbaca || 'Belum diklasifikasi'}</p></div>
      <span className={`status-pill status-pill--${document.document_status.toLowerCase().replaceAll('_', '-')}`}>{document.document_status}</span>
    </header>

    <div className="document-workspace">
      <article className="card document-workspace__preview">
        <div className="card__header"><div><h3 className="card__title">Dokumen sumber (bukti asli)</h3>
          <p className="card__subtitle">{document.storage_verified ? 'Preview dari penyimpanan private terverifikasi.' : 'Preview dikunci sampai file asli terverifikasi.'}</p></div></div>
        <div className="card__body document-workspace__preview-body">
          {!data.previewUrl ? <div role="status" className="msg-warn">Scan belum terverifikasi di penyimpanan private. Pratinjau dikunci.</div> :
            document.mime_type?.startsWith('image/') ? <DocumentImageViewer src={data.previewUrl} documentId={document.dokumen_id} /> :
            document.mime_type === 'application/pdf' ? <iframe className="document-workspace__pdf" title={'Scan dokumen ' + fileName} src={data.previewUrl} /> :
            <a className="btn btn--secondary" href={data.previewUrl} target="_blank" rel="noopener noreferrer">Buka scan asli</a>}
        </div>
      </article>

      <div className="document-workspace__details">
        <article className="card">
          <div className="card__header"><h3 className="card__title">Umat yang terkait ({data.matches.length})</h3></div>
          <div className="card__body">
            {data.matches.length === 0 ? <p className="muted">Belum ada relasi Umat. Tambahkan usulan pengaitan di bawah.</p> :
              <div className="document-workspace__match-list">{data.matches.map(match => <article className="document-workspace__match" key={match.match_id}>
                <div><strong>{match.nama}</strong><p className="muted">{match.id_umat} · {match.peran} · {match.status_review}</p></div>
                <p className="muted">KUB {match.umat_kub || '—'} · Lahir {match.tanggal_lahir || '—'}</p>
                {match.id_kk ? <p className="muted">Keluarga: {match.nama_kepala_keluarga || match.nomor_kk || match.id_kk} · {match.alamat_keluarga || ''}</p> : <p className="muted">Belum terhubung ke keluarga.</p>}
                <div className="cluster">
                  {match.id_kk && <a href={'#/kk/' + encodeURIComponent(match.id_kk)} target="_blank" rel="noopener noreferrer">Buka editor keluarga ↗</a>}
                  <a href={'#/umat/' + encodeURIComponent(match.id_umat)} target="_blank" rel="noopener noreferrer">Buka editor data Umat ↗</a>
                </div>
              </article>)}</div>}
          </div>
        </article>

        <article className="card">
          <div className="card__header"><h3 className="card__title">Hubungkan dokumen dengan Umat</h3></div>
          <div className="card__body stack--tight">
            <p className="msg-info">Umat terdaftar adalah orang yang sudah ada di APPMI, bukan khusus kepala keluarga. Pilih orang yang tercantum pada dokumen. Ini hanya usulan relasi; tidak membuat Umat/KK baru dan tidak mengubah data master.</p>
            <label className="field" htmlFor="workspace-person-search"><span className="field__label">Cari orang atau keluarga</span>
              <input className="field__control" id="workspace-person-search" type="search" placeholder="Nama, NIK, ID Umat, nomor KK, kepala keluarga, KUB, alamat…" value={personQuery} onChange={e=>setPersonQuery(e.target.value)}/>
            </label>
            <p className="muted">{candidates.length} orang ditemukan · {selectedPeople.length} dipilih</p>
            <div className="document-workspace__candidate-list">
              {candidateGroups.map(([key,g])=><section key={key}>
                <strong>{g.title}</strong><p className="muted">{g.meta}</p>
                {g.people.map(person=><label className="document-workspace__candidate" key={person.id}>
                  <input type="checkbox" checked={selectedPeople.includes(person.id)} onChange={()=>togglePerson(person.id)}/>
                  <span><strong>{person.nama}</strong><small>{person.id} · {person.KUB} · {person.jenisKelamin} · Lahir {person.tanggalLahir}</small></span>
                </label>)}
              </section>)}
              {!candidates.length&&<p role="status" className="muted">{personQuery?'Tidak ada hasil. Coba kata kunci lain.':'Semua Umat sudah terhubung atau belum ada data.'}</p>}
            </div>
            <div className="cluster">
              <button type="button" className="btn btn--ghost" onClick={()=>setSelectedPeople(candidates.map(x=>x.id))} disabled={!candidates.length}>Pilih semua hasil</button>
              <button type="button" className="btn btn--ghost" onClick={()=>setSelectedPeople([])} disabled={!selectedPeople.length}>Kosongkan</button>
            </div>
            <label className="field" htmlFor="workspace-role"><span className="field__label">Hubungan orang dengan dokumen</span>
              <select className="field__control" id="workspace-role" value={role} onChange={e=>setRole(e.target.value)}>
                {roleOptions.map(([v,l])=><option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <button className="btn btn--primary" disabled={!selectedPeople.length||busy} onClick={()=>void addLink()}>{busy?'Menyimpan…':'Simpan '+selectedPeople.length+' tautan Umat'}</button>
            {message&&<p role="status" className="msg-info">{message}</p>}
            <p className="muted">Tautan langsung aktif setelah disimpan oleh petugas berwenang. Data master Umat dan KK tidak diubah.</p>
          </div>
        </article>
      </div>
    </div>
  </section>;
}
