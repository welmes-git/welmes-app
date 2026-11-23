import {test} from 'node:test';
import assert from 'node:assert/strict';
import {internationalPhone,splitPhone,phoneForDraft} from '../src/lib/registrationPhone.ts';
test('country codes normalize local trunk prefixes without discarding significant zeros',()=>{
 assert.equal(internationalPhone('010-1234-5678','KR'),'+821012345678');
 assert.equal(internationalPhone('090-1234-5678','JP'),'+819012345678');
 assert.equal(internationalPhone('13800138000','CN'),'+8613800138000');
 assert.equal(internationalPhone('0912 345 678','TW'),'+886912345678');
 assert.equal(internationalPhone('020 7946 0018','GB'),'+442079460018');
 assert.equal(internationalPhone('02 3661 8300','IT'),'+390236618300');
 assert.equal(internationalPhone('213 373 4253','US'),'+12133734253');
});
test('existing international phones round-trip; incomplete drafts survive; invalid text cannot submit',()=>{
 const p=splitPhone('+82 10 1234 5678','JP');assert.equal(p.country,'KR');assert.equal(internationalPhone(p.number,p.country),'+821012345678');
 assert.equal(internationalPhone('call 01012345678','KR'),null);
 assert.equal(internationalPhone('123','JP'),null);
 assert.equal(internationalPhone('+82 10 1234 5678','JP'),null);
 assert.equal(phoneForDraft('','JP'),'');assert.equal(phoneForDraft('123','KR'),'+82 123');
});
