import test from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';
import {cohortVisits,conversionAfterVisit} from '../scripts/lib/seo-traffic-measurement.mjs';
test('a conversion must follow the first view of the selected cohort; repeated views do not multiply sessions',async()=>{
 const db=new PGlite();try{
 await db.exec(`create table traffic_sessions(id int primary key,channel text,country text,language text,started_at timestamptz);
 create table traffic_events(session_id int,event text,page text,occurred_at timestamptz);
 insert into traffic_sessions values(1,'direct_unknown','SG','en',now()-interval '4h'),(2,'organic_search','AU','en',now()-interval '4h'),(3,'direct_unknown','JP','ja',now()-interval '4h'),(4,'organic_search','AU','en',now()-interval '35 days');
 insert into traffic_events values(1,'application_submitted','/register',now()-interval '2h'),(1,'page_view','/wholesale',now()-interval '1h'),(1,'page_view','/wholesale',now()-interval '45 minutes'),(1,'inquiry_submitted','/support',now()-interval '30 minutes'),
 (2,'page_view','/products/42',now()-interval '3h'),(2,'application_submitted','/register',now()-interval '2h'),(2,'page_view','/wholesale',now()-interval '1h'),(3,'page_view','/account',now()-interval '1h'),(4,'page_view','/wholesale',now()-interval '1h');`);
 const query=options=>`with ${cohortVisits(options)} select c.id,${conversionAfterVisit('inquiry_submitted')} as inquiry,${conversionAfterVisit('application_submitted')} as application from cohort_sessions c order by c.id`;
 assert.deepEqual((await db.query(query({paths:['/wholesale']}))).rows,[{id:1,inquiry:true,application:false},{id:2,inquiry:false,application:false}]);
 assert.deepEqual((await db.query(query({allBuyerPages:true}))).rows,[{id:1,inquiry:true,application:false},{id:2,inquiry:false,application:true}]);
 await db.exec("insert into traffic_sessions values(5,'organic_search','GB','zh-TW',now()-interval '4h');insert into traffic_events values(5,'page_view','/zh-TW/wholesale',now()-interval '1h'),(5,'inquiry_submitted','/support',now()-interval '30 minutes');");
 assert.deepEqual((await db.query(query({allBuyerPages:true}))).rows.at(-1),{id:5,inquiry:true,application:false});
 }finally{await db.close();}
});
test('report inputs cannot inject SQL paths, aliases or conversion names',()=>{
 assert.throws(()=>cohortVisits({paths:["/wholesale');drop table products;--"]}),/Unsafe/);
 assert.throws(()=>cohortVisits({paths:[]}),/Unsafe/);
 assert.throws(()=>conversionAfterVisit('paid_order'),/Unsafe/);
 assert.throws(()=>conversionAfterVisit('inquiry_submitted','c;drop'),/Unsafe/);
});
