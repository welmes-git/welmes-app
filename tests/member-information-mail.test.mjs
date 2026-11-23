import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestLanguages,requestKeys,requestLocale,requestReason,renderInformationRequest} from '../supabase/functions/_shared/member-information-mail.ts';

test('all buyer languages render selected requests, localized links and safe branded HTML',()=>{
 const subjects=new Set();
 for(const language of requestLanguages){
  const message=renderInformationRequest({companyName:'<img src=x onerror=alert(1)>',language,requestItems:[...requestKeys],note:'<script>unsafe</script>'});
  subjects.add(message.subject);
  assert.equal(message.language,language);
  assert.match(message.html,new RegExp(`lang="${language}"`));
  assert.match(message.html,/#FAFAF8/);assert.match(message.html,/Welmes株式会社/);
  assert.equal(message.reason,requestReason(language,requestKeys,'<script>unsafe</script>'));
  assert.doesNotMatch(message.html,/<script>|<img src=x/);
  assert.match(message.html,/&lt;script&gt;/);
  assert.ok(message.html.includes(`https://www.welmes.business/${language==='en'?'':language+'/'}register`));
  assert.ok(message.reason.includes('5 MB')||message.reason.includes('5MB')||message.reason.includes('5 Mo')||message.reason.includes('5 МБ'));
 }
 assert.equal(subjects.size,13);
 assert.equal(requestLocale('zh-Hant-TW'),'zh-TW');assert.equal(requestLocale('ko-KR'),'ko');assert.equal(requestLocale('unknown'),'en');
 const one=requestReason('ja',['country']);assert.doesNotMatch(one,/2\./);
});
