import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Lampiran } from '../src/engine/types.ts';
import { uploadPrivateAttachment, downloadPrivateAttachment } from '../src/utils/private-storage.ts';

const attachment: Lampiran = {
  id:'scan_001',nama:'ktp.jpg',tipe:'image/jpeg',ukuran:3,sumber:'lokal',
  diunggahPada:'2026-11-23T00:00:00.000Z',data:new Uint8Array([1,2,3]).buffer,
  sha256:'a'.repeat(64),storageStatus:'PENDING',
};

describe('private attachment object storage',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('uploads then verifies the exact size, MIME and SHA-256 before marking VERIFIED',async()=>{
    const fetchMock=vi.fn()
      .mockResolvedValueOnce({ok:true,json:async()=>({url:'https://signed-put.invalid',key:'users/admin/scan_001',requiredHeaders:{'Content-Type':'image/jpeg','x-amz-meta-sha256':'a'.repeat(64)}})})
      .mockResolvedValueOnce({ok:true,status:200})
      .mockResolvedValueOnce({ok:true,json:async()=>({verified:true,key:'users/admin/scan_001',size:3,contentType:'image/jpeg',sha256:'a'.repeat(64)})});
    vi.stubGlobal('fetch',fetchMock);
    const result=await uploadPrivateAttachment(attachment);
    expect(result.storageStatus).toBe('VERIFIED');
    expect(result.storageKey).toBe('users/admin/scan_001');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][1]).toEqual(expect.objectContaining({method:'PUT'}));
  });
  it('rejects a mismatched checksum from the private storage verifier',async()=>{
    const fetchMock=vi.fn()
      .mockResolvedValueOnce({ok:true,json:async()=>({url:'https://signed-put.invalid',key:'users/admin/scan_001',requiredHeaders:{'Content-Type':'image/jpeg','x-amz-meta-sha256':'a'.repeat(64)}})})
      .mockResolvedValueOnce({ok:true,status:200})
      .mockResolvedValueOnce({ok:true,json:async()=>({verified:false,key:'users/admin/scan_001'})});
    vi.stubGlobal('fetch',fetchMock);
    await expect(uploadPrivateAttachment(attachment)).rejects.toThrow('Object storage belum terverifikasi.');
  });
  it('downloads and checks byte length and SHA-256',async()=>{
    const data=new Uint8Array([1,2,3]);
    const hash=await crypto.subtle.digest('SHA-256',data);
    const expected=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    const item={...attachment,sha256:expected,storageStatus:'VERIFIED' as const};
    const fetchMock=vi.fn()
      .mockResolvedValueOnce({ok:true,json:async()=>({url:'https://signed-get.invalid',key:'users/admin/scan_001'})})
      .mockResolvedValueOnce({ok:true,blob:async()=>new Blob([data],{type:'image/jpeg'})});
    vi.stubGlobal('fetch',fetchMock);
    const blob=await downloadPrivateAttachment(item);
    expect(blob.size).toBe(3);
  });
});
