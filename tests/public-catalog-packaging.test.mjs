import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';

test('packaged catalogue loads without frontend TypeScript source or React dependencies',async(t)=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'welmes-catalog-package-'));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.mkdir(path.join(root,'server/data'),{recursive:true});
 await fs.mkdir(path.join(root,'dist/catalog'),{recursive:true});
 for(const file of ['catalog.mjs','seo-manifest.mjs','product-source-cache.mjs','seo-source-hash.mjs'])await fs.copyFile(new URL('../server/'+file,import.meta.url),path.join(root,'server',file));
 await fs.copyFile(new URL('../server/data/public-catalog-snapshot.json.gz',import.meta.url),path.join(root,'server/data/public-catalog-snapshot.json.gz'));
 await fs.copyFile(new URL('../dist/catalog/entry-server.js',import.meta.url),path.join(root,'dist/catalog/entry-server.js'));
 await fs.writeFile(path.join(root,'package.json'),'{"type":"module"}');
 const {loadCachedPublicCatalogFacets,loadCachedPublicCatalogPage}=await import(pathToFileURL(path.join(root,'server/catalog.mjs')).href);
 const facets=await loadCachedPublicCatalogFacets();
 const page=await loadCachedPublicCatalogPage({search:'shampoo',sort:'relevance',limit:2});
 assert.ok(facets.total>0);assert.ok(page.total>0);assert.equal(page.items.length,2);
 assert.equal(page.snapshotGeneratedAt,facets.snapshotGeneratedAt);
 for(const item of page.items){assert.equal(item.publicOnly,true);assert.equal(item.wholesalePrice,0);assert.deepEqual(item.setOptions,[]);}
 await assert.rejects(fs.access(path.join(root,'src')));
 await assert.rejects(fs.access(path.join(root,'node_modules')));
});
