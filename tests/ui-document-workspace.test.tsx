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
const st = { kk:[{id:'KK-1',nomorKK:'001',namaKepalaKeluarga:'Maria Satu',alamat:'Jalan Uji',KUB:'KUB 1'}], umat:[{id:'U-1',idKK:'KK-1',nama:'Maria Satu',KUB:'KUB 1',jenisKelamin:'Perempuan',tanggalLahir:'01/01/1980'},{id:'U-2',idKK:'KK-1',nama:'Yohanes Dua',KUB:'KUB 1',jenisKelamin:'Laki-laki',tanggalLahir:'02/02/2005'},{id:'U-3',idKK:'',nama:'Petrus Tiga',KUB:'KUB 2',jenisKelamin:'Laki-laki',tanggalLahir:'03/03/2000'}] } as unknown as AplikasiState;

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
  });

  it('submits an additional person as a pending mapping candidate',async()=>{
    const fetchMock=vi.fn(async(_url:RequestInfo|URL,options?:RequestInit)=>{
      if(options?.method==='POST') return {ok:true,json:async()=>({created:true,item:{id:'M-3',status_review:'APPROVED'}})} as Response;
      return {ok:true,json:async()=>({document,matches,previewUrl:'/api/source-documents?fileId=DOC-1'})} as Response;
    });
    vi.stubGlobal('fetch',fetchMock);
    render(<DocumentWorkspace dokumenId="DOC-1" st={st} onBack={vi.fn()}/>);
    await screen.findByText('Maria Satu');
    fireEvent.change(screen.getByLabelText('Cari orang atau keluarga'),{target:{value:'Petrus'}});
    fireEvent.click(screen.getByLabelText(/Petrus Tiga/));
    fireEvent.change(screen.getByLabelText('Hubungan orang dengan dokumen'),{target:{value:'ANGGOTA_KELUARGA'}});
    fireEvent.click(screen.getByRole('button',{name:'Simpan 1 tautan Umat'}));
    await waitFor(()=>expect(fetchMock).toHaveBeenCalledWith('/api/source-documents?action=link',expect.objectContaining({method:'POST'})));
    const options=fetchMock.mock.calls[1][1] as RequestInit;
    expect(JSON.parse(String(options.body))).toEqual({dokumenId:'DOC-1',idUmat:'U-3',peran:'ANGGOTA_KELUARGA'});
    expect(await screen.findByText(/1 tautan Umat langsung disimpan dan disahkan/)).toBeInTheDocument();
  });
});


describe('Document Workspace relationship search',()=>{
  afterEach(()=>{cleanup();vi.unstubAllGlobals();});
  it('searches by family head and groups people without auto-selecting the head',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({document,matches:[],previewUrl:null})})) as unknown as typeof fetch);
    render(<DocumentWorkspace dokumenId="DOC-1" st={st} onBack={vi.fn()}/>);
    await screen.findByText('Hubungkan dokumen dengan Umat');
    fireEvent.change(screen.getByLabelText('Cari orang atau keluarga'),{target:{value:'Maria Satu'}});
    expect(screen.getByText('Yohanes Dua')).toBeInTheDocument();
    expect(screen.getAllByText('Maria Satu').length).toBeGreaterThan(0);
    expect(screen.getByText(/001 · KUB 1 · Jalan Uji/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Maria Satu/)).not.toBeChecked();
  });
});
