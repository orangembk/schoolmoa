const fs=require('fs'), vm=require('vm'), assert=require('assert/strict'),crypto=require('crypto');
for(const file of ['Owner','Code']){
 const ctx={Utilities:{getUuid:crypto.randomUUID,newBlob:s=>({getBytes:()=>Buffer.from(s)}),DigestAlgorithm:{},computeDigest:(_,d)=>crypto.createHash('sha256').update(d).digest()},CacheService:{getScriptCache:()=>({remove(){}})}};
 vm.runInNewContext(fs.readFileSync('staff/'+file+'.gs.txt','utf8'),ctx)
 const s=ctx.school_('school'),db={schools:[s]},store=new Map(),cache={put:(k,v)=>store.set(k,v),get:k=>store.get(k),remove:k=>store.delete(k)};
 for (const name of ['root','admin','staff','legacy','first']) ctx.account_(s,name,'job','','0031',['root','admin'].includes(name)?name:'staff');
 const [root,adm,user,legacy,first]=s.users;
 const me=file==='Owner'?root:adm;
 const session={school:s.name,id:me.id,version:me.password};
 const run=(a,u,extra={})=>ctx.run_(db,a,{id:u.id,...extra},session);
 const login=(u,pass,next)=>ctx.dispatch_(db,cache,()=>{},'login',{school:s.name,name:u.name,pass,next},'');
 const key=login(user,'0031','example-01234');
 const prev=JSON.parse(store.get((file==='Owner'?'session':'staff-session:')+key));
 const view=run('view',user);
 assert(!JSON.stringify(view).includes(user.resetHash));
 assert.throws(()=>run('reset',root));
 assert.throws(()=>run('reset',me));
 assert.throws(()=>ctx.run_(db,'reset',{id:adm.id},prev));
 assert.throws(()=>run('registerResetPin',user,{last:'0000'}));
 run('reset',user);
 assert.throws(()=>ctx.run_(db,'view',{},prev));
 assert.throws(()=>login(user,'example-01234'));
 assert(login(user,'0031').needsPassword);
 login(user,'0031','example-12345');
 run('reset',user);assert(login(user,'0031').needsPassword);
 delete first.resetHash;login(first,'0031','example-12345');run('reset',first);assert(login(first,'0031').needsPassword)
 login(legacy,'0031','example-12345');delete legacy.resetHash;
 assert.throws(()=>run('reset',legacy));
 assert.throws(()=>run('registerResetPin',legacy,{last:'12'}))
 run('registerResetPin',legacy,{last:'0031'});
 assert(login(legacy,'example-12345'));
 run('reset',legacy);assert(login(legacy,'0031').needsPassword);
 console.log(file,'passed')
}
