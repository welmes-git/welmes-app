import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderMemberLifecycle} from '../supabase/functions/_shared/member-lifecycle-mail.ts';
import {requestLanguages} from '../supabase/functions/_shared/mail-locale.ts';
test('all membership events support all buyer languages and safe localized routes',()=>{
 for(const language of requestLanguages) for(const event of ['submitted','approved','rejected','changes_requested']) {
  const message=renderMemberLifecycle({companyName:'<script>buyer</script>',language,reason:'<img src=x>'},event,'https://example.test','support@example.test');
  assert.ok(message.subject.startsWith('[WELMES]'));
  assert.ok(message.html.includes(`lang="${language}"`));
  assert.doesNotMatch(message.html,/<script>|<img src=x>/);assert.match(message.html,/&lt;script&gt;/);
  const path={submitted:'pending',approved:'products',rejected:'support',changes_requested:'register'}[event];
  assert.ok(message.html.includes(`https://example.test/${language==='en'?'':language+'/'}${path}`));
  assert.ok(message.text.includes('support@example.test'));
 }
 const traditional=renderMemberLifecycle({companyName:'Buyer',language:'zh-TW'},'approved','https://example.test','support@example.test');
 assert.match(traditional.subject,/帳戶.*核准/);assert.doesNotMatch(traditional.subject,/账户/);
 const admin=renderMemberLifecycle({companyName:'Buyer',language:'ko'},'submitted','https://example.test','support@example.test',true);
 assert.match(admin.html,/lang="en"/);assert.match(admin.html,/https:\/\/example.test\/admin/);
});
