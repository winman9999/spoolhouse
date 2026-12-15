// Read one immutable upload at a time. D1, never KV, decides who may access it.
export function kvMedia(kv) {
  return {
    async put(key,bytes,{httpMetadata}){
      return kv.put(key,bytes,{metadata:httpMetadata});
    },
    async delete(keys) {
      const list=Array.isArray(keys)?keys:[keys];
      await Promise.all(list.map(k=>kv.delete(k)));
    },
    async head(key) {
      const {value,metadata}=await kv.getWithMetadata(key,'arrayBuffer');
      if(!value)return null;
      this.current={key,value};
      return {size:value.byteLength,httpMetadata:metadata};
    },
    async get(key,opts) {
      const range=opts?.range;
      const buf=this.current?.key===key?this.current.value:await kv.get(key,'arrayBuffer');
      if(!buf)return null;
      return {body:range?new Uint8Array(buf,range.offset,range.length):buf};
    }
  };
}
