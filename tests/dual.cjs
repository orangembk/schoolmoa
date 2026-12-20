const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const crypto = require("node:crypto");
function app(file) {
  const ctx = { Utilities: { getUuid:crypto.randomUUID, DigestAlgorithm:{},
    computeDigest:(_,v)=>crypto.createHash("sha256").update(v).digest() } };
  vm.runInNewContext(fs.readFileSync("staff/"+file+".gs.txt","utf8"),ctx);
  return ctx;
}
const staff=app("Code"), owner=app("Owner");
const s=staff.school_("A"), other=staff.school_("B"), db={schools:[s,other]};
const account={id:"same",role:"root",name:"manager",first:false,password:staff.hash_("fixture-password")};
s.users.push(account);
s.certs.push({id:"certificate",owner:"same"});
const cache=new Map();
cache.put=cache.set;
cache.remove=cache.delete;
const call=(app,action,p={},token="")=>app.dispatch_(db,cache,()=>{},action,p,token);
const login=app=>call(app,"login",{school:"A",name:"manager",pass:"fixture-password"});
const general=login(staff), privateToken=login(owner);
const view=call(staff,"view",{},general);
assert(view.admin && !view.root && view.ownerSchoolMode);
assert.equal(view.me.role,"admin");
assert.equal(view.schools.length,0);
assert.equal(view.own[0].id,"certificate");
assert.throws(()=>call(owner,"view",{},general));
assert.throws(()=>call(staff,"view",{},privateToken));
for(const action of ["school","toggleSchool","reset","roster","recover","newPassword","changePassword"]){
  assert.throws(()=>call(staff,action,{id:"same",name:"B",manager:"other",last:"0000",pass:"fixture-password",next:"new-password"},general));
}
call(staff,"visibility",{},general);
assert.equal(s.open,false);
assert.equal(other.open,true);
const full=call(owner,"view",{},privateToken);
assert(full.root && full.admin && full.schools.length===2);
assert.equal(full.me.id,view.me.id);
assert.equal(full.own[0].id,view.own[0].id);
call(staff,"logout",{},general);
assert.throws(()=>call(staff,"view",{},general));
assert(call(owner,"view",{},privateToken).root);
account.suspended=true;
assert.throws(()=>login(staff));
console.log("dual login OK");
