// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import DocumentWorkspace from '../src/ui/screens/DocumentWorkspace.tsx';
import type { AplikasiState } from '../src/state/store.ts';

const document = {
  dokumen_id:'DOC-1', source_path:'KUB 1/KK/keluarga.jpg', mime_type:'image/jpeg',
  file_size_bytes:1024, kub:'KUB 1', kategori_folder:'KK', kategori_terbaca:'KK',
  status_pipeline:'NEEDS_REVIEW', document_status:'PENDING', notes:null, storage_verified:true,
};
const matches = [
  {match_id:'M-1',id_umat:'U-1',peran:'KEPALA_KELUARGA',dasar_pencocokan:'OCR',status_review:'APPROVED',catatan:null,reviewed_by:'admin',reviewed_at:null,nama:'Maria Satu',jenis_kelamin:'Perempuan',tanggal_lahir:'01/01/1980',umat_kub:'KUB 1',id_kk:'KK-1',nomor_kk:'001',nama_kepala_keluarga:'Maria Satu',alamat_keluarga:'Jalan Uji',keluarga_kub:'KUB 1'},
  {match_id:'M-2',id_umat:'U-2',peran:'ANGGOTA_KELUARGA',dasar_pencocokan:'OCR',status_review:'APPROVED',catatan:null,reviewed_by:'admin',reviewed_at:null,nama:'Yohanes Dua',jenis_kelamin:'Laki-laki',tanggal_lahir:'02/02/2005',umat_kub:'KUB 1',id_kk:'KK-1',nomor_kk:'001',nama_kepala_keluarga:'Maria Satu',alamat_keluarga:'Jalan Uji',keluarga_kub:'KUB 1'},
];
const st = { umat:[{id:'U-1',nama:'Maria Satu',KUB:'KUB 1'},{id:'U-2',nama:'Yohanes Dua',KUB:'KUB 1'},{id:'U-3',nama:'Petrus Tiga',KUB:'KUB 2'}] } as unknown as AplikasiState;

describe('Document Workspace',()=>{
  afterEach(()=>{cleanup();vi.unstubAllGlobals();});
  it('keeps the scan visible with every linked person and family editor links',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({document,matches,previewUrl:'/api/source-documents?fileId=DOC-1'})})) as unknown as typeof fetch);
    render(<DocumentWorkspace dokumenId="DOC-1" st={st} onBack={vi.fn()}/>);
    expect(await screen.findByText('Maria Satu')).toBeInTheDocument();
    expect(screen.getByText('Yohanes Dua')).toBeInTheDocument();
    expect(screen.getByAltText('Scan dokumen sumber')).toHaveAttribute('src','/api/source-documents?fileId=DOC-1');
    expect(screen.getAllByRole('link',{name:/Buka editor keluarga/})).toHaveLength(2);
    expect(screen.getAllByRole('link',{name:/Buka editor data Umat/})).toHaveLength(2);
    expect(screen.getAllByRole('link',{name:/Buka editor data Umat/}).every(link => link.getAttribute('target') === '_blank')).toBe(true);
    expect(screen.getByRole('link',{name:/Buka editor data Umat/})).toBeInTheDocument();
  });

  it('submits an additional person as a pending mapping candidate',async()=>{
    const fetchMock=vi.fn(async(_url:RequestInfo|URL,options?:RequestInit)=>{
      if(options?.method==='POST') return {ok:true,json:async()=>({created:true,item:{id:'M-3',status_review:'PENDING'}})} as Response;
      return {ok:true,json:async()=>({document,matches,previewUrl:'/api/source-documents?fileId=DOC-1'})} as Response;
    });
    vi.stubGlobal('fetch',fetchMock);
    render(<DocumentWorkspace dokumenId="DOC-1" st={st} onBack={vi.fn()}/>);
    await screen.findByText('Maria Satu');
    fireEvent.change(screen.getByLabelText('Pilih Umat canonical'),{target:{value:'U-3'}});
    fireEvent.change(screen.getByLabelText('Peran dalam dokumen'),{target:{value:'ANGGOTA_KELUARGA'}});
    fireEvent.click(screen.getByRole('button',{name:'Ajukan pengaitan'}));
    await waitFor(()=>expect(fetchMock).toHaveBeenCalledWith('/api/source-documents?action=link',expect.objectContaining({method:'POST'})));
    const options=fetchMock.mock.calls[1][1] as RequestInit;
    expect(JSON.parse(String(options.body))).toEqual({dokumenId:'DOC-1',idUmat:'U-3',peran:'ANGGOTA_KELUARGA'});
    expect(await screen.findByText(/Usulan pengaitan ditambahkan ke antrean review/)).toBeInTheDocument();
  });
});
