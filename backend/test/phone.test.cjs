const test=require('node:test'),assert=require('node:assert/strict');
const {normalizeMobile,mobileAliases}=require('../src/utils/phone');
test('all four Sri Lankan mobile formats normalize identically',()=>{
 for(const value of ['0771234567','771234567','+94771234567','94771234567','077 123 4567'])assert.equal(normalizeMobile(value),'0771234567');
 assert.equal(mobileAliases('771234567').length,4);
});
test('malformed numbers do not normalize into valid mobile profiles',()=>{
 for(const value of ['',null,771234567,'07123','+44771234567','07712345678','077abc4567'])assert.throws(()=>normalizeMobile(value));
});
