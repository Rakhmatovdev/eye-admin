import{describe,it,expect,vi,beforeEach}from'vitest';
import client from './client';
import{sensorsApi}from'./sensors';
vi.mock('./client',()=>({default:{get:vi.fn(),post:vi.fn(),put:vi.fn(),delete:vi.fn()}}));
beforeEach(()=>vi.resetAllMocks());
describe('sensor read integrity',()=>{
 it('keeps a successful empty sensor response empty',async()=>{vi.mocked(client.get).mockResolvedValue({data:{data:[]}});expect(await sensorsApi.list()).toEqual([]);vi.mocked(client.get).mockResolvedValue({data:{data:null}});expect(await sensorsApi.list()).toEqual([]);});
 it('propagates failures instead of inventing sensors, counts or detections',async()=>{vi.mocked(client.get).mockRejectedValue(new Error('offline'));await expect(sensorsApi.list()).rejects.toThrow('offline');await expect(sensorsApi.stats()).rejects.toThrow('offline');await expect(sensorsApi.detections()).rejects.toThrow('offline');});
});
